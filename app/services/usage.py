"""Сервис логирования использования и статистики."""
from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Annotation, UsageLog


async def log_usage(
    session: AsyncSession,
    user_id: int,
    endpoint: str,
    status_code: int,
    api_key_id: int | None = None,
) -> None:
    log = UsageLog(
        user_id=user_id,
        api_key_id=api_key_id,
        endpoint=endpoint,
        status_code=status_code,
    )
    session.add(log)
    await session.commit()


async def count_today_usage(session: AsyncSession, user_id: int) -> int:
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    result = await session.execute(
        select(func.count())
        .select_from(UsageLog)
        .where(
            UsageLog.user_id == user_id,
            UsageLog.timestamp >= today,
            UsageLog.status_code < 400,
        )
    )
    return result.scalar() or 0


async def get_usage_stats(session: AsyncSession, user_id: int) -> dict:
    since_7d = datetime.utcnow() - timedelta(days=7)

    total_result = await session.execute(
        select(func.count())
        .select_from(Annotation)
        .where(Annotation.user_id == user_id)
    )
    total = total_result.scalar() or 0

    week_result = await session.execute(
        select(func.count())
        .select_from(Annotation)
        .where(Annotation.user_id == user_id, Annotation.created_at >= since_7d)
    )
    week_count = week_result.scalar() or 0

    avg_score_result = await session.execute(
        select(func.avg(Annotation.consistency_score)).where(
            Annotation.user_id == user_id,
            Annotation.created_at >= since_7d,
        )
    )
    avg_score = avg_score_result.scalar() or 0.0

    avg_time_result = await session.execute(
        select(func.avg(Annotation.inference_time_ms)).where(
            Annotation.user_id == user_id
        )
    )
    avg_time = avg_time_result.scalar() or 0

    today_used = await count_today_usage(session, user_id)

    # По дням: группировка через strftime (SQLite)
    daily_result = await session.execute(
        select(
            func.strftime("%Y-%m-%d", Annotation.created_at).label("day"),
            func.count().label("cnt"),
            func.avg(Annotation.consistency_score).label("avg_score"),
        )
        .where(Annotation.user_id == user_id, Annotation.created_at >= since_7d)
        .group_by(func.strftime("%Y-%m-%d", Annotation.created_at))
        .order_by(func.strftime("%Y-%m-%d", Annotation.created_at))
    )
    daily_rows = daily_result.fetchall()

    return {
        "total_annotations": total,
        "week_annotations": week_count,
        "avg_consistency_score": round(float(avg_score), 3),
        "avg_inference_time_ms": int(avg_time),
        "today_used": today_used,
        "daily_stats": [
            {"day": row.day, "count": row.cnt, "avg_score": round(float(row.avg_score or 0), 3)}
            for row in daily_rows
        ],
    }
