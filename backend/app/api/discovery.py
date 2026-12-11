
from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.schemas.discovery import (
    AnswerRequest,
    AnswerResponse,
    DiscoveryHistoryResponse
)

from app.engines.discovery_engine import discovery_engine
from app.services.project_service import project_service


router = APIRouter(
    prefix="/api/discovery",
    tags=["Continuous Discovery"]
)


@router.post(
    "/projects/{project_id}/questions/{question_id}/answer",
    response_model=AnswerResponse
)
def submit_answer(
    project_id: UUID,
    question_id: str,
    data: AnswerRequest
):

    project_id = str(project_id)

    project = project_service.get_project(project_id)

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    try:
        return discovery_engine.submit_answer(
            project_id=project_id,
            question_id=question_id,
            data=data
        )

    except LookupError:
        raise HTTPException(
            status_code=404,
            detail="Question not found"
        )

    except RuntimeError:
        raise HTTPException(
            status_code=500,
            detail="Unable to update discovery graph"
        )


@router.get(
    "/projects/{project_id}/history",
    response_model=DiscoveryHistoryResponse
)
def get_discovery_history(project_id: UUID):

    project_id = str(project_id)

    project = project_service.get_project(project_id)

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return discovery_engine.get_history(project_id)
