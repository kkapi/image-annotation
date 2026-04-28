"""
Модуль тегирования изображений.

Pipeline:
  1. RAM++ выдаёт английские теги с confidence
  2. Английские теги переводятся в русские через статический словарь
  3. ru-CLIP делает дополнительную zero-shot классификацию по русскому словарю
  4. Результаты объединяются с дедупликацией

В mock-режиме возвращает фиксированный набор тегов.
"""
from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Protocol

import numpy as np
from PIL import Image

from app.core.config import settings
from app.core.logging import logger
from app.ml.types import Tag, TaggingResult


class TaggerProtocol(Protocol):
    def tag(self, image: Image.Image) -> TaggingResult:
        ...


# ---------------------------------------------------------------------------
# Mock
# ---------------------------------------------------------------------------

class MockTagger:
    def __init__(self) -> None:
        logger.warning("Tagger работает в MOCK-режиме")

    def tag(self, image: Image.Image) -> TaggingResult:
        mock_tags = [
            Tag(name="изображение", name_en="image", score=0.95, source="mock"),
            Tag(name="объект", name_en="object", score=0.82, source="mock"),
            Tag(name="сцена", name_en="scene", score=0.78, source="mock"),
            Tag(name="цвет", name_en="color", score=0.65, source="mock"),
            Tag(name="текстура", name_en="texture", score=0.58, source="mock"),
        ]
        return TaggingResult(tags=mock_tags)


# ---------------------------------------------------------------------------
# Реальная реализация
# ---------------------------------------------------------------------------

TAG_VOCABULARY_PATH = Path(__file__).parent / "data" / "tag_vocab_en_ru.json"


def _cosine_batch(query: np.ndarray, matrix: np.ndarray) -> np.ndarray:
    """Cosine similarity между вектором query и каждой строкой matrix."""
    q_norm = query / (np.linalg.norm(query) + 1e-9)
    m_norms = np.linalg.norm(matrix, axis=1, keepdims=True) + 1e-9
    return (matrix / m_norms) @ q_norm


