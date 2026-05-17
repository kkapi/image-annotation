"""
Подготовка к экспериментам главы 4 ВКР.

Шаги:
  1. Скачать instances_val2017.json из annotations_trainval2017.zip
  2. Отобрать 200 тестовых изображений (seed=42), скачать в data/coco/val2017/
  3. Перевести captions EN→RU, сохранить data/test_set.json
  4. Пересобрать RAG-индекс: исключить тестовые изображения,
     при необходимости добавить не-тестовых до целевого числа

Запуск:
    python scripts/prepare_experiments.py
    python scripts/prepare_experiments.py --rag-size 800   # больше RAG-примеров
    python scripts/prepare_experiments.py --skip-download  # если instances уже скачан
"""
from __future__ import annotations

import argparse
import io
import json
import os
import random
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

import httpx
from PIL import Image
from tqdm import tqdm

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

ANNOTATIONS_URL = "http://images.cocodataset.org/annotations/annotations_trainval2017.zip"
COCO_IMAGE_URL  = "http://images.cocodataset.org/val2017/{filename}"

ANNOTATIONS_DIR = PROJECT_ROOT / "data" / "coco" / "annotations"
VAL2017_DIR     = PROJECT_ROOT / "data" / "coco" / "val2017"
RAG_IMAGES_DIR  = PROJECT_ROOT / "data" / "coco" / "images"
TEST_SET_PATH   = PROJECT_ROOT / "data" / "test_set.json"

CAPTIONS_JSON   = ANNOTATIONS_DIR / "captions_val2017.json"
INSTANCES_JSON  = ANNOTATIONS_DIR / "instances_val2017.json"

N_TEST   = 200
SEED     = 42
BATCH    = 32

COCO_CATEGORY_RU: dict[str, str] = {
    "person": "человек", "bicycle": "велосипед", "car": "автомобиль",
    "motorcycle": "мотоцикл", "airplane": "самолёт", "bus": "автобус",
    "train": "поезд", "truck": "грузовик", "boat": "лодка",
    "traffic light": "светофор", "fire hydrant": "пожарный гидрант",
    "stop sign": "знак стоп", "parking meter": "паркомат", "bench": "скамейка",
    "bird": "птица", "cat": "кошка", "dog": "собака", "horse": "лошадь",
    "sheep": "овца", "cow": "корова", "elephant": "слон", "bear": "медведь",
    "zebra": "зебра", "giraffe": "жираф", "backpack": "рюкзак",
    "umbrella": "зонт", "handbag": "сумка", "tie": "галстук",
    "suitcase": "чемодан", "frisbee": "фрисби", "skis": "лыжи",
    "snowboard": "сноуборд", "sports ball": "мяч", "kite": "воздушный змей",
    "baseball bat": "бейсбольная бита", "baseball glove": "бейсбольная перчатка",
    "skateboard": "скейтборд", "surfboard": "доска для сёрфинга",
    "tennis racket": "теннисная ракетка", "bottle": "бутылка",
    "wine glass": "бокал", "cup": "кружка", "fork": "вилка", "knife": "нож",
    "spoon": "ложка", "bowl": "миска", "banana": "банан", "apple": "яблоко",
    "sandwich": "бутерброд", "orange": "апельсин", "broccoli": "брокколи",
    "carrot": "морковь", "hot dog": "хот-дог", "pizza": "пицца",
    "donut": "пончик", "cake": "торт", "chair": "стул", "couch": "диван",
    "potted plant": "комнатное растение", "bed": "кровать",
    "dining table": "обеденный стол", "toilet": "унитаз", "tv": "телевизор",
    "laptop": "ноутбук", "mouse": "мышь", "remote": "пульт",
    "keyboard": "клавиатура", "cell phone": "телефон", "microwave": "микроволновка",
    "oven": "духовка", "toaster": "тостер", "sink": "раковина",
    "refrigerator": "холодильник", "book": "книга", "clock": "часы",
    "vase": "ваза", "scissors": "ножницы", "teddy bear": "плюшевый медведь",
    "hair drier": "фен", "toothbrush": "зубная щётка",
}


# ---------------------------------------------------------------------------
# Шаг 1: аннотации
# ---------------------------------------------------------------------------

