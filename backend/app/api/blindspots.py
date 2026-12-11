
from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.schemas.blindspot import BlindSpotResponse
from app.engines.blindspot_engine import blindspot_engine
from app.services.project_service import project_service


router = APIRouter(
    prefix="/api/blindspots",
    tags=["BlindSpot Detection"]
)


@router.post(
    "/projects/{project_id}/detect",
    response_model=BlindSpotResponse
)
def detect_blindspots(project_id: UUID):

    project_id = str(project_id)

    project = project_service.get_project(project_id)

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return blindspot_engine.detect(project_id)
