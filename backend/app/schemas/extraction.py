
from typing import Literal

from pydantic import BaseModel, Field


class ContextItem(BaseModel):

    title: str

    description: str

    evidence: str


class ExtractedContext(BaseModel):

    goals: list[ContextItem]

    requirements: list[ContextItem]

    systems: list[ContextItem]

    constraints: list[ContextItem]

    decisions: list[ContextItem]

    stakeholders: list[ContextItem]


class ExtractionRequest(BaseModel):

    text: str = Field(
        min_length=10,
        max_length=5000
    )

    model: str = Field(
        min_length=1,
        max_length=150
    )


class ExtractionResponse(BaseModel):

    project_id: str

    model: str

    processing_mode: Literal["local"]

    processing_time_seconds: float

    privacy_report: dict

    context: ExtractedContext
