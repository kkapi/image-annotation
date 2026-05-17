"""
Статистика использования.

GET /api/v1/usage — сводка для дашборда и профиля
"""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.models import User
from app.db.session import get_session
from app.schemas.api import UsageResponse
from app.services.usage import get_usage_stats

router = APIRouter(prefix="/usage", tags=["usage"])


@router.get("", response_model=UsageResponse, summary="Статистика использования")
async def get_usage(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> UsageResponse:
    stats = await get_usage_stats(session, user.id)
    limit = (
        settings.pro_tier_daily_limit
        if user.tier == "pro"
        else settings.free_tier_daily_limit
    )
    used = stats["today_used"]
    return UsageResponse(
        daily_limit=limit,
        daily_used=used,
        daily_remaining=max(0, limit - used),
        total_annotations=stats["total_annotations"],
        week_annotations=stats["week_annotations"],
        avg_consistency_score=stats["avg_consistency_score"],
        avg_inference_time_ms=stats["avg_inference_time_ms"],
        daily_stats=stats["daily_stats"],
    )
