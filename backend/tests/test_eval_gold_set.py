"""P4 regression gate: the rule-based analyser must meet its published targets.

This is deliberately run in fallback mode so the test is deterministic and does
not depend on external API credits.
"""

import pytest

from app.services.eval_harness import evaluate_samples, load_gold_set


@pytest.mark.asyncio
async def test_fallback_gold_set_meets_targets():
    samples = load_gold_set()
    assert len(samples) >= 20

    report = await evaluate_samples(samples, mode="fallback")
    assert report["errors"] == []

    metrics = report["metrics"]
    assert metrics["overall_recall"] is not None
    assert metrics["overall_recall"] >= 0.90
    assert metrics["quote_found_rate"] == 1.0

    # The product promises 3-8 clarification questions per brief.
    assert 3 <= metrics["questions_per_brief"]["min"]
    assert metrics["questions_per_brief"]["max"] <= 8


@pytest.mark.asyncio
async def test_every_extracted_quote_is_traceable():
    samples = load_gold_set()
    report = await evaluate_samples(samples, mode="fallback")
    for result in report["per_sample"]:
        assert result["quotes_found"] == result["quotes_total"], result["id"]
