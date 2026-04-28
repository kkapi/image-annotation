"""
Бизнес-логика аутентификации.

Ответственность:
  - хеширование / проверка паролей (bcrypt)
  - создание и верификация JWT access/refresh токенов
  - регистрация и поиск пользователя в БД
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import bcrypt
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.models import User

ALGORITHM = "HS256"


# ---------------------------------------------------------------------------
# Пароли
# ---------------------------------------------------------------------------

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())


# ---------------------------------------------------------------------------
# JWT
# ---------------------------------------------------------------------------

def _create_token(user_id: int, token_type: str, ttl: timedelta) -> str:
    expire = datetime.now(timezone.utc) + ttl
    payload = {"sub": str(user_id), "type": token_type, "exp": expire}
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def create_access_token(user_id: int) -> str:
    return _create_token(
        user_id, "access", timedelta(minutes=settings.access_token_ttl_minutes)
    )


def create_refresh_token(user_id: int) -> str:
    return _create_token(
        user_id, "refresh", timedelta(days=settings.refresh_token_ttl_days)
    )


def decode_token(token: str, expected_type: str) -> int:
    """Декодирует JWT и возвращает user_id. Бросает ValueError при любой ошибке."""
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
    except JWTError as e:
        raise ValueError(f"Невалидный токен: {e}") from e

    if payload.get("type") != expected_type:
        raise ValueError(f"Ожидался тип токена '{expected_type}'")

    sub = payload.get("sub")
    if not sub:
        raise ValueError("Токен не содержит sub")

    return int(sub)


# ---------------------------------------------------------------------------
# Пользователи
# ---------------------------------------------------------------------------

async def get_user_by_email(session: AsyncSession, email: str) -> User | None:
    result = await session.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


async def get_user_by_id(session: AsyncSession, user_id: int) -> User | None:
    result = await session.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


async def register_user(session: AsyncSession, email: str, password: str) -> User:
    """Создаёт нового пользователя. Бросает ValueError если email занят."""
    if await get_user_by_email(session, email):
        raise ValueError("Пользователь с таким email уже существует")

    user = User(email=email, hashed_password=hash_password(password))
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user


async def authenticate_user(
    session: AsyncSession, email: str, password: str
) -> User:
    """Проверяет email и пароль. Бросает ValueError при неверных данных."""
    user = await get_user_by_email(session, email)
    if not user or not verify_password(password, user.hashed_password):
        raise ValueError("Неверный email или пароль")
    if not user.is_active:
        raise ValueError("Аккаунт деактивирован")
    return user
