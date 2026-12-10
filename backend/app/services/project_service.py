
from uuid import uuid4, UUID

from app.schemas.project import (
    ProjectCreate,
    ProjectResponse
)
from app.services.relate_service import relate_service


class ProjectService:

    def create_project(
        self, data: ProjectCreate
    ) -> ProjectResponse:

        project_id = str(uuid4())

        relate_service.initialize_project(
            project_id=project_id,
            name=data.name,
            industry=data.industry,
            goal=data.goal
        )

        return ProjectResponse(
            id=project_id,
            **data.model_dump()
        )

    def get_project(
        self, project_id: str
    ) -> ProjectResponse | None:

        project_id = str(UUID(project_id))

        db_path = (
            relate_service.data_dir
            / project_id
            / "graph.rl"
        )

        if not db_path.exists():
            return None

        results = relate_service.execute(
            project_id,
            """
            MATCH (p:Project {id: $id})
            RETURN p.id AS id,
                   p.name AS name,
                   p.industry AS industry,
                   p.goal AS goal
            """,
            {"id": project_id}
        )

        if not results:
            return None

        return ProjectResponse(**results[0])

    def list_projects(self) -> list[ProjectResponse]:

        projects = []

        for directory in relate_service.data_dir.iterdir():

            if not directory.is_dir():
                continue

            try:
                project_id = str(UUID(directory.name))
            except ValueError:
                continue

            project = self.get_project(project_id)

            if project:
                projects.append(project)

        return projects


project_service = ProjectService()
