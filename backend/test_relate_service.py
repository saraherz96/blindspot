
from uuid import uuid4

from app.services.relate_service import relate_service

project_id = str(uuid4())

project = relate_service.initialize_project(
    project_id=project_id,
    name="NovaRetail",
    industry="Retail",
    goal="Automate customer service with AI"
)

print("Project created:")
print(project)

results = relate_service.execute(
    project_id,
    """
    MATCH (p:Project)
    RETURN p.name AS name,
           p.industry AS industry
    """
)

print("\nProject recovered:")
print(results)

print("\nDatabase location:")
print(relate_service.get_db_path(project_id))