class HybridTagger:
    """
    Комбинирует RAM++ (открытый набор английских тегов)
    + ru-CLIP (zero-shot по фиксированному русскому словарю).

    RAM++ — опционален: если не установлен, работает только ru-CLIP.
    """

    def __init__(self) -> None:
        import torch

        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self._load_vocabulary()
        self._load_ru_clip()
        self._load_ram_plus_plus()
        logger.info(
            f"HybridTagger загружен | vocab={len(self.vocab_en_ru)} | "
            f"ram={'ok' if self.ram_model else 'off'} | device={self.device}"
        )

    # ------------------------------------------------------------------
    # Загрузка словаря
    # ------------------------------------------------------------------

    def _load_vocabulary(self) -> None:
        if TAG_VOCABULARY_PATH.exists():
            with TAG_VOCABULARY_PATH.open(encoding="utf-8") as f:
                self.vocab_en_ru: dict[str, str] = json.load(f)
            logger.debug(f"Словарь загружен: {len(self.vocab_en_ru)} тегов")
        else:
            logger.warning(
                f"Словарь {TAG_VOCABULARY_PATH} не найден, "
                "используется встроенный мини-словарь"
            )
            self.vocab_en_ru = self._builtin_minimal_vocab()

    @staticmethod
    def _builtin_minimal_vocab() -> dict[str, str]:
        return {
            "person": "человек", "man": "мужчина", "woman": "женщина",
            "child": "ребёнок", "cat": "кошка", "dog": "собака",
            "car": "автомобиль", "tree": "дерево", "building": "здание",
            "sky": "небо", "water": "вода", "grass": "трава",
            "indoor": "помещение", "outdoor": "улица", "food": "еда",
            "table": "стол", "chair": "стул",
        }

    # ------------------------------------------------------------------
    # Загрузка ru-CLIP
    # ------------------------------------------------------------------

    def _load_ru_clip(self) -> None:
        """
        Загружает multilingual CLIP для zero-shot классификации по русскому словарю.

        Модель: sentence-transformers/clip-ViT-B-32-multilingual-v1
        — та же, что и в CLIPReconciler, поддерживает русский текст напрямую.
        """
        from sentence_transformers import SentenceTransformer

        logger.info(f"Загружаем text encoder: {settings.multilingual_clip_model}")
        self._text_model = SentenceTransformer(
            settings.multilingual_clip_model,
            device=self.device,
        )
        logger.info("Загружаем image encoder: clip-ViT-B-32")
        self._image_model = SentenceTransformer("clip-ViT-B-32", device=self.device)

        # Предвычисляем эмбеддинги всех тегов из словаря — кешируем на весь lifecycle
        self._tag_keys: list[str] = list(self.vocab_en_ru.keys())    # english
        self._tag_values: list[str] = list(self.vocab_en_ru.values())  # russian
        logger.info(f"Предвычисляем эмбеддинги {len(self._tag_values)} тегов ...")
        t0 = time.monotonic()
        self._tag_embs: np.ndarray = self._text_model.encode(
            self._tag_values,
            batch_size=64,
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        logger.debug(f"Эмбеддинги тегов готовы за {time.monotonic() - t0:.1f}с")

    # ------------------------------------------------------------------
    # Загрузка RAM++
    # ------------------------------------------------------------------

    def _load_ram_plus_plus(self) -> None:
        """
        Загрузка RAM++ (Recognize Anything Model Plus).

        Требует: pip install git+https://github.com/xinyu1205/recognize-anything
        Если пакет не установлен — тагер работает только на ru-CLIP (graceful degradation).
        """
        try:
            from ram.models import ram_plus
            from ram import inference_ram as inference
            import torch

            logger.info(f"Загружаем RAM++: {settings.tagger_model}")
            self.ram_model = ram_plus(
                pretrained=settings.tagger_model,
                image_size=384,
                vit="swin_l",
            )
            self.ram_model.eval()
            self.ram_model = self.ram_model.to(self.device)
            self._ram_inference = inference
            logger.info("RAM++ загружен")
        except ImportError:
            logger.warning(
                "Пакет 'ram' не установлен — RAM++ отключён. "
                "Тагер работает только на ru-CLIP. "
                "Установка: pip install git+https://github.com/xinyu1205/recognize-anything"
            )
            self.ram_model = None
            self._ram_inference = None

    # ------------------------------------------------------------------
    # Инференс
    # ------------------------------------------------------------------

    def _run_ram(self, image: Image.Image) -> list[Tag]:
        """Запускает RAM++ и возвращает теги с переводом через словарь."""
        import torch
        from torchvision import transforms

        transform = transforms.Compose([
            transforms.Resize((384, 384)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406],
                                 std=[0.229, 0.224, 0.225]),
        ])
        tensor = transform(image.convert("RGB")).unsqueeze(0).to(self.device)

        with torch.inference_mode():
            # inference_ram возвращает строку вида "dog | cat | tree"
            raw: str = self._ram_inference(tensor, self.ram_model)

        tags: list[Tag] = []
        for en_tag in (t.strip() for t in raw.split("|") if t.strip()):
            ru_tag = self.vocab_en_ru.get(en_tag)
            if ru_tag is None:
                # тег есть в RAM++, но нет в словаре — используем en как fallback
                ru_tag = en_tag
            tags.append(Tag(name=ru_tag, name_en=en_tag, score=0.9, source="ram"))

        logger.debug(f"RAM++ выдал {len(tags)} тегов")
        return tags

    def _run_ru_clip(self, image: Image.Image) -> list[Tag]:
        """Zero-shot классификация через multilingual CLIP по всему словарю."""
        t0 = time.monotonic()

        image_emb: np.ndarray = self._image_model.encode(
            image, convert_to_numpy=True
        )
        sims: np.ndarray = _cosine_batch(image_emb, self._tag_embs)

        # Берём top_k с confidence выше порога
        top_k = settings.tags_top_k
        min_conf = settings.tag_min_confidence

        # argsort descending
        ranked = np.argsort(sims)[::-1]
        tags: list[Tag] = []
        for idx in ranked:
            score = float(sims[idx])
            if score < min_conf:
                break
            tags.append(Tag(
                name=self._tag_values[idx],
                name_en=self._tag_keys[idx],
                score=round(score, 4),
                source="ru_clip",
            ))
            if len(tags) >= top_k:
                break

        logger.debug(
            f"ru-CLIP: {len(tags)} тегов за {(time.monotonic() - t0) * 1000:.0f}мс"
        )
        return tags

    def _merge(self, ram_tags: list[Tag], clip_tags: list[Tag]) -> list[Tag]:
        """
        Объединяет теги из RAM++ и ru-CLIP.
        При совпадении русского тега берём max(score), источник — "merged".
        """
        by_name: dict[str, Tag] = {}

        for tag in ram_tags + clip_tags:
            key = tag.name.lower()
            if key not in by_name or tag.score > by_name[key].score:
                by_name[key] = tag

        # Помечаем теги, найденные обоими источниками
        ram_names = {t.name.lower() for t in ram_tags}
        clip_names = {t.name.lower() for t in clip_tags}
        merged: list[Tag] = []
        for key, tag in by_name.items():
            source = "merged" if key in ram_names and key in clip_names else tag.source
            merged.append(Tag(
                name=tag.name,
                name_en=tag.name_en,
                score=tag.score,
                source=source,
            ))

        merged.sort(key=lambda t: t.score, reverse=True)
        return merged[: settings.tags_top_k]

    def tag(self, image: Image.Image) -> TaggingResult:
        """
        Двухпотоковое тегирование:
          1. RAM++ → английские теги → перевод по словарю
          2. ru-CLIP → zero-shot по русскому словарю
          3. Слияние с дедупликацией, top-K
        """
        t0 = time.monotonic()

        ram_tags = self._run_ram(image) if self.ram_model is not None else []
        clip_tags = self._run_ru_clip(image)
        tags = self._merge(ram_tags, clip_tags)

        logger.debug(
            f"Tagger итого: {len(tags)} тегов | "
            f"ram={len(ram_tags)} clip={len(clip_tags)} | "
            f"{(time.monotonic() - t0) * 1000:.0f}мс"
        )
        return TaggingResult(tags=tags)


# ---------------------------------------------------------------------------
# Фабрика
# ---------------------------------------------------------------------------

def get_tagger(mock: bool | None = None) -> TaggerProtocol:
    if mock is None:
        mock = os.getenv("USE_MOCK_ML", "0") == "1"
    if mock:
        return MockTagger()
    return HybridTagger()
