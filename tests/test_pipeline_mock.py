"""
Smoke-тест пайплайна в mock-режиме.
Запуск:
    USE_MOCK_ML=1 pytest tests/test_pipeline_mock.py -v
"""
import os

os.environ["USE_MOCK_ML"] = "1"

from PIL import Image
import pytest

from app.ml.pipeline import AnnotationPipeline


@pytest.fixture
def sample_image(tmp_path):
    """Создаём фейковое изображение для теста."""
    path = tmp_path / "sample.jpg"
    img = Image.new("RGB", (640, 480), color=(120, 200, 100))
    img.save(path)
    return path


def test_pipeline_runs_end_to_end(sample_image):
    """В mock-режиме пайплайн должен пройти все стадии без ошибок."""
    pipeline = AnnotationPipeline(mock=True)
    result = pipeline.run(sample_image)

    assert result.caption_ru
    assert result.tags
    assert 0.0 <= result.consistency_score <= 1.0
    assert result.inference_time_ms >= 0
    assert result.pipeline_version


def test_pipeline_caption_in_russian(sample_image):
    """Caption должен быть на русском."""
    pipeline = AnnotationPipeline(mock=True)
    result = pipeline.run(sample_image)
    # Простая эвристика: содержит кириллицу
    assert any("\u0400" <= c <= "\u04FF" for c in result.caption_ru)


def test_pipeline_with_rag_disabled(sample_image):
    pipeline = AnnotationPipeline(mock=True)
    result = pipeline.run(sample_image, use_rag=False)
    # MockRag всё равно вернёт пустой список, raptioner отметит rag_used=False
    assert result is not None
