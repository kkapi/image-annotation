"""Сервис управления API-ключами."""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.models import ApiKey, User


def _generate_raw_key() -> str:
    return settings.api_key_prefix + secrets.token_urlsafe(32)


def _hash_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode()).hexdigest()


async def create_api_key(
    session: AsyncSession, user_id: int, name: str
) -> tuple[ApiKey, str]:
    raw_key = _generate_raw_key()
    record = ApiKey(
        user_id=user_id,
        key_hash=_hash_key(raw_key),
        key_prefix=raw_key[:16],
        name=name,
    )
    session.add(record)
    await session.commit()
    await session.refresh(record)
    return record, raw_key


async def validate_api_key(session: AsyncSession, raw_key: str) -> User | None:
    key_hash = _hash_key(raw_key)
    result = await session.execute(
        select(ApiKey).where(ApiKey.key_hash == key_hash, ApiKey.is_active == True)  # noqa: E712
    )
    key_record = result.scalar_one_or_none()
    if not key_record:
        return None

    key_record.last_used_at = datetime.now(timezone.utc).replace(tzinfo=None)
    await session.commit()

    user_result = await session.execute(
        select(User).where(User.id == key_record.user_id, User.is_active == True)  # noqa: E712
    )
    return user_result.scalar_one_or_none()


async def list_api_keys(session: AsyncSession, user_id: int) -> list[ApiKey]:
    result = await session.execute(
        select(ApiKey)
        .where(ApiKey.user_id == user_id, ApiKey.is_active == True)  # noqa: E712
        .order_by(ApiKey.created_at.desc())
    )
    return list(result.scalars().all())


async def delete_api_key(session: AsyncSession, key_id: int, user_id: int) -> bool:
    result = await session.execute(
        select(ApiKey).where(ApiKey.id == key_id, ApiKey.user_id == user_id)
    )
    key = result.scalar_one_or_none()
    if not key:
        return False
    key.is_active = False
    await session.commit()
    return True
