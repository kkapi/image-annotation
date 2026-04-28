"""Pydantic-схемы для API."""
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# Общие
# ---------------------------------------------------------------------------

class TagSchema(BaseModel):
    name: str = Field(..., description="Тег на русском")
    name_en: str = Field(..., description="Английский эквивалент тега")
    score: float = Field(..., ge=0, le=1, description="Confidence от модели")
    source: str = Field(..., description="Источник: ram / ru_clip / merged")


# ---------------------------------------------------------------------------
# Аннотация
# ---------------------------------------------------------------------------

class AnnotationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    caption_ru: str
    tags: list[TagSchema]
    consistency_score: float = Field(..., ge=0, le=1)
    rag_used: bool
    inference_time_ms: int
    pipeline_version: str
    created_at: datetime


class AnnotationListResponse(BaseModel):
    items: list[AnnotationResponse]
    total: int
    page: int
    page_size: int


# ---------------------------------------------------------------------------
# Аутентификация
# ---------------------------------------------------------------------------

class UserCreate(BaseModel):
    email: str
    password: str = Field(..., min_length=8)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    tier: str
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


class ApiKeyCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)


class ApiKeyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    key: str | None = None  # выдаётся ОДИН РАЗ при создании
    created_at: datetime
    last_used_at: datetime | None = None
    is_active: bool


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

class HealthResponse(BaseModel):
    status: str
    version: str
    ml_mode: str  # "production" / "mock"
