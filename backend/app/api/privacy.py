
from fastapi import APIRouter

from app.schemas.privacy import (
    PrivacyRequest,
    PrivacyResponse
)

from app.services.privacy_service import (
    privacy_service
)


router = APIRouter(
    prefix="/api/privacy",
    tags=["Privacy"]
)


@router.post(
    "/sanitize",
    response_model=PrivacyResponse
)
def sanitize_context(data: PrivacyRequest):

    return privacy_service.sanitize(data.text)


@router.get("/status")
def privacy_status():

    return {
        "processing_mode": "local",
        "masking_method": "regex",
        "sensitive_data_masking": True,
        "raw_input_persisted_by_service": False,
        "external_api_used_by_service": False,
        "database_type": "Relate Embedded",
        "encryption_at_rest": False,
        "security_level": "prototype",
        "supported_categories": list(
            privacy_service.PATTERNS.keys()
        )
    }
