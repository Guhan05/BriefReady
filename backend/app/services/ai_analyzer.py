import json
import logging
from typing import List, Dict, Any, Optional
from openai import AsyncOpenAI
from app.core.config import settings
from app.schemas.project import (
    BriefAnalysis, BriefSection, ClarificationQuestion, 
    ProjectType
)

logger = logging.getLogger(__name__)


class AIAnalyzer:
    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY) if settings.OPENAI_API_KEY else None
        self.model = settings.OPENAI_MODEL

    async def analyze_request(self, source_text: str, project_type: Optional[ProjectType] = None) -> BriefAnalysis:
        """Analyze a vague project request and extract structured information"""
        if not self.client:
            return self._mock_analysis(source_text, project_type)

        prompt = self._build_analysis_prompt(source_text, project_type)
        
        try:
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": self._get_system_prompt()},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.3,
                max_tokens=settings.OPENAI_MAX_TOKENS,
                response_format={"type": "json_object"}
            )
            
            result = json.loads(response.choices[0].message.content)
            return self._parse_analysis_result(result, project_type)
            
        except Exception as e:
            logger.error(f"AI analysis failed: {e}")
            return self._mock_analysis(source_text, project_type)

    def _get_system_prompt(self) -> str:
        return """You are an expert project brief analyst. Your job is to take vague, incomplete project requests and transform them into structured, actionable briefs.

You must analyze the request and output a JSON object with:
1. Project type classification
2. Confidence score (0-1)
3. Detected sections with confidence scores
4. Missing information with suggested clarifying questions
5. Assumptions made
6. Risks identified
7. Complexity and timeline estimates

Be thorough but practical. Focus on what's actionable for agencies/freelancers."""

    def _build_analysis_prompt(self, source_text: str, project_type: Optional[ProjectType]) -> str:
        type_hint = f"\nProject type hint: {project_type.value}" if project_type else ""
        
        return f"""Analyze this project request and extract structured information:

{source_text}
{type_hint}

Return JSON with this exact structure:
{{
  "project_type": "software|design|marketing|content|construction|consulting|research|event|other",
  "confidence": 0.85,
  "detected_sections": [
    {{
      "title": "Executive Summary",
      "content": "Brief summary extracted from request",
      "confidence": 0.9,
      "source": "ai_generated",
      "missing_fields": []
    }},
    {{
      "title": "Objectives",
      "content": ["Objective 1", "Objective 2"],
      "confidence": 0.7,
      "source": "ai_generated",
      "missing_fields": ["Success metrics", "Priority ranking"]
    }}
  ],
  "missing_information": [
    {{
      "category": "scope",
      "field": "Target audience",
      "importance": "high",
      "suggested_questions": ["Who is the target audience?", "What are their demographics?"]
    }}
  ],
  "suggested_questions": [
    {{
      "question": "What is the target launch date?",
      "category": "timeline",
      "priority": 1,
      "context": "Needed to plan development phases"
    }}
  ],
  "assumptions": ["Assumption 1", "Assumption 2"],
  "risks": ["Risk 1", "Risk 2"],
  "estimated_complexity": "medium",
  "estimated_timeline": "8-12 weeks",
  "estimated_budget_range": "$10,000-$50,000"
}}"""

    def _parse_analysis_result(self, result: Dict, project_type: Optional[ProjectType]) -> BriefAnalysis:
        detected_sections = [
            BriefSection(**section) for section in result.get("detected_sections", [])
        ]
        
        missing_info = result.get("missing_information", [])
        suggested_questions = result.get("suggested_questions", [])
        
        return BriefAnalysis(
            project_type=ProjectType(result.get("project_type", "other")),
            confidence=result.get("confidence", 0.5),
            detected_sections=detected_sections,
            missing_information=missing_info,
            suggested_questions=suggested_questions,
            assumptions=result.get("assumptions", []),
            risks=result.get("risks", []),
            estimated_complexity=result.get("estimated_complexity", "medium"),
            estimated_timeline=result.get("estimated_timeline"),
            estimated_budget_range=result.get("estimated_budget_range"),
        )

    def _mock_analysis(self, source_text: str, project_type: Optional[ProjectType]) -> BriefAnalysis:
        """Fallback mock analysis when OpenAI is not available"""
        return BriefAnalysis(
            project_type=project_type or ProjectType.OTHER,
            confidence=0.6,
            detected_sections=[
                BriefSection(
                    title="Executive Summary",
                    content=source_text[:500] + "..." if len(source_text) > 500 else source_text,
                    confidence=0.7,
                    missing_fields=["Clear problem statement", "Desired outcomes"]
                ),
                BriefSection(
                    title="Objectives",
                    content=["Clarify project goals", "Define success metrics"],
                    confidence=0.5,
                    missing_fields=["Specific KPIs", "Priority ranking"]
                ),
                BriefSection(
                    title="Scope",
                    content={"in_scope": ["To be defined"], "out_of_scope": ["To be defined"]},
                    confidence=0.4,
                    missing_fields=["Detailed feature list", "Integration requirements"]
                ),
            ],
            missing_information=[
                {
                    "category": "scope",
                    "field": "Detailed requirements",
                    "importance": "high",
                    "suggested_questions": ["What specific features are needed?", "Any integrations required?"]
                },
                {
                    "category": "timeline",
                    "field": "Deadline",
                    "importance": "high",
                    "suggested_questions": ["When is the target launch date?", "Are there any milestones?"]
                },
                {
                    "category": "budget",
                    "field": "Budget range",
                    "importance": "medium",
                    "suggested_questions": ["What is the budget range?", "Is there flexibility?"]
                },
            ],
            suggested_questions=[
                {
                    "question": "What is the target launch date?",
                    "category": "timeline",
                    "priority": 1,
                    "context": "Needed to plan development phases and resource allocation",
                    "ai_suggested_answer": None
                },
                {
                    "question": "Who is the target audience?",
                    "category": "scope",
                    "priority": 1,
                    "context": "Affects design, functionality, and marketing approach",
                    "ai_suggested_answer": None
                },
                {
                    "question": "What is the budget range for this project?",
                    "category": "budget",
                    "priority": 2,
                    "context": "Determines scope and technology choices",
                    "ai_suggested_answer": None
                },
            ],
            assumptions=[
                "Standard technology stack unless specified",
                "Single deployment environment",
                "Client will provide content/assets in timely manner"
            ],
            risks=[
                "Scope creep without clear boundaries",
                "Timeline delays due to unclear requirements",
                "Budget overruns from undefined scope"
            ],
            estimated_complexity="medium",
            estimated_timeline="8-16 weeks",
            estimated_budget_range="$15,000-$75,000"
        )

    async def generate_clarification_questions(
        self, 
        source_text: str, 
        existing_brief: Dict[str, Any],
        max_questions: int = 10
    ) -> List[ClarificationQuestion]:
        """Generate targeted clarification questions based on current brief state"""
        if not self.client:
            return self._mock_analysis(source_text, None).suggested_questions[:max_questions]

        prompt = f"""Based on this project request and current brief state, generate {max_questions} targeted clarification questions.

Project Request:
{source_text}

Current Brief State:
{json.dumps(existing_brief, indent=2)}

Return JSON array of questions:
[
  {{
    "question": "Specific question",
    "category": "scope|timeline|budget|technical|design|content|compliance|stakeholders",
    "priority": 1,
    "context": "Why this matters",
    "ai_suggested_answer": "Suggested answer based on context"
  }}
]"""

        try:
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "Generate targeted clarification questions for project briefs."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.4,
                max_tokens=2000,
                response_format={"type": "json_object"}
            )
            
            result = json.loads(response.choices[0].message.content)
            return [ClarificationQuestion(**q) for q in result.get("questions", [])]
            
        except Exception as e:
            logger.error(f"Question generation failed: {e}")
            return []

    async def refine_brief_with_answers(
        self,
        source_text: str,
        current_brief: Dict[str, Any],
        clarifications: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """Refine the brief based on answered clarification questions"""
        if not self.client:
            return current_brief

        prompt = f"""Refine this project brief with the new clarification answers.

Original Request:
{source_text}

Current Brief:
{json.dumps(current_brief, indent=2)}

New Clarifications:
{json.dumps(clarifications, indent=2)}

Return the complete updated brief as JSON with all sections filled in."""

        try:
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "Refine project briefs with new information."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.3,
                max_tokens=settings.OPENAI_MAX_TOKENS,
                response_format={"type": "json_object"}
            )
            
            return json.loads(response.choices[0].message.content)
            
        except Exception as e:
            logger.error(f"Brief refinement failed: {e}")
            return current_brief


ai_analyzer = AIAnalyzer()