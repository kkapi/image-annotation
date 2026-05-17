"""
FastAPI главный entry point.

Запуск:
    # Mock-режим (без GPU, для разработки API):
    USE_MOCK_ML=1 uvicorn app.main:app --reload

    # Production-режим (с реальными моделями):
    uvicorn app.main:app --host 0.0.0.0 --port 8000

OpenAPI:
    http://localhost:8000/docs
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api import annotate, auth, health, history, keys, usage
from app.core.config import settings
from app.core.logging import logger, setup_logging
from app.db.session import init_db


setup_logging()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"Запуск {settings.app_name} v{settings.app_version}")
    await init_db()
    # ML pipeline инициализируется лениво при первом запросе,
    # чтобы /docs открывался быстро.
    yield
    logger.info("Остановка приложения")


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix=settings.api_prefix)
app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(annotate.router, prefix=settings.api_prefix)
app.include_router(history.router, prefix=settings.api_prefix)
app.include_router(keys.router, prefix=settings.api_prefix)
app.include_router(usage.router, prefix=settings.api_prefix)

settings.uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.uploads_dir)), name="uploads")


@app.get("/", include_in_schema=False)
async def root():
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "docs": "/docs",
    }
