"""
Конфигурация приложения.
Все параметры читаются из .env, либо берутся значения по умолчанию.
"""
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- Приложение ---
    app_name: str = "Image Annotation Service"
    app_version: str = "0.1.0"
    debug: bool = True
    environment: Literal["dev", "prod", "test"] = "dev"

    # --- API ---
    api_prefix: str = "/api/v1"
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    # --- Безопасность ---
    secret_key: str = "CHANGE_ME_IN_PRODUCTION_USE_OPENSSL_RAND_HEX_32"
    access_token_ttl_minutes: int = 30
    refresh_token_ttl_days: int = 7
    api_key_prefix: str = "ak_"

    # --- БД ---
    database_url: str = f"sqlite+aiosqlite:///{BASE_DIR / 'data' / 'annotations.db'}"

    # --- Хранилище ---
    uploads_dir: Path = BASE_DIR / "data" / "uploads"
    max_upload_size_mb: int = 20
    allowed_image_formats: tuple[str, ...] = ("JPEG", "PNG", "WEBP")

    # --- ML: общие ---
    device: Literal["cuda", "cpu", "auto"] = "auto"
    use_quantization: bool = True
    inference_mode: Literal["fast", "quality"] = "quality"

    # --- ML: модели ---
    captioner_model: str = "Qwen/Qwen2.5-VL-3B-Instruct"
    tagger_model: str = "xinyu1205/recognize-anything-plus-model"
    ru_clip_model: str = "ai-forever/ruclip-vit-base-patch32-384"
    multilingual_clip_model: str = (
        "sentence-transformers/clip-ViT-B-32-multilingual-v1"
    )

    # --- ML: пайплайн ---
    caption_max_new_tokens: int = 100
    caption_prompt_ru: str = (
        "Опишите изображение одним-двумя предложениями на русском языке. "
        "Будьте точным и лаконичным, используйте только то, что действительно "
        "видно на изображении. Не выдумывайте детали."
    )
    tags_top_k: int = 15
    # CLIP cosine text↔image similarities live in ~[0.15, 0.30], not [0, 1]
    tag_min_confidence: float = 0.20
    consistency_threshold: float = 0.240  # tag-image cosine similarity (CLIP ~[0.15,0.35])

    # --- RAG ---
    chroma_persist_dir: Path = BASE_DIR / "data" / "chroma"
    rag_collection_name: str = "image_annotations"
    rag_top_k: int = 3
    rag_enabled: bool = True

    # --- Тарифы ---
    free_tier_daily_limit: int = 100
    pro_tier_daily_limit: int = 10000


settings = Settings()
