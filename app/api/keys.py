"""
Управление API-ключами.

POST   /api/v1/keys        — создать ключ (требует JWT)
GET    /api/v1/keys        — список ключей (требует JWT)
DELETE /api/v1/keys/{id}   — удалить ключ (требует JWT)
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.models import User
from app.db.session import get_session
from app.schemas.api import ApiKeyCreate, ApiKeyResponse
from app.services.keys import create_api_key, delete_api_key, list_api_keys

router = APIRouter(prefix="/keys", tags=["keys"])


@router.post(
    "",
    response_model=ApiKeyResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Создать API-ключ",
    description="Возвращает полное значение ключа единственный раз. Сохраните его.",
)
async def create_key(
    body: ApiKeyCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ApiKeyResponse:
    record, raw_key = await create_api_key(session, user.id, body.name)
    return ApiKeyResponse(
        id=record.id,
        name=record.name,
        key=raw_key,
        key_prefix=record.key_prefix,
        created_at=record.created_at,
        last_used_at=record.last_used_at,
        is_active=record.is_active,
    )


@router.get("", response_model=list[ApiKeyResponse], summary="Список API-ключей")
async def list_keys(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[ApiKeyResponse]:
    keys = await list_api_keys(session, user.id)
    return [
        ApiKeyResponse(
            id=k.id,
            name=k.name,
            key=None,
            key_prefix=k.key_prefix,
            created_at=k.created_at,
            last_used_at=k.last_used_at,
            is_active=k.is_active,
        )
        for k in keys
    ]


@router.delete("/{key_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Удалить API-ключ", response_model=None)
async def delete_key(
    key_id: int,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    deleted = await delete_api_key(session, key_id, user.id)
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ключ не найден")
