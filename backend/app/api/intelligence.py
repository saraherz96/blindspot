
from uuid import UUID

import httpx

from fastapi import APIRouter, HTTPException

from app.intelligence.system_detector import system_detector
from app.intelligence.ollama_provider import ollama_provider
from app.services.extraction_service import extraction_service
from app.services.project_service import project_service

from app.schemas.extraction import (
    ExtractionRequest,
    ExtractionResponse
)


router = APIRouter(
    prefix="/api/intelligence",
    tags=["Intelligence"]
)


@router.get("/capabilities")
def get_capabilities():

    resources = system_detector.detect()

    return {
        **resources,
        "ollama_available": ollama_provider.is_available(),
        "cloud_fallback_enabled": False
    }


@router.get("/models")
def get_models():

    try:
        return {
            "models": ollama_provider.list_models()
        }

    except httpx.HTTPError:
        raise HTTPException(
            status_code=503,
            detail="Local Ollama is unavailable."
        )


@router.post(
    "/projects/{project_id}/extract",
    response_model=ExtractionResponse
)
def extract_context(
    project_id: UUID,
    data: ExtractionRequest
):

    project = project_service.get_project(
        str(project_id)
    )

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    try:
        return extraction_service.extract(
            project_id=str(project_id),
            text=data.text,
            model=data.model
        )

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Local model processing timed out."
        )

    except httpx.HTTPError:
        raise HTTPException(
            status_code=503,
            detail="Local Ollama processing failed."
        )

    except ValueError as e:
        print(f"Extraction error: {type(e).__name__}")

        raise HTTPException(
            status_code=422,
            detail=f"Extraction failed: {type(e).__name__}"
        )
