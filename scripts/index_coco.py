"""
Скачивание аннотаций COCO val2017, перевод подписей EN→RU
и индексация в ChromaDB.

Использование:
    python scripts/index_coco.py              # 500 изображений (по умолчанию)
    python scripts/index_coco.py --count 200  # меньше, для отладки
    python scripts/index_coco.py --skip-download  # если annotations уже скачаны
"""
from __future__ import annotations

import argparse
import io
import json
import os
import sys
import zipfile
from pathlib import Path

import httpx
from PIL import Image
from tqdm import tqdm

# Корень проекта = родитель папки scripts/
PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

ANNOTATIONS_URL = (
    "http://images.cocodataset.org/annotations/annotations_trainval2017.zip"
)
COCO_IMAGE_URL = "http://images.cocodataset.org/val2017/{filename}"
CAPTIONS_JSON = PROJECT_ROOT / "data" / "coco" / "captions_val2017.json"
IMAGES_DIR = PROJECT_ROOT / "data" / "coco" / "images"

TRANSLATE_BATCH = 32  # предложений за раз


# ---------------------------------------------------------------------------
# Шаг 1: скачать аннотации
# ---------------------------------------------------------------------------

def download_annotations() -> None:
    if CAPTIONS_JSON.exists():
        print(f"Аннотации уже есть: {CAPTIONS_JSON}")
        return

    CAPTIONS_JSON.parent.mkdir(parents=True, exist_ok=True)
    print(f"Скачиваю аннотации COCO (~250 МБ)...")

    with httpx.Client(follow_redirects=True, timeout=300) as client:
        with client.stream("GET", ANNOTATIONS_URL) as resp:
            resp.raise_for_status()
            total = int(resp.headers.get("content-length", 0))
            buf = io.BytesIO()
            with tqdm(total=total, unit="B", unit_scale=True, desc="annotations zip") as pbar:
                for chunk in resp.iter_bytes(chunk_size=1 << 20):
                    buf.write(chunk)
                    pbar.update(len(chunk))

    print("Распаковываю...")
    buf.seek(0)
    with zipfile.ZipFile(buf) as zf:
        # внутри архива: annotations/captions_val2017.json
        target = "annotations/captions_val2017.json"
        with zf.open(target) as src, CAPTIONS_JSON.open("wb") as dst:
            dst.write(src.read())

    print(f"Готово: {CAPTIONS_JSON}")


# ---------------------------------------------------------------------------
# Шаг 2: загрузить переводчик Helsinki EN→RU
# ---------------------------------------------------------------------------

def load_translator():
    from transformers import MarianMTModel, MarianTokenizer

    model_name = "Helsinki-NLP/opus-mt-en-ru"
    print(f"Загружаю переводчик {model_name} (~300 МБ, CPU)...")
    tokenizer = MarianTokenizer.from_pretrained(model_name)
    model = MarianMTModel.from_pretrained(model_name)
    model.eval()
    return tokenizer, model


def translate_batch(texts: list[str], tokenizer, model) -> list[str]:
    import torch

    inputs = tokenizer(texts, return_tensors="pt", padding=True, truncation=True, max_length=128)
    with torch.no_grad():
        out = model.generate(**inputs, num_beams=4, max_new_tokens=128)
    return [tokenizer.decode(ids, skip_special_tokens=True) for ids in out]


# ---------------------------------------------------------------------------
# Шаг 3: скачать одно изображение по URL
# ---------------------------------------------------------------------------

def fetch_image(filename: str, client: httpx.Client) -> Image.Image | None:
    local = IMAGES_DIR / filename
    if local.exists():
        return Image.open(local).convert("RGB")

    url = COCO_IMAGE_URL.format(filename=filename)
    try:
        resp = client.get(url, timeout=30)
        resp.raise_for_status()
    except Exception as e:
        print(f"  Не удалось скачать {filename}: {e}")
        return None

    local.parent.mkdir(parents=True, exist_ok=True)
    local.write_bytes(resp.content)
    return Image.open(io.BytesIO(resp.content)).convert("RGB")


# ---------------------------------------------------------------------------
# Главная функция
# ---------------------------------------------------------------------------

def main(count: int, skip_download: bool) -> None:
    if not skip_download:
        download_annotations()

    # --- Читаем captions_val2017.json ---
    print("Читаю аннотации...")
    data = json.loads(CAPTIONS_JSON.read_text())

    # Одна подпись на изображение (берём первую по порядку)
    id_to_filename: dict[int, str] = {img["id"]: img["file_name"] for img in data["images"]}
    seen: set[int] = set()
    records: list[dict] = []
    for ann in data["annotations"]:
        img_id = ann["image_id"]
        if img_id in seen:
            continue
        seen.add(img_id)
        records.append({"image_id": img_id, "filename": id_to_filename[img_id], "caption_en": ann["caption"]})
        if len(records) >= count:
            break

    print(f"Отобрано {len(records)} изображений")

    # --- Перевод ---
    tokenizer, translator = load_translator()
    captions_en = [r["caption_en"] for r in records]
    captions_ru: list[str] = []

    print(f"Перевожу {len(captions_en)} подписей (батчами по {TRANSLATE_BATCH})...")
    for i in tqdm(range(0, len(captions_en), TRANSLATE_BATCH), desc="translate"):
        batch = captions_en[i : i + TRANSLATE_BATCH]
        captions_ru.extend(translate_batch(batch, tokenizer, translator))

    # Переводчик больше не нужен — освобождаем память
    del translator, tokenizer

    # --- Индексация ---
    os.environ.setdefault("USE_MOCK_ML", "0")  # нужен реальный ChromaRag
    from app.ml.rag import ChromaRag

    print("Инициализирую ChromaRag...")
    rag = ChromaRag()
    already = rag.collection.count()
    print(f"В индексе уже {already} записей")

    print("Индексирую...")
    ok = 0
    with httpx.Client(follow_redirects=True) as client:
        for rec, cap_ru in tqdm(zip(records, captions_ru), total=len(records), desc="index"):
            image = fetch_image(rec["filename"], client)
            if image is None:
                continue
            rag.index_example(
                image_path=str(IMAGES_DIR / rec["filename"]),
                caption=cap_ru,
                tags=[],
                image=image,
            )
            ok += 1

    print(f"\nГотово: проиндексировано {ok}/{len(records)} изображений")
    print(f"Итого в индексе: {rag.collection.count()} записей")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Индексация COCO val2017 в ChromaDB")
    parser.add_argument("--count", type=int, default=500, help="Сколько изображений индексировать")
    parser.add_argument("--skip-download", action="store_true", help="Не скачивать аннотации повторно")
    args = parser.parse_args()
    main(args.count, args.skip_download)
