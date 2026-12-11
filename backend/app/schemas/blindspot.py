
from typing import Literal
from pydantic import BaseModel


class BlindSpot(BaseModel):
    id: str
    rule_id: str
    title: str
    category: str
    severity: int
    severity_label: str
    status: Literal["open", "clarified", "blocked"]
    question: str
    impact: str
    affected_nodes: list[str]
    evidence_ids: list[str] = []


class BlindSpotResponse(BaseModel):
    project_id: str
    total_blindspots: int
    open: int
    clarified: int
    blocked: int
    critical: int
    high: int
    medium: int
    blindspots: list[BlindSpot]
    engine: str = "Relate Rule-Based Discovery"
