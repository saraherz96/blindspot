
from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.schemas.graph import (
    GraphBuildRequest,
    GraphBuildResponse,
    GraphResponse
)

from app.services.graph_service import graph_service
from app.services.project_service import project_service


router = APIRouter(
    prefix="/api/graph",
    tags=["Knowledge Graph"]
)


@router.post(
    "/projects/{project_id}/build",
    response_model=GraphBuildResponse
)
def build_graph(
    project_id: UUID,
    data: GraphBuildRequest
):

    project_id = str(project_id)

    project = project_service.get_project(project_id)

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return graph_service.build_graph(
        project_id=project_id,
        context=data.context
    )


@router.get(
    "/projects/{project_id}",
    response_model=GraphResponse
)
def get_graph(project_id: UUID):

    project_id = str(project_id)

    project = project_service.get_project(project_id)

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return graph_service.get_graph(project_id)
