
from uuid import UUID

from fastapi import APIRouter, HTTPException, status

from app.schemas.project import (
    ProjectCreate,
    ProjectResponse
)
from app.services.project_service import project_service


router = APIRouter(
    prefix="/api/projects",
    tags=["Projects"]
)


@router.post(
    "",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED
)
def create_project(data: ProjectCreate):

    return project_service.create_project(data)


@router.get(
    "",
    response_model=list[ProjectResponse]
)
def list_projects():

    return project_service.list_projects()


@router.get(
    "/{project_id}",
    response_model=ProjectResponse
)
def get_project(project_id: UUID):

    project = project_service.get_project(str(project_id))

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return project
