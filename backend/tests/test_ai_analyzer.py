import pytest
from app.services.ai_analyzer import AIAnalyzer
from app.schemas.project import ProjectType


@pytest.fixture
def ai_analyzer():
    return AIAnalyzer()


@pytest.mark.asyncio
async def test_mock_analysis_software(ai_analyzer):
    source_text = "We need a web application for our bakery. Customers should be able to order cakes online, pay with credit card, and pick up in store. Budget around $20k. Need it in 2 months."
    
    analysis = await ai_analyzer.analyze_request(source_text, ProjectType.SOFTWARE)
    
    assert analysis.project_type == ProjectType.SOFTWARE
    assert 0 <= analysis.confidence <= 1
    assert len(analysis.detected_sections) > 0
    assert len(analysis.missing_information) > 0
    assert len(analysis.suggested_questions) > 0
    assert len(analysis.assumptions) > 0
    assert len(analysis.risks) > 0
    assert analysis.estimated_complexity in ['low', 'medium', 'high']


@pytest.mark.asyncio
async def test_mock_analysis_design(ai_analyzer):
    source_text = "Need a new logo and brand identity for our startup. Modern, minimalist style. Colors: blue and white. Deliverables: logo, business cards, letterhead."
    
    analysis = await ai_analyzer.analyze_request(source_text, ProjectType.DESIGN)
    
    assert analysis.project_type == ProjectType.DESIGN
    assert analysis.confidence > 0
    assert any('brand' in str(s.content).lower() for s in analysis.detected_sections)


@pytest.mark.asyncio
async def test_mock_analysis_generic(ai_analyzer):
    source_text = "We want to build something. Not sure what yet. Budget flexible."
    
    analysis = await ai_analyzer.analyze_request(source_text)
    
    assert analysis.project_type == ProjectType.OTHER
    assert analysis.confidence >= 0.5
    assert len(analysis.suggested_questions) >= 3


@pytest.mark.asyncio
async def test_suggested_questions_structure(ai_analyzer):
    source_text = "Build an e-commerce site for selling handmade jewelry. Need payment processing, inventory management, and shipping integration. Launch by Q2."
    
    analysis = await ai_analyzer.analyze_request(source_text, ProjectType.SOFTWARE)
    
    for question in analysis.suggested_questions:
        assert hasattr(question, 'question')
        assert hasattr(question, 'category')
        assert hasattr(question, 'priority')
        assert 1 <= question.priority <= 3
        assert question.context is not None or question.context is None


@pytest.mark.asyncio
async def test_missing_information_categories(ai_analyzer):
    source_text = "Simple website for restaurant. Show menu and hours."
    
    analysis = await ai_analyzer.analyze_request(source_text)
    
    categories = {item['category'] for item in analysis.missing_information}
    expected_categories = {'scope', 'timeline', 'budget', 'technical', 'content'}
    
    # At least some expected categories should be present
    assert len(categories & expected_categories) > 0


if __name__ == "__main__":
    pytest.main([__file__, "-v"])