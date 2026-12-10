
from pydantic import BaseModel, Field, ConfigDict


class ProjectCreate(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    name: str = Field(min_length=2, max_length=120)
    industry: str = Field(min_length=2, max_length=100)
    goal: str = Field(min_length=5, max_length=2000)


class ProjectResponse(BaseModel):

    id: str
    name: str
    industry: str
    goal: str
    status: str = "discovery"
    privacy_mode: str = "local"