def download_annotations(skip: bool) -> None:
    ANNOTATIONS_DIR.mkdir(parents=True, exist_ok=True)

    # Переместить captions_val2017.json если он лежит в старом месте
    old_captions = PROJECT_ROOT / "data" / "coco" / "captions_val2017.json"
    if old_captions.exists() and not CAPTIONS_JSON.exists():
        old_captions.rename(CAPTIONS_JSON)
        print(f"Перемещён: {old_captions.name} → annotations/")

    if CAPTIONS_JSON.exists() and INSTANCES_JSON.exists():
        print("Аннотации уже на месте, пропускаем скачивание.")
        return

    if skip:
        missing = [p for p in (CAPTIONS_JSON, INSTANCES_JSON) if not p.exists()]
        if missing:
            print(f"ОШИБКА: файлы не найдены: {missing}")
            sys.exit(1)
        return

    print(f"Скачиваю аннотации COCO (~241 МБ)...")
    with httpx.Client(follow_redirects=True, timeout=600) as client:
        with client.stream("GET", ANNOTATIONS_URL) as resp:
            resp.raise_for_status()
            total = int(resp.headers.get("content-length", 0))
            buf = io.BytesIO()
            with tqdm(total=total, unit="B", unit_scale=True, desc="annotations.zip") as pbar:
                for chunk in resp.iter_bytes(1 << 20):
                    buf.write(chunk)
                    pbar.update(len(chunk))

    print("Распаковываю...")
    buf.seek(0)
    with zipfile.ZipFile(buf) as zf:
        for name in ("annotations/captions_val2017.json", "annotations/instances_val2017.json"):
            dest = ANNOTATIONS_DIR / Path(name).name
            if not dest.exists():
                with zf.open(name) as src, dest.open("wb") as dst:
                    dst.write(src.read())
                print(f"  Извлечён: {dest.name}")
            else:
                print(f"  Уже есть: {dest.name}")
    print("Аннотации готовы.")


# ---------------------------------------------------------------------------
# Шаг 2: выборка тестовых ID и скачивание изображений
# ---------------------------------------------------------------------------

def sample_and_download_test_images(captions_data: dict, instances_data: dict) -> list[int]:
    captions_by_image: dict[int, list[str]] = defaultdict(list)
    for ann in captions_data["annotations"]:
        captions_by_image[ann["image_id"]].append(ann["caption"])

    categories_by_image: dict[int, set[int]] = defaultdict(set)
    for ann in instances_data["annotations"]:
        categories_by_image[ann["image_id"]].add(ann["category_id"])

    valid_ids = [
        img["id"] for img in captions_data["images"]
        if img["id"] in captions_by_image and img["id"] in categories_by_image
    ]

    random.seed(SEED)
    selected = sorted(random.sample(valid_ids, N_TEST))
    print(f"Выбрано {len(selected)} тестовых изображений (seed={SEED})")

    id_to_filename = {img["id"]: img["file_name"] for img in captions_data["images"]}
    VAL2017_DIR.mkdir(parents=True, exist_ok=True)

    need_download = [
        iid for iid in selected
        if not (VAL2017_DIR / id_to_filename[iid]).exists()
    ]
    print(f"Нужно скачать: {len(need_download)} / {len(selected)}")

    with httpx.Client(follow_redirects=True, timeout=60) as client:
        for iid in tqdm(need_download, desc="test images"):
            fname = id_to_filename[iid]
            dest = VAL2017_DIR / fname
            try:
                resp = client.get(COCO_IMAGE_URL.format(filename=fname), timeout=30)
                resp.raise_for_status()
                dest.write_bytes(resp.content)
            except Exception as e:
                print(f"  Не удалось скачать {fname}: {e}")

    missing = [iid for iid in selected if not (VAL2017_DIR / id_to_filename[iid]).exists()]
    if missing:
        print(f"ПРЕДУПРЕЖДЕНИЕ: {len(missing)} изображений не скачаны — они пропустятся в экспериментах")

    return selected


# ---------------------------------------------------------------------------
# Шаг 3: перевод и сохранение test_set.json
# ---------------------------------------------------------------------------

