"""
FastAPI dependencies для защищённых эндпоинтов.

Использование:
    @router.get("/me")
    async def me(user: User = Depends(get_current_user)):
        ...
"""
from __future__ import annotations

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session
from app.db.models import User
from app.services.auth import decode_token, get_user_by_id

_bearer = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    session: AsyncSession = Depends(get_session),
) -> User:
    token = credentials.credentials

    # API-ключи (ak_...) обрабатываются отдельно — здесь только JWT
    if token.startswith("ak_"):
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "API-ключи не поддерживаются на этом эндпоинте",
        )

    try:
        user_id = decode_token(token, expected_type="access")
    except ValueError as e:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(e))

    user = await get_user_by_id(session, user_id)
    if not user or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Пользователь не найден")

    return user
