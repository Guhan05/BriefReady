"""Evaluation harness for BriefReady's analysis quality (Round 2, P4).

The harness is intentionally independent of pytest so the same code can power
both the regression test and the CLI report in ``scripts/run_eval.py``.

Metrics
-------
- ``date_recall`` / ``budget_recall`` / ``role_recall`` / ``deliverable_recall``
  measured against a hand-labelled gold set (``eval/gold_set.json``).
- ``quote_found_rate``: share of non-empty ``source_quote`` values that appear
  verbatim in the source text (whitespace-insensitive).
- ``questions_per_brief``: distribution of clarification questions produced per
  request.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

from app.schemas.project import ProjectType
from app.services.ai_analyzer import AIAnalyzer

GOLD_SET_PATH = Path(__file__).resolve().parents[2] / "eval" / "gold_set.json"


def normalize(value: Any) -> str:
    """Lowercase + collapse whitespace so comparisons are robust."""
    return " ".join(str(value or "").lower().replace("\u2019", "'").split())


def _as_list(value: Any) -> List[Any]:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return [value]


def _section(analysis: Any, title: str) -> Optional[Any]:
    wanted = normalize(title)
    for section in analysis.detected_sections:
        if normalize(section.title) == wanted:
            return section
    return None


def _section_text(section: Optional[Any]) -> str:
    if section is None:
        return ""
    parts: List[str] = [section.source_quote or ""]
    for item in _as_list(section.content):
        if isinstance(item, dict):
            for value in item.values():
                if isinstance(value, (str, int, float)):
                    parts.append(str(value))
        else:
            parts.append(str(item))
    return normalize(" | ".join(parts))


def _timeline_text(analysis: Any) -> str:
    return normalize(f"{analysis.estimated_timeline or ''} | {_section_text(_section(analysis, 'Timeline'))}")


def _budget_text(analysis: Any) -> str:
    return normalize(
        f"{analysis.estimated_budget_range or ''} | {_section_text(_section(analysis, 'Budget Breakdown'))}"
    )


def _roles_text(analysis: Any) -> str:
    return _section_text(_section(analysis, "Stakeholders"))


def _deliverables_text(analysis: Any) -> str:
    deliverables = _section_text(_section(analysis, "Deliverables"))
    scope = _section_text(_section(analysis, "Scope"))
    return normalize(f"{deliverables} | {scope}")


def _contains(haystack: str, needle: str) -> bool:
    target = normalize(needle)
    return bool(target) and target in haystack


def _quote_candidates(analysis: Any) -> List[str]:
    quotes: List[str] = []
    for section in analysis.detected_sections:
        if section.source_quote:
            quotes.append(section.source_quote)
        if normalize(section.title) == "deliverables":
            for item in _as_list(section.content):
                if isinstance(item, dict) and item.get("source_quote"):
                    quotes.append(item["source_quote"])
    return quotes


async def evaluate_sample(analyzer: AIAnalyzer, sample: Dict[str, Any]) -> Dict[str, Any]:
    analysis = await analyzer.analyze_request(
        sample["text"], ProjectType(sample.get("project_type", "other"))
    )

    checks = {
        "dates": (_timeline_text(analysis), sample.get("expected_dates") or []),
        "budgets": (_budget_text(analysis), sample.get("expected_budgets") or []),
        "roles": (_roles_text(analysis), sample.get("expected_roles") or []),
        "deliverables": (_deliverables_text(analysis), sample.get("expected_deliverables") or []),
    }

    category_results: Dict[str, Dict[str, Any]] = {}
    for name, (haystack, expected) in checks.items():
        hits = [item for item in expected if _contains(haystack, item)]
        missing = [item for item in expected if item not in hits]
        category_results[name] = {"expected": expected, "hits": hits, "missing": missing}

    source_norm = normalize(sample["text"])
    quotes = _quote_candidates(analysis)
    quotes_found = [q for q in quotes if normalize(q) in source_norm]

    return {
        "id": sample["id"],
        "categories": category_results,
        "quotes_total": len(quotes),
        "quotes_found": len(quotes_found),
        "questions": len(analysis.suggested_questions),
        "analysis_source": analysis.analysis_source,
    }


async def evaluate_samples(
    samples: List[Dict[str, Any]], mode: str = "fallback"
) -> Dict[str, Any]:
    analyzer = AIAnalyzer()
    if mode == "fallback":
        analyzer.force_fallback = True
        analyzer.client = None
        analyzer.api_key = None
    elif mode != "llm":
        raise ValueError("mode must be 'fallback' or 'llm'")

    per_sample: List[Dict[str, Any]] = []
    errors: List[Dict[str, str]] = []

    for sample in samples:
        try:
            per_sample.append(await evaluate_sample(analyzer, sample))
        except Exception as exc:  # pragma: no cover - LLM path can fail externally
            errors.append({"id": sample.get("id", "?"), "error": str(exc)})

    totals = {name: {"expected": 0, "found": 0} for name in ("dates", "budgets", "roles", "deliverables")}
    failures: List[Dict[str, Any]] = []
    quote_total = quote_found = 0
    question_counts: List[int] = []

    for result in per_sample:
        question_counts.append(result["questions"])
        quote_total += result["quotes_total"]
        quote_found += result["quotes_found"]
        for name, value in result["categories"].items():
            totals[name]["expected"] += len(value["expected"])
            totals[name]["found"] += len(value["hits"])
            if value["missing"]:
                failures.append({"id": result["id"], "category": name, "missing": value["missing"]})

    recall: Dict[str, Optional[float]] = {}
    for name, value in totals.items():
        recall[name] = round(value["found"] / value["expected"], 4) if value["expected"] else None

    overall_expected = sum(v["expected"] for v in totals.values())
    overall_found = sum(v["found"] for v in totals.values())

    return {
        "mode": mode,
        "samples": len(per_sample),
        "errors": errors,
        "metrics": {
            "recall": recall,
            "overall_recall": round(overall_found / overall_expected, 4) if overall_expected else None,
            "quote_found_rate": round(quote_found / quote_total, 4) if quote_total else None,
            "quote_total": quote_total,
            "questions_per_brief": {
                "min": min(question_counts) if question_counts else 0,
                "max": max(question_counts) if question_counts else 0,
                "avg": round(sum(question_counts) / len(question_counts), 2) if question_counts else 0,
            },
            "counts": totals,
        },
        "failures": failures,
        "per_sample": per_sample,
    }


def load_gold_set(path: Optional[Path] = None) -> List[Dict[str, Any]]:
    target = Path(path) if path else GOLD_SET_PATH
    with target.open("r", encoding="utf-8") as handle:
        data = json.load(handle)
    if not isinstance(data, list) or len(data) < 20:
        raise ValueError("Gold set must contain at least 20 labelled samples")
    return data


def to_markdown(report: Dict[str, Any]) -> str:
    metrics = report["metrics"]
    lines = [
        "# BriefReady analysis evaluation",
        "",
        f"- Mode: **{report['mode']}**",
        f"- Samples: **{report['samples']}**",
        f"- Overall recall: **{metrics['overall_recall']}**",
        f"- Quote-found rate: **{metrics['quote_found_rate']}** "
        f"({metrics['quote_total']} quotes checked)",
        f"- Questions per brief: min {metrics['questions_per_brief']['min']}, "
        f"max {metrics['questions_per_brief']['max']}, avg {metrics['questions_per_brief']['avg']}",
        "",
        "| Field | Recall | Found / Expected |",
        "|-------|--------|------------------|",
    ]
    for name, value in metrics["recall"].items():
        counts = metrics["counts"][name]
        shown = "n/a" if value is None else f"{round(value * 100, 1)}%"
        lines.append(f"| {name} | {shown} | {counts['found']} / {counts['expected']} |")

    lines.extend(["", "## Misses", ""])
    if not report["failures"]:
        lines.append("None.")
    else:
        for failure in report["failures"]:
            lines.append(f"- `{failure['id']}` / {failure['category']}: {', '.join(failure['missing'])}")

    if report["errors"]:
        lines.extend(["", "## Errors", ""])
        for error in report["errors"]:
            lines.append(f"- `{error['id']}`: {error['error']}")

    return "\n".join(lines) + "\n"
