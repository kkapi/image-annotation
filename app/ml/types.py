"""Базовые dataclass'ы для передачи данных между стадиями пайплайна."""
from dataclasses import dataclass, field
from datetime import datetime


@dataclass
class Tag:
    name: str          # русское название
    name_en: str       # английское название (для дебага и согласования)
    score: float       # confidence от модели
    source: str        # "ram", "ru_clip", "merged"


@dataclass
class CaptionResult:
    text_ru: str
    text_en: str | None = None
    rag_used: bool = False
    rag_neighbour_ids: list[str] = field(default_factory=list)


@dataclass
class TaggingResult:
    tags: list[Tag]


@dataclass
class ConsistencyReport:
    """Результат стадии согласования."""
    score: float                         # итоговый consistency ∈ [0, 1]
    tags_kept: list[Tag]                 # теги, прошедшие фильтр
    tags_filtered: list[Tag]             # отфильтрованные как несогласованные
    caption_image_similarity: float      # описание ↔ изображение
    tags_caption_similarity: float       # средняя теги ↔ описание


@dataclass
class AnnotationResult:
    """Финальный результат пайплайна для сохранения и отдачи в API."""
    caption_ru: str
    caption_en: str | None
    tags: list[Tag]
    consistency_score: float
    rag_used: bool
    rag_neighbours: list[str]
    inference_time_ms: int
    pipeline_version: str = "0.1.0"
    created_at: datetime = field(default_factory=datetime.utcnow)
