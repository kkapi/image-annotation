"""Эндпоинты health и meta."""
import os

from fastapi import APIRouter

from app.core.config import settings
from app.schemas.api import HealthResponse


router = APIRouter(tags=["meta"])


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        ml_mode="mock" if os.getenv("USE_MOCK_ML") == "1" else "production",
    )
