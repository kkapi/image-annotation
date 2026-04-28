"""Сервис сохранения и получения аннотаций из БД."""
from __future__ import annotations

from pathlib import Path

from PIL import Image
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Annotation
from app.ml.types import AnnotationResult


async def save_annotation(
    session: AsyncSession,
    result: AnnotationResult,
    image_path: Path,
    image_hash: str,
    user_id: int | None = None,
) -> Annotation:
    with Image.open(image_path) as img:
        width, height = img.size

    record = Annotation(
        user_id=user_id,
        image_path=str(image_path),
        image_hash=image_hash,
        width=width,
        height=height,
        caption_ru=result.caption_ru,
        caption_en=result.caption_en,
        tags=[
            {"name": t.name, "name_en": t.name_en, "score": t.score, "source": t.source}
            for t in result.tags
        ],
        consistency_score=result.consistency_score,
        inference_time_ms=result.inference_time_ms,
        rag_used=result.rag_used,
        rag_neighbours=result.rag_neighbours or [],
        pipeline_version=result.pipeline_version,
    )
    session.add(record)
    await session.commit()
    await session.refresh(record)
    return record
