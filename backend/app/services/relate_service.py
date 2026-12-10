
from pathlib import Path
from threading import RLock
from uuid import UUID

import relate


class RelateService:

    _lock = RLock()

    def __init__(self):

        root = Path(__file__).resolve().parents[3]

        self.data_dir = root / "data" / "projects"

        self.data_dir.mkdir(
            parents=True,
            exist_ok=True
        )

    def get_db_path(self, project_id: str) -> Path:

        # Validate IDs to prevent path traversal
        safe_id = str(UUID(project_id))

        project_dir = self.data_dir / safe_id

        project_dir.mkdir(
            parents=True,
            exist_ok=True
        )

        return project_dir / "graph.rl"

    def execute(
        self,
        project_id: str,
        query: str,
        parameters: dict | None = None
    ) -> list[dict]:

        db_path = self.get_db_path(project_id)

        with self._lock:
            with relate.connect(str(db_path)) as conn:

                result = conn.execute(
                    query,
                    parameters or {}
                )

                return [
                    dict(row)
                    for row in result
                ]

    def initialize_project(
        self,
        project_id: str,
        name: str,
        industry: str,
        goal: str
    ):

        return self.execute(
            project_id,
            """
            MERGE (p:Project {id: $id})
            SET p.name = $name,
                p.industry = $industry,
                p.goal = $goal
            RETURN p.id AS id,
                   p.name AS name,
                   p.industry AS industry,
                   p.goal AS goal
            """,
            {
                "id": project_id,
                "name": name,
                "industry": industry,
                "goal": goal
            }
        )


relate_service = RelateService()
