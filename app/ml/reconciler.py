"""
Модуль кросс-модального согласования тегов и описания.

Это ключевой компонент, реализующий научную новизну работы:
  1. Считаем эмбеддинг описания (multilingual CLIP)
  2. Считаем эмбеддинг изображения (CLIP image encoder)
  3. Для каждого тега считаем эмбеддинг и cosine similarity с описанием
  4. Отфильтровываем теги ниже порога consistency_threshold
  5. Агрегируем итоговый consistency score

Формула consistency_score:
    score = 0.4 * sim(caption, image)
          + 0.4 * mean(sim(tag_i, caption))
          + 0.2 * (kept_tags / total_tags)
"""
from __future__ import annotations

import os
from typing import Protocol

import numpy as np
from PIL import Image

from app.core.config import settings
from app.core.logging import logger
from app.ml.types import Tag, ConsistencyReport


class ReconcilerProtocol(Protocol):
    def reconcile(
        self,
        image: Image.Image,
        caption_ru: str,
        tags: list[Tag],
    ) -> ConsistencyReport:
        ...


def _cosine(a: np.ndarray, b: np.ndarray) -> float:
    """Cosine similarity между двумя векторами."""
    na = np.linalg.norm(a)
    nb = np.linalg.norm(b)
    if na == 0 or nb == 0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


# ---------------------------------------------------------------------------
# Mock
# ---------------------------------------------------------------------------

class MockReconciler:
    def __init__(self) -> None:
        logger.warning("Reconciler работает в MOCK-режиме")

    def reconcile(
        self,
        image: Image.Image,
        caption_ru: str,
        tags: list[Tag],
    ) -> ConsistencyReport:
        # В заглушке оставляем все теги, выдаём фиктивный score
        return ConsistencyReport(
            score=0.85,
            tags_kept=tags,
            tags_filtered=[],
            caption_image_similarity=0.78,
            tags_caption_similarity=0.82,
        )


# ---------------------------------------------------------------------------
# Реальная реализация
# ---------------------------------------------------------------------------

class CLIPReconciler:
    """
    Использует multilingual CLIP для согласования.

    Модель: sentence-transformers/clip-ViT-B-32-multilingual-v1
    — это связка: оригинальный CLIP image encoder + многоязычный text encoder
    (обучен на парах en↔другие языки), что позволяет напрямую сравнивать
    русский текст с изображением.
    """

    def __init__(self) -> None:
        from sentence_transformers import SentenceTransformer

        logger.info(f"Загружаем multilingual CLIP: {settings.multilingual_clip_model}")
        # text encoder
        self.text_model = SentenceTransformer(settings.multilingual_clip_model)
        # image encoder — оригинальный CLIP-ViT-B-32
        self.image_model = SentenceTransformer("clip-ViT-B-32")
        logger.info("Reconciler загружен")

    def reconcile(
        self,
        image: Image.Image,
        caption_ru: str,
        tags: list[Tag],
    ) -> ConsistencyReport:
        if not tags:
            return ConsistencyReport(
                score=0.0, tags_kept=[], tags_filtered=[],
                caption_image_similarity=0.0,
                tags_caption_similarity=0.0,
            )

        # 1. Эмбеддинги
        image_emb = self.image_model.encode(image, convert_to_numpy=True)
        caption_emb = self.text_model.encode(caption_ru, convert_to_numpy=True)
        tag_texts = [t.name for t in tags]
        tag_embs = self.text_model.encode(tag_texts, convert_to_numpy=True)

        # 2. Сходства
        # caption ↔ image — должно быть высоким; если низкое — caption галлюцинирует
        caption_image_sim = _cosine(caption_emb, image_emb)

        # tags ↔ image — фильтруем теги, не соответствующие изображению.
        # Сравниваем с IMAGE, а не с caption: text-to-text similarity слишком
        # высокое для всех тематически близких слов (кошка/тигр/леопард все ~0.78),
        # тогда как image-to-text разделяет визуально присутствующие объекты.
        # Multilingual text encoder выровнен с CLIP image encoder намеренно.
        threshold = settings.consistency_threshold
        kept: list[Tag] = []
        filtered: list[Tag] = []
        tag_image_sims: list[float] = []
        tag_caption_sims: list[float] = []
        for tag, emb in zip(tags, tag_embs):
            sim_img = _cosine(emb, image_emb)
            sim_cap = _cosine(emb, caption_emb)
            tag_image_sims.append(sim_img)
            tag_caption_sims.append(sim_cap)
            if sim_img >= threshold:
                kept.append(tag)
            else:
                filtered.append(tag)

        kept_ratio = len(kept) / len(tags) if tags else 0.0

        # Среднее по ВСЕМ тегам — включает отфильтрованные, поэтому
        # объективно отражает качество предложенного набора тегов.
        # kept_ratio отдельно штрафует за низкую долю прошедших.
        tags_image_sim = float(np.mean(tag_image_sims)) if tag_image_sims else 0.0
        tags_caption_sim = float(np.mean(tag_caption_sims)) if tag_caption_sims else 0.0

        # 3. Финальный consistency score
        #   0.4 · norm(sim(описание, фото))  — описание не галлюцинирует
        #   0.4 · norm(mean(sim(тег, фото))) — теги визуально обоснованы
        #   0.2 · kept_ratio                 — доля тегов прошедших фильтр
        #
        # CLIP image-text similarity живёт в ~[0.10, 0.40].
        # Нормируем каждый компонент в [0, 1] через min-max по этому диапазону,
        # а не делим общую сумму на один коэффициент — это устраняет потолок.
        _CLIP_LO, _CLIP_HI = 0.10, 0.40

        def _norm(x: float) -> float:
            return float(np.clip((x - _CLIP_LO) / (_CLIP_HI - _CLIP_LO), 0.0, 1.0))

        raw = (
            0.4 * _norm(caption_image_sim)
            + 0.4 * _norm(tags_image_sim)
            + 0.2 * kept_ratio
        )
        # Степенное преобразование: CLIP-сходства нелинейно связаны с
        # воспринимаемым качеством, корень сжимает нижний хвост и
        # переводит типичный диапазон [0.4, 0.7] в [0.6, 0.84].
        score = float(np.clip(np.sqrt(raw), 0.0, 1.0))

        logger.debug(
            f"Consistency: cap-img={caption_image_sim:.3f}, "
            f"tag-img={tags_image_sim:.3f}, "
            f"kept={len(kept)}/{len(tags)}, score={score:.3f}"
        )

        return ConsistencyReport(
            score=score,
            tags_kept=kept,
            tags_filtered=filtered,
            caption_image_similarity=caption_image_sim,
            tags_caption_similarity=tags_caption_sim,
        )


# ---------------------------------------------------------------------------
# Фабрика
# ---------------------------------------------------------------------------

def get_reconciler(mock: bool | None = None) -> ReconcilerProtocol:
    if mock is None:
        mock = os.getenv("USE_MOCK_ML", "0") == "1"
    if mock:
        return MockReconciler()
    return CLIPReconciler()
