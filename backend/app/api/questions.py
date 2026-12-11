
from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.schemas.question import (
    QuestionRankingResponse
)

from app.engines.question_engine import question_engine
from app.services.project_service import project_service


router = APIRouter(
    prefix="/api/questions",
    tags=["Next Best Question"]
)


@router.get(
    "/projects/{project_id}/rank",
    response_model=QuestionRankingResponse
)
def rank_questions(project_id: UUID):

    project_id = str(project_id)

    project = project_service.get_project(project_id)

    if project is None:

        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return question_engine.rank(project_id)
