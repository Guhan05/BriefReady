import pytest
from app.services.ai_analyzer import AIAnalyzer
from app.schemas.project import ProjectType


@pytest.fixture
def ai_analyzer():
    analyzer = AIAnalyzer()
    analyzer.client = None  # Force deterministic rule-based mode for unit tests
    analyzer.api_key = None
    return analyzer


@pytest.mark.asyncio
async def test_fallback_analysis_software(ai_analyzer):
    source_text = (
        "We need a web application for our bakery. Customers should be able to order cakes online, "
        "pay with credit card, and pick up in store. Budget around $20k. Need it in 2 months."
    )

    analysis = await ai_analyzer.analyze_request(source_text, ProjectType.SOFTWARE)

    assert analysis.project_type == ProjectType.SOFTWARE
    assert 0 <= analysis.confidence <= 1
    assert len(analysis.detected_sections) > 0
    assert len(analysis.suggested_questions) > 0
    assert len(analysis.assumptions) > 0
    assert len(analysis.risks) > 0
    assert analysis.estimated_complexity in ["low", "medium", "high"]
    assert "around" in [t.lower() for t in analysis.vague_terms]


@pytest.mark.asyncio
async def test_fallback_analysis_design(ai_analyzer):
    source_text = (
        "Need a new logo and brand identity for our startup. Modern, minimalist style. "
        "Colors: blue and white. Deliverables: logo, business cards, letterhead."
    )

    analysis = await ai_analyzer.analyze_request(source_text, ProjectType.DESIGN)

    assert analysis.project_type == ProjectType.DESIGN
    assert analysis.confidence > 0
    assert any("brand" in str(s.content).lower() for s in analysis.detected_sections)
    assert any(a["term"].lower() == "modern" for a in analysis.ambiguities)


@pytest.mark.asyncio
async def test_fallback_analysis_generic(ai_analyzer):
    source_text = "We want to build something. Not sure what yet. Budget flexible. Need it ASAP."

    analysis = await ai_analyzer.analyze_request(source_text)

    assert analysis.confidence >= 0.2
    assert len(analysis.suggested_questions) >= 3
    assert any(t.lower() == "asap" for t in analysis.vague_terms)
    assert any(t.lower() == "flexible" for t in analysis.vague_terms)


@pytest.mark.asyncio
async def test_suggested_questions_structure(ai_analyzer):
    source_text = (
        "Build an e-commerce site for selling handmade jewelry. Need payment processing, "
        "inventory management, and shipping integration. Launch by Q2."
    )

    analysis = await ai_analyzer.analyze_request(source_text, ProjectType.SOFTWARE)

    for question in analysis.suggested_questions:
        assert "question" in question and question["question"]
        assert "category" in question
        assert "priority" in question
        assert 1 <= question["priority"] <= 3


@pytest.mark.asyncio
async def test_missing_information_categories(ai_analyzer):
    source_text = "Simple website for restaurant. Show menu and hours."

    analysis = await ai_analyzer.analyze_request(source_text)

    categories = {item["category"] for item in analysis.missing_information}
    expected_categories = {"scope", "timeline", "budget", "technical", "content", "stakeholders"}

    assert len(categories & expected_categories) > 0


def test_normalize_brief_fields():
    raw = {
        "executive_summary": "Build a bakery site",
        "deliverables": ["Homepage", "Checkout flow"],
        "scope": ["Online ordering"],
        "requirements": ["Mobile responsive"],
        "timeline": ["Phase 1: Design"],
        "budget_breakdown": "$15,000",
        "stakeholders": ["Bakery Owner"],
    }
    norm = AIAnalyzer.normalize_brief_fields(raw)
    assert norm["scope"] == {"in_scope": ["Online ordering"], "out_of_scope": ["<To be confirmed>"]}
    assert norm["requirements"] == {"functional": ["Mobile responsive"], "non_functional": ["<To be confirmed>"]}
    assert norm["deliverables"][0]["name"] == "Homepage"
    assert norm["timeline"][0]["name"] == "Phase 1: Design"
    assert norm["budget_breakdown"]["currency"] == "USD"
    assert norm["stakeholders"][0]["role"] == "Bakery Owner"