def build_test_set(
    selected_ids: list[int],
    captions_data: dict,
    instances_data: dict,
) -> None:
    if TEST_SET_PATH.exists():
        existing = json.loads(TEST_SET_PATH.read_text())
        existing_ids = {e["image_id"] for e in existing}
        if existing_ids == set(selected_ids):
            print(f"test_set.json уже актуален ({len(existing)} записей), пропускаем.")
            return

    import torch
    from transformers import MarianMTModel, MarianTokenizer

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Загружаю Helsinki-NLP/opus-mt-en-ru (device={device})...")
    tokenizer = MarianTokenizer.from_pretrained("Helsinki-NLP/opus-mt-en-ru")
    model = MarianMTModel.from_pretrained("Helsinki-NLP/opus-mt-en-ru").to(device)
    model.eval()

    captions_by_image: dict[int, list[str]] = defaultdict(list)
    for ann in captions_data["annotations"]:
        captions_by_image[ann["image_id"]].append(ann["caption"])

    categories_by_image: dict[int, set[int]] = defaultdict(set)
    for ann in instances_data["annotations"]:
        categories_by_image[ann["image_id"]].add(ann["category_id"])

    cat_id_to_name = {c["id"]: c["name"] for c in instances_data["categories"]}

    id_to_filename = {img["id"]: img["file_name"] for img in captions_data["images"]}

    # Плоский список всех caption для батчевого перевода
    all_en: list[str] = []
    index: list[tuple[int, int]] = []
    for iid in selected_ids:
        for idx, cap in enumerate(captions_by_image[iid][:5]):
            all_en.append(cap)
            index.append((iid, idx))

    print(f"Перевожу {len(all_en)} подписей...")
    all_ru: list[str] = []
    for i in tqdm(range(0, len(all_en), BATCH), desc="translate"):
        batch = all_en[i : i + BATCH]
        inputs = tokenizer(batch, return_tensors="pt", padding=True, truncation=True, max_length=128)
        inputs = {k: v.to(device) for k, v in inputs.items()}
        with torch.no_grad():
            out = model.generate(**inputs, num_beams=4, max_new_tokens=128)
        all_ru.extend(tokenizer.batch_decode(out, skip_special_tokens=True))

    del model, tokenizer

    captions_ru_by_image: dict[int, list[str]] = defaultdict(list)
    for (iid, _), ru in zip(index, all_ru):
        captions_ru_by_image[iid].append(ru)

    vocab_path = PROJECT_ROOT / "app" / "ml" / "data" / "tag_vocab_en_ru.json"
    tag_vocab: dict[str, str] = {}
    if vocab_path.exists():
        tag_vocab = json.loads(vocab_path.read_text())

    def cat_to_ru(name_en: str) -> str:
        return COCO_CATEGORY_RU.get(name_en) or tag_vocab.get(name_en) or name_en

    test_set = []
    for iid in selected_ids:
        fname = id_to_filename[iid]
        cat_ids = sorted(categories_by_image[iid])
        cats_en = [cat_id_to_name[cid] for cid in cat_ids if cid in cat_id_to_name]
        cats_ru = [cat_to_ru(c) for c in cats_en]
        test_set.append({
            "image_id":      iid,
            "file_name":     fname,
            "image_path":    str(VAL2017_DIR / fname),
            "captions_en":   captions_by_image[iid][:5],
            "captions_ru":   captions_ru_by_image[iid],
            "category_ids":  cat_ids,
            "categories_en": cats_en,
            "categories_ru": cats_ru,
        })

    TEST_SET_PATH.parent.mkdir(parents=True, exist_ok=True)
    TEST_SET_PATH.write_text(json.dumps(test_set, ensure_ascii=False, indent=2))
    print(f"Сохранено: {TEST_SET_PATH} ({len(test_set)} записей)")


# ---------------------------------------------------------------------------
# Шаг 4: пересборка RAG-индекса
# ---------------------------------------------------------------------------

