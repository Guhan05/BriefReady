#!/usr/bin/env python
"""Run the BriefReady gold-set evaluation.

Usage (from ``backend/``):

    python scripts/run_eval.py --mode fallback
    python scripts/run_eval.py --mode both --out-md ../docs/ROUND2_EVAL.md
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

# Make ``app`` importable when the script is run as ``python scripts/run_eval.py``.
BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.eval_harness import evaluate_samples, load_gold_set, to_markdown  # noqa: E402


async def _run(args: argparse.Namespace) -> int:
    samples = load_gold_set(Path(args.gold) if args.gold else None)
    modes = ["fallback", "llm"] if args.mode == "both" else [args.mode]
    reports = {}

    for mode in modes:
        print(f"\n=== Evaluating mode: {mode} ({len(samples)} samples) ===")
        report = await evaluate_samples(samples, mode=mode)
        reports[mode] = report
        print(to_markdown(report))

        metrics = report["metrics"]
        if mode == "fallback":
            if metrics["overall_recall"] is None or metrics["overall_recall"] < 0.9:
                print("WARNING: fallback overall recall is below the 90% target.")
            if metrics["quote_found_rate"] is None or metrics["quote_found_rate"] < 1.0:
                print("WARNING: fallback quote-found rate is below 100%.")

    if args.out_json:
        Path(args.out_json).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out_json).write_text(json.dumps(reports, indent=2), encoding="utf-8")
        print(f"Wrote {args.out_json}")

    if args.out_md:
        Path(args.out_md).parent.mkdir(parents=True, exist_ok=True)
        sections = [to_markdown(reports[m]) for m in modes]
        Path(args.out_md).write_text("\n\n---\n\n".join(sections), encoding="utf-8")
        print(f"Wrote {args.out_md}")

    fallback = reports.get("fallback")
    if fallback and fallback["errors"]:
        return 1
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate BriefReady analysis quality")
    parser.add_argument("--mode", choices=["fallback", "llm", "both"], default="fallback")
    parser.add_argument("--gold", default=None, help="Path to gold_set.json")
    parser.add_argument("--out-json", default=None)
    parser.add_argument("--out-md", default=None)
    args = parser.parse_args()
    return asyncio.run(_run(args))


if __name__ == "__main__":
    raise SystemExit(main())
