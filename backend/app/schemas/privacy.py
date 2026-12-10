
from pydantic import BaseModel, Field


class PrivacyRequest(BaseModel):

    text: str = Field(
        min_length=1,
        max_length=100000
    )


class PrivacyResponse(BaseModel):

    sanitized_text: str
    sensitive_items_detected: int
    unique_sensitive_items: int
    categories: dict[str, int]
    processing_mode: str
    external_api_used: bool
