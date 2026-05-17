"""
Модуль генерации текстовых описаний на основе Qwen2.5-VL-3B-Instruct.

Поддерживаются два режима:
  * production — реальная модель, требует GPU и ~3 GB VRAM (AWQ-квантизация)
  * mock — детерминированная заглушка, нужна для разработки API без GPU

Чтобы переключиться, задайте переменную окружения USE_MOCK_ML=1
или передайте mock=True при инициализации.
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Protocol

from PIL import Image

from app.core.config import settings
from app.core.logging import logger
from app.ml.types import CaptionResult


class CaptionerProtocol(Protocol):
    def generate(
        self,
        image: Image.Image,
        rag_examples: list[dict] | None = None,
    ) -> CaptionResult:
        ...


# ---------------------------------------------------------------------------
# Mock-реализация: для разработки API и тестов без GPU
# ---------------------------------------------------------------------------

class MockCaptioner:
    """Детерминированная заглушка. Возвращает фейковое описание."""

    def __init__(self) -> None:
        logger.warning("Captioner работает в MOCK-режиме — ответы фейковые")

    def generate(
        self,
        image: Image.Image,
        rag_examples: list[dict] | None = None,
    ) -> CaptionResult:
        w, h = image.size
        rag_used = bool(rag_examples)
        suffix = " (с использованием RAG-контекста)" if rag_used else ""
        return CaptionResult(
            text_ru=(
                f"На изображении размером {w}×{h} пикселей "
                f"представлена сцена с различными объектами{suffix}."
            ),
            text_en=None,
            rag_used=rag_used,
            rag_neighbour_ids=[ex.get("id", "") for ex in (rag_examples or [])],
        )


# ---------------------------------------------------------------------------
# Реальная реализация на Qwen2.5-VL
# ---------------------------------------------------------------------------

class QwenCaptioner:
    """
    Captioner на основе Qwen/Qwen2.5-VL-3B-Instruct.

    Замечания по железу:
      * без квантизации — ~7 GB VRAM
      * AWQ-квант — ~3 GB VRAM
      * fp16 — ~6 GB VRAM
    """

    def __init__(self, model_id: str | None = None) -> None:
        # Импорты внутри __init__, чтобы транзитивно не тянуть torch при mock
        import torch
        from transformers import (
            Qwen2_5_VLForConditionalGeneration,
            AutoProcessor,
        )

        self.model_id = model_id or settings.captioner_model
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info(f"Загружаем captioner {self.model_id} на {self.device}")

        # Для 8 GB VRAM — используем bfloat16 + 4bit при необходимости
        load_kwargs: dict = {
            "torch_dtype": torch.bfloat16,
            "device_map": "auto",
        }
        if settings.use_quantization and self.device == "cuda":
            from transformers import BitsAndBytesConfig
            load_kwargs["quantization_config"] = BitsAndBytesConfig(
                load_in_4bit=True,
                bnb_4bit_compute_dtype=torch.bfloat16,
                bnb_4bit_quant_type="nf4",
                bnb_4bit_use_double_quant=True,
            )

        self.model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
            self.model_id, **load_kwargs
        )
        # max_pixels ограничивает количество патчей визуального энкодера:
        # 768 * 28 * 28 ≈ 600K пикселей — безопасно при 8 GB VRAM
        self.processor = AutoProcessor.from_pretrained(
            self.model_id,
            min_pixels=256 * 28 * 28,
            max_pixels=768 * 28 * 28,
        )
        self.model.eval()
        logger.info("Captioner загружен")

    def _build_messages(
        self,
        image: Image.Image,
        rag_examples: list[dict] | None,
    ) -> list[dict]:
        """Собирает чат-историю для Qwen с few-shot RAG-контекстом.

        RAG-контекст передаётся как текст в system-промпте, а не как отдельные
        изображения — это экономит VRAM и не меняет суть метода: поиск соседей
        всё равно идёт по CLIP-эмбеддингам изображений.
        """
        system_text = (
            "Вы — система автоматической аннотации изображений. "
            "Отвечайте только на русском языке, кратко и точно."
        )

        if rag_examples:
            examples_text = "\n".join(
                f"{i + 1}. {ex['caption']}"
                for i, ex in enumerate(rag_examples[:3])
            )
            system_text += (
                "\n\nПримеры описаний похожих изображений из базы знаний:\n"
                + examples_text
                + "\n\nИспользуйте эти примеры как ориентир стиля и уровня детализации."
            )

        messages = [
            {
                "role": "system",
                "content": [{"type": "text", "text": system_text}],
            },
            {
                "role": "user",
                "content": [
                    {"type": "image", "image": image},
                    {"type": "text", "text": settings.caption_prompt_ru},
                ],
            },
        ]
        return messages

    def generate(
        self,
        image: Image.Image,
        rag_examples: list[dict] | None = None,
    ) -> CaptionResult:
        import torch
        from qwen_vl_utils import process_vision_info

        messages = self._build_messages(image, rag_examples)

        text = self.processor.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True
        )
        image_inputs, video_inputs = process_vision_info(messages)
        inputs = self.processor(
            text=[text],
            images=image_inputs,
            videos=video_inputs,
            padding=True,
            return_tensors="pt",
        ).to(self.model.device)

        with torch.inference_mode():
            generated = self.model.generate(
                **inputs,
                max_new_tokens=settings.caption_max_new_tokens,
                do_sample=False,
                temperature=None,
            )

        # Обрезаем входной промпт из вывода
        trimmed = [
            out[len(in_):]
            for in_, out in zip(inputs.input_ids, generated)
        ]
        caption = self.processor.batch_decode(
            trimmed, skip_special_tokens=True
        )[0].strip()

        return CaptionResult(
            text_ru=caption,
            text_en=None,
            rag_used=bool(rag_examples),
            rag_neighbour_ids=[ex.get("id", "") for ex in (rag_examples or [])],
        )


# ---------------------------------------------------------------------------
# Фабрика
# ---------------------------------------------------------------------------

def get_captioner(mock: bool | None = None) -> CaptionerProtocol:
    """
    Возвращает captioner. Mock если mock=True, USE_MOCK_ML=1 или USE_MOCK_CAPTIONER=1.
    """
    if mock is None:
        mock = (
            os.getenv("USE_MOCK_ML", "0") == "1"
            or os.getenv("USE_MOCK_CAPTIONER", "0") == "1"
        )
    if mock:
        return MockCaptioner()
    return QwenCaptioner()
