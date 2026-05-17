"""
Главный оркестратор ML-пайплайна.

Соединяет все стадии в единый поток обработки:
    image → preprocessing → RAG retrieve → tagging || captioning →
    reconciliation → consistency score → result

Используется и в API, и в Jupyter-ноутбуках для экспериментов.
"""
from __future__ import annotations

import time
from pathlib import Path

from PIL import Image

from app.core.config import settings
from app.core.logging import logger
from app.ml.captioner import get_captioner, CaptionerProtocol
from app.ml.tagger import get_tagger, TaggerProtocol
from app.ml.reconciler import get_reconciler, ReconcilerProtocol
from app.ml.rag import get_rag, RagProtocol
from app.ml.types import AnnotationResult, Tag


class AnnotationPipeline:
    """
    Координирует все стадии пайплайна. Загружает модели один раз
    при инициализации и переиспользует.

    Использование:
        pipeline = AnnotationPipeline()
        result = pipeline.run("path/to/image.jpg")
    """

    def __init__(
        self,
        captioner: CaptionerProtocol | None = None,
        tagger: TaggerProtocol | None = None,
        reconciler: ReconcilerProtocol | None = None,
        rag: RagProtocol | None = None,
        mock: bool | None = None,
    ) -> None:
        logger.info("Инициализация AnnotationPipeline...")
        self.captioner = captioner or get_captioner(mock=mock)
        self.tagger = tagger or get_tagger(mock=mock)
        self.reconciler = reconciler or get_reconciler(mock=mock)
        self.rag = rag or get_rag(mock=mock)
        logger.info("Pipeline готов к работе")

    # -----------------------------------------------------------------
    # Стадия 1: препроцессинг
    # -----------------------------------------------------------------
    def _preprocess(self, image_path: str | Path) -> Image.Image:
        image = Image.open(image_path).convert("RGB")
        # Ресайз слишком больших изображений для экономии VRAM
        max_side = 1024
        if max(image.size) > max_side:
            image.thumbnail((max_side, max_side), Image.LANCZOS)
        return image

    # -----------------------------------------------------------------
    # Главный метод
    # -----------------------------------------------------------------
    def run(
        self,
        image_path: str | Path,
        use_rag: bool | None = None,
    ) -> AnnotationResult:
        """
        Полный прогон пайплайна на одном изображении.
        """
        start = time.perf_counter()

        # 1. Препроцессинг
        image = self._preprocess(image_path)

        # 2. RAG retrieval
        rag_examples: list[dict] = []
        if use_rag if use_rag is not None else settings.rag_enabled:
            try:
                rag_examples = self.rag.retrieve_neighbours(
                    image, top_k=settings.rag_top_k
                )
                if rag_examples:
                    for i, ex in enumerate(rag_examples):
                        logger.debug(
                            f"RAG сосед {i+1}/{len(rag_examples)} "
                            f"(distance={ex['distance']:.3f}): {ex['caption']}"
                        )
                else:
                    logger.debug("RAG: соседей не найдено (индекс пуст или все за порогом)")
            except Exception as e:
                logger.warning(f"RAG retrieval упал: {e}; продолжаем без него")

        # 3a. Tagging stream
        tagging_result = self.tagger.tag(image)

        # 3b. Captioning stream
        caption_result = self.captioner.generate(image, rag_examples=rag_examples)

        # 4. Reconciliation
        consistency = self.reconciler.reconcile(
            image=image,
            caption_ru=caption_result.text_ru,
            tags=tagging_result.tags,
        )

        # 5. Финальный результат
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        result = AnnotationResult(
            caption_ru=caption_result.text_ru,
            caption_en=caption_result.text_en,
            tags=consistency.tags_kept[:5],
            consistency_score=consistency.score,
            rag_used=caption_result.rag_used,
            rag_neighbours=caption_result.rag_neighbour_ids,
            inference_time_ms=elapsed_ms,
        )

        logger.info(
            f"Аннотация готова за {elapsed_ms} мс, "
            f"тегов оставлено: {len(result.tags)}, "
            f"consistency: {result.consistency_score:.3f}"
        )
        return result


# Глобальный singleton — в FastAPI создаётся один раз при старте
_pipeline_instance: AnnotationPipeline | None = None


def get_pipeline() -> AnnotationPipeline:
    """FastAPI dependency."""
    global _pipeline_instance
    if _pipeline_instance is None:
        _pipeline_instance = AnnotationPipeline()
    return _pipeline_instance
