"""
Эндпоинт аннотации изображений.

POST /api/v1/annotate
  multipart/form-data: file=<image>
  Authorization: Bearer <token>  (опционально — если передан, аннотация привязывается к пользователю)
  → JSON с тегами, описанием и consistency_score
"""
from __future__ import annotations

import hashlib
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from PIL import Image, UnidentifiedImageError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.logging import logger
from app.db.models import Annotation, User
from app.db.session import get_session
from app.ml.pipeline import get_pipeline
from app.schemas.api import AnnotationResponse, TagSchema
from app.services.annotations import save_annotation
from app.services.auth import decode_token, get_user_by_id
from app.services.keys import validate_api_key
from app.services.usage import count_today_usage

router = APIRouter(prefix="/annotate", tags=["annotation"])

_bearer = HTTPBearer(auto_error=False)


async def _optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    session: AsyncSession = Depends(get_session),
) -> Optional[User]:
    """Возвращает пользователя из JWT или API-ключа, иначе None."""
    if not credentials:
        return None
    token = credentials.credentials
    if token.startswith("ak_"):
        return await validate_api_key(session, token)
    try:
        user_id = decode_token(token, expected_type="access")
        return await get_user_by_id(session, user_id)
    except ValueError:
        return None


def _validate_and_save(file: UploadFile, content: bytes) -> tuple[Path, str]:
    """Валидирует изображение и сохраняет на диск. Возвращает (путь, sha256-хэш)."""
    if len(content) > settings.max_upload_size_mb * 1024 * 1024:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            f"Файл больше {settings.max_upload_size_mb} МБ",
        )

    file_hash = hashlib.sha256(content).hexdigest()
    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    suffix = Path(file.filename or "image.jpg").suffix.lower() or ".jpg"
    path = settings.uploads_dir / f"{file_hash[:16]}_{uuid.uuid4().hex[:8]}{suffix}"
    path.write_bytes(content)

    try:
        with Image.open(path) as img:
            img.verify()
            if img.format not in settings.allowed_image_formats:
                path.unlink(missing_ok=True)
                raise HTTPException(
                    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    f"Формат {img.format} не поддерживается. "
                    f"Допустимы: {', '.join(settings.allowed_image_formats)}",
                )
    except UnidentifiedImageError:
        path.unlink(missing_ok=True)
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Не удалось распознать изображение"
        )

    return path, file_hash


@router.post(
    "",
    response_model=AnnotationResponse,
    summary="Сгенерировать аннотацию для изображения",
    description=(
        "Принимает изображение, возвращает теги (на русском) и текстовое "
        "описание (на русском) с количественной оценкой согласованности "
        "consistency_score ∈ [0, 1]. Авторизация опциональна — если передан "
        "Bearer-токен, аннотация привязывается к аккаунту пользователя."
    ),
)
async def annotate_image(
    file: UploadFile = File(...),
    force: bool = Query(True, description="Пересчитать даже если изображение уже есть в кэше"),
    current_user: Optional[User] = Depends(_optional_user),
    session: AsyncSession = Depends(get_session),
) -> AnnotationResponse:
    content = await file.read()
    path, file_hash = _validate_and_save(file, content)
    user_id = current_user.id if current_user else None
    logger.info(f"Получено изображение {path.name}, user_id={user_id}, хэш={file_hash[:16]}")

    # Проверка квоты для авторизованных пользователей
    if current_user:
        limit = (
            settings.pro_tier_daily_limit
            if current_user.tier == "pro"
            else settings.free_tier_daily_limit
        )
        used_today = await count_today_usage(session, current_user.id)
        if used_today >= limit:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                f"Превышен дневной лимит: {limit} запросов. Попробуйте завтра.",
            )

    # Поиск кэшированного результата по хэшу изображения
    if not force:
        cached_result = await session.execute(
            select(Annotation).where(
                Annotation.image_hash == file_hash,
                Annotation.user_id == user_id,
            )
        )
        cached = cached_result.scalar_one_or_none()
        if cached is not None:
            logger.info(f"Кэш-хит: annotation_id={cached.id}, хэш={file_hash[:16]}")
            return AnnotationResponse(
                id=cached.id,
                caption_ru=cached.caption_ru,
                tags=[TagSchema(**t) for t in cached.tags],
                consistency_score=cached.consistency_score,
                rag_used=cached.rag_used,
                inference_time_ms=cached.inference_time_ms,
                pipeline_version=cached.pipeline_version,
                created_at=cached.created_at,
                cached=True,
            )

    pipeline = get_pipeline()
    try:
        result = pipeline.run(path)
    except NotImplementedError as e:
        raise HTTPException(
            status.HTTP_501_NOT_IMPLEMENTED,
            f"Реальные модели ещё не подключены: {e}. "
            f"Запустите с USE_MOCK_ML=1 для разработки.",
        )
    except Exception as e:
        logger.exception("Pipeline failed")
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            f"Ошибка обработки: {type(e).__name__}",
        )

    record = await save_annotation(session, result, path, file_hash, user_id=user_id)

    return AnnotationResponse(
        id=record.id,
        caption_ru=result.caption_ru,
        tags=[
            TagSchema(name=t.name, name_en=t.name_en, score=t.score, source=t.source)
            for t in result.tags
        ],
        consistency_score=result.consistency_score,
        rag_used=result.rag_used,
        inference_time_ms=result.inference_time_ms,
        pipeline_version=result.pipeline_version,
        created_at=record.created_at,
        cached=False,
    )