def rebuild_rag(test_ids: set[int], target_size: int, captions_data: dict) -> None:
    os.environ.setdefault("USE_MOCK_ML", "0")
    from app.ml.rag import ChromaRag

    rag = ChromaRag()
    total_before = rag.collection.count()
    print(f"\nRAG до очистки: {total_before} записей")

    # Получаем все записи и удаляем тестовые
    if total_before > 0:
        all_items = rag.collection.get(include=["metadatas"])
        ids_to_delete = []
        for doc_id, meta in zip(all_items["ids"], all_items["metadatas"]):
            path = Path(meta.get("image_path", ""))
            # Извлекаем image_id из имени файла (12-значное число без расширения)
            try:
                image_id = int(path.stem)
            except ValueError:
                continue
            if image_id in test_ids:
                ids_to_delete.append(doc_id)

        if ids_to_delete:
            rag.collection.delete(ids=ids_to_delete)
            print(f"Удалено {len(ids_to_delete)} тестовых записей из RAG")
        else:
            print("Пересечений с тестовым набором не найдено")

    current = rag.collection.count()
    print(f"В RAG после очистки: {current} записей, цель: {target_size}")

    if current >= target_size:
        print("Целевой размер уже достигнут, дополнительная индексация не нужна.")
        return

    # Нужно доиндексировать
    id_to_filename = {img["id"]: img["file_name"] for img in captions_data["images"]}
    captions_by_image: dict[int, list[str]] = defaultdict(list)
    for ann in captions_data["annotations"]:
        captions_by_image[ann["image_id"]].append(ann["caption"])

    # Уже проиндексированные image_id
    existing = rag.collection.get(include=["metadatas"])
    indexed_ids: set[int] = set()
    for meta in existing["metadatas"]:
        try:
            indexed_ids.add(int(Path(meta["image_path"]).stem))
        except (ValueError, KeyError):
            pass

    # Кандидаты: не в тестовом наборе, не в индексе, есть в RAG_IMAGES_DIR
    candidates = [
        iid for iid in captions_by_image
        if iid not in test_ids and iid not in indexed_ids
    ]

    # Сначала те, что уже скачаны
    already_on_disk = [
        iid for iid in candidates
        if (RAG_IMAGES_DIR / id_to_filename[iid]).exists()
    ]
    need_download = [iid for iid in candidates if iid not in set(already_on_disk)]

    to_index = already_on_disk[: target_size - current]
    still_need = target_size - current - len(to_index)

    print(f"Можно доиндексировать с диска: {len(already_on_disk)}, используем {len(to_index)}")

    import torch
    from transformers import MarianMTModel, MarianTokenizer

    if still_need > 0:
        print(f"Нужно ещё {still_need} изображений — скачиваем...")
        to_download = need_download[:still_need]
        RAG_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
        with httpx.Client(follow_redirects=True, timeout=60) as client:
            for iid in tqdm(to_download, desc="download for RAG"):
                fname = id_to_filename[iid]
                dest = RAG_IMAGES_DIR / fname
                if dest.exists():
                    to_index.append(iid)
                    continue
                try:
                    resp = client.get(COCO_IMAGE_URL.format(filename=fname), timeout=30)
                    resp.raise_for_status()
                    dest.write_bytes(resp.content)
                    to_index.append(iid)
                except Exception as e:
                    print(f"  Не удалось скачать {fname}: {e}")

    if not to_index:
        print("Нечего индексировать.")
        return

    # Переводим подписи для новых записей
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Перевожу {len(to_index)} подписей для RAG (device={device})...")
    tokenizer = MarianTokenizer.from_pretrained("Helsinki-NLP/opus-mt-en-ru")
    model = MarianMTModel.from_pretrained("Helsinki-NLP/opus-mt-en-ru").to(device)
    model.eval()

    captions_en = [captions_by_image[iid][0] for iid in to_index]
    captions_ru: list[str] = []
    for i in tqdm(range(0, len(captions_en), BATCH), desc="translate RAG"):
        batch = captions_en[i : i + BATCH]
        inputs = tokenizer(batch, return_tensors="pt", padding=True, truncation=True, max_length=128)
        inputs = {k: v.to(device) for k, v in inputs.items()}
        with torch.no_grad():
            out = model.generate(**inputs, num_beams=4, max_new_tokens=128)
        captions_ru.extend(tokenizer.batch_decode(out, skip_special_tokens=True))

    del model, tokenizer

    # Индексируем
    print("Индексирую в ChromaDB...")
    ok = 0
    for iid, cap_ru in tqdm(zip(to_index, captions_ru), total=len(to_index), desc="index"):
        fname = id_to_filename[iid]
        # Изображение может быть в RAG_IMAGES_DIR или уже в VAL2017_DIR
        for img_dir in (RAG_IMAGES_DIR, VAL2017_DIR):
            img_path = img_dir / fname
            if img_path.exists():
                break
        else:
            continue
        try:
            img = Image.open(img_path).convert("RGB")
            rag.index_example(image_path=str(img_path), caption=cap_ru, tags=[], image=img)
            ok += 1
        except Exception as e:
            print(f"  Ошибка индексации {fname}: {e}")

    print(f"Проиндексировано: {ok} / {len(to_index)}")
    print(f"Итого в RAG: {rag.collection.count()} записей")


# ---------------------------------------------------------------------------
# main
# ---------------------------------------------------------------------------

def main(skip_download: bool, rag_size: int) -> None:
    # 1. Аннотации
    download_annotations(skip=skip_download)

    print("\nЧитаю аннотации...")
    captions_data  = json.loads(CAPTIONS_JSON.read_text())
    instances_data = json.loads(INSTANCES_JSON.read_text())
    print(f"  Изображений val2017: {len(captions_data['images'])}")
    print(f"  Категорий COCO: {len(instances_data['categories'])}")

    # 2. Тестовые изображения
    print("\n--- Шаг 2: тестовые изображения ---")
    selected_ids = sample_and_download_test_images(captions_data, instances_data)
    test_ids = set(selected_ids)

    # 3. test_set.json
    print("\n--- Шаг 3: test_set.json ---")
    build_test_set(selected_ids, captions_data, instances_data)

    # 4. RAG
    print("\n--- Шаг 4: пересборка RAG ---")
    rebuild_rag(test_ids, rag_size, captions_data)

    print("\n✓ Готово. Запускай experiments/00_prepare_dataset.ipynb для проверки,")
    print("  затем — эксперименты 01..06.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--skip-download", action="store_true",
                        help="Не скачивать аннотации повторно")
    parser.add_argument("--rag-size", type=int, default=700,
                        help="Целевое число записей в RAG-индексе (default: 700)")
    args = parser.parse_args()
    main(args.skip_download, args.rag_size)
