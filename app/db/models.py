"""
Модели БД.
SQLite + SQLAlchemy 2.0 с async-поддержкой.
"""
from datetime import datetime
from typing import Optional

from sqlalchemy import String, Integer, Float, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(default=True)
    tier: Mapped[str] = mapped_column(String(32), default="free")  # free / pro
    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)

    api_keys: Mapped[list["ApiKey"]] = relationship(back_populates="user")
    annotations: Mapped[list["Annotation"]] = relationship(back_populates="user")


class ApiKey(Base):
    __tablename__ = "api_keys"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    key_hash: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    key_prefix: Mapped[str] = mapped_column(String(32), default="ak_")
    name: Mapped[str] = mapped_column(String(128))
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
    last_used_at: Mapped[Optional[datetime]] = mapped_column(default=None)

    user: Mapped["User"] = relationship(back_populates="api_keys")


class Annotation(Base):
    __tablename__ = "annotations"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), index=True, default=None)
    image_path: Mapped[str] = mapped_column(String(512))
    image_hash: Mapped[str] = mapped_column(String(64), index=True)
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)

    # Результаты пайплайна
    caption_ru: Mapped[str] = mapped_column(Text)
    caption_en: Mapped[Optional[str]] = mapped_column(Text, default=None)
    tags: Mapped[list] = mapped_column(JSON)  # [{"name": "...", "score": 0.94}, ...]
    consistency_score: Mapped[float] = mapped_column(Float)

    # Технические метрики
    inference_time_ms: Mapped[int] = mapped_column(Integer)
    rag_used: Mapped[bool] = mapped_column(default=False)
    rag_neighbours: Mapped[Optional[list]] = mapped_column(JSON, default=None)
    pipeline_version: Mapped[str] = mapped_column(String(32), default="0.1.0")

    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow, index=True)

    user: Mapped["User"] = relationship(back_populates="annotations")


class UsageLog(Base):
    """Учёт использования для тарификации и rate-limiting."""
    __tablename__ = "usage_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    api_key_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("api_keys.id"), default=None
    )
    endpoint: Mapped[str] = mapped_column(String(128))
    status_code: Mapped[int] = mapped_column(Integer)
    timestamp: Mapped[datetime] = mapped_column(default=datetime.utcnow, index=True)
