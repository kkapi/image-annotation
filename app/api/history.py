"""
История аннотаций.

GET /api/v1/annotations              — список с пагинацией
GET /api/v1/annotations/export       — экспорт в CSV или JSON (?format=csv|json)
GET /api/v1/annotations/{id}         — конкретная запись
"""
from __future__ import annotations

import csv
import io
import json as json_module
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response, StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.models import Annotation, User
from app.db.session import get_session
from app.schemas.api import AnnotationListResponse, AnnotationResponse, TagSchema

router = APIRouter(prefix="/annotations", tags=["history"])


@router.get("", response_model=AnnotationListResponse, summary="История аннотаций")
async def list_annotations(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> AnnotationListResponse:
    total_result = await session.execute(
        select(func.count())
        .select_from(Annotation)
        .where(Annotation.user_id == user.id)
    )
    total = total_result.scalar() or 0

    result = await session.execute(
        select(Annotation)
        .where(Annotation.user_id == user.id)
        .order_by(Annotation.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    items = list(result.scalars().all())
    page = offset // limit + 1

    return AnnotationListResponse(
        items=[_to_response(a) for a in items],
        total=total,
        page=page,
        page_size=limit,
    )


# ВАЖНО: маршрут /export должен быть ВЫШЕ /{annotation_id},
# иначе FastAPI будет пытаться распарсить "export" как int.
@router.get("/export", summary="Экспорт аннотаций", response_model=None)
async def export_annotations(
    format: str = Query(default="json", pattern="^(json|csv)$"),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    result = await session.execute(
        select(Annotation)
        .where(Annotation.user_id == user.id)
        .order_by(Annotation.created_at.desc())
    )
    items = list(result.scalars().all())

    if format == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "id", "created_at", "caption_ru", "tags",
            "consistency_score", "rag_used", "inference_time_ms",
            "pipeline_version", "image_url",
        ])
        for a in items:
            tags_str = ", ".join(t["name"] for t in a.tags)
            writer.writerow([
                a.id,
                a.created_at.isoformat(),
                a.caption_ru,
                tags_str,
                round(a.consistency_score, 4),
                a.rag_used,
                a.inference_time_ms,
                a.pipeline_version,
                _image_url(a.image_path),
            ])
        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue().encode("utf-8-sig")]),  # utf-8-sig для Excel
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=annotations.csv"},
        )

    # JSON
    data = [
        {
            "id": a.id,
            "created_at": a.created_at.isoformat(),
            "caption_ru": a.caption_ru,
            "tags": a.tags,
            "consistency_score": round(a.consistency_score, 4),
            "rag_used": a.rag_used,
            "inference_time_ms": a.inference_time_ms,
            "pipeline_version": a.pipeline_version,
            "image_url": _image_url(a.image_path),
        }
        for a in items
    ]
    return Response(
        content=json_module.dumps(data, ensure_ascii=False, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=annotations.json"},
    )


@router.get("/{annotation_id}", response_model=AnnotationResponse, summary="Аннотация по ID")
async def get_annotation(
    annotation_id: int,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> AnnotationResponse:
    result = await session.execute(
        select(Annotation).where(
            Annotation.id == annotation_id,
            Annotation.user_id == user.id,
        )
    )
    annotation = result.scalar_one_or_none()
    if not annotation:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Аннотация не найдена")
    return _to_response(annotation)


def _image_url(image_path: str | None) -> str | None:
    if not image_path:
        return None
    return f"/uploads/{Path(image_path).name}"


def _to_response(a: Annotation) -> AnnotationResponse:
    return AnnotationResponse(
        id=a.id,
        caption_ru=a.caption_ru,
        tags=[TagSchema(**t) for t in a.tags],
        consistency_score=a.consistency_score,
        rag_used=a.rag_used,
        inference_time_ms=a.inference_time_ms,
        pipeline_version=a.pipeline_version,
        created_at=a.created_at,
        image_url=_image_url(a.image_path),
    )
