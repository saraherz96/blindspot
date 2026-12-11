
from pydantic import BaseModel, Field


class AffectedEntity(BaseModel):

    id: str
    title: str
    type: str


class ScoreBreakdown(BaseModel):

    severity_score: int
    decision_score: int
    goal_score: int
    requirement_score: int
    total: int


class RankedQuestion(BaseModel):

    id: str
    blindspot_id: str
    rule_id: str

    title: str
    question: str
    category: str

    severity: int
    priority_score: int
    priority_level: str

    status: str
    impact: str
    explanation: str

    score_breakdown: ScoreBreakdown

    affected_requirements: list[AffectedEntity] = Field(
        default_factory=list
    )

    affected_decisions: list[AffectedEntity] = Field(
        default_factory=list
    )

    affected_goals: list[AffectedEntity] = Field(
        default_factory=list
    )

    affected_systems: list[AffectedEntity] = Field(
        default_factory=list
    )

    related_risks: list[AffectedEntity] = Field(
        default_factory=list
    )

    supporting_evidence: list[AffectedEntity] = Field(
        default_factory=list
    )


class QuestionRankingResponse(BaseModel):

    project_id: str
    total_questions: int
    unanswered_questions: int
    answered_questions: int
    discovery_completeness: float

    next_best_question: RankedQuestion | None = None

    ranked_questions: list[RankedQuestion]

    engine: str = "Relate Graph-Based Question Ranking"
