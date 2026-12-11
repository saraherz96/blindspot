
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.question import RankedQuestion


DiscoveryStatus = Literal[
    "open",
    "clarified",
    "blocked"
]


class AnswerRequest(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    answer: str = Field(
        min_length=3,
        max_length=5000
    )

    outcome: DiscoveryStatus | None = None


class AnswerRecord(BaseModel):
    id: str
    question_id: str
    answer: str
    status: DiscoveryStatus
    created_at: str


class AnswerResponse(BaseModel):
    project_id: str
    question_id: str
    blindspot_id: str
    answer_id: str

    previous_status: str
    new_status: DiscoveryStatus

    question_status: str
    risk_status: str

    classification_mode: str
    privacy_report: dict

    discovery_completeness: float

    total_questions: int
    answered_questions: int
    unanswered_questions: int

    next_best_question: RankedQuestion | None = None

    message: str


class DiscoveryHistoryResponse(BaseModel):
    project_id: str
    total_answers: int
    answers: list[AnswerRecord]
