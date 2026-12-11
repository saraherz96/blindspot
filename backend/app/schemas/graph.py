
from pydantic import BaseModel

from app.schemas.extraction import ExtractedContext


class GraphBuildRequest(BaseModel):
    context: ExtractedContext


class GraphNode(BaseModel):
    id: str
    label: str
    type: str
    description: str = ""


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    type: str


class GraphResponse(BaseModel):
    project_id: str
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    total_nodes: int
    total_edges: int


class GraphBuildResponse(BaseModel):
    project_id: str
    status: str
    processed_items: int
    total_nodes: int
    total_edges: int
    storage: str = "Relate"
    persistent: bool = True
