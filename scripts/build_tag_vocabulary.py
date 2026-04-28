"""
Скрипт генерации словаря тегов EN→RU для HybridTagger.

Запускается ОДИН РАЗ при настройке проекта. Результат — JSON-файл
app/ml/data/tag_vocab_en_ru.json — сохраняется в репозитории и
используется тагером при инференсе (без переводчика во время работы).

Перевод выполняется офлайн через Helsinki-NLP/opus-mt-en-ru.

Использование:
    python scripts/build_tag_vocabulary.py
    python scripts/build_tag_vocabulary.py --ram-tags path/to/ram_tag_list.txt
    python scripts/build_tag_vocabulary.py --no-translate  # только список без перевода
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

# Запускается из корня проекта, sys.path не нужен
OUTPUT_PATH = Path(__file__).parent.parent / "app" / "ml" / "data" / "tag_vocab_en_ru.json"

# ---------------------------------------------------------------------------
# Встроенный список тегов (~600 штук)
# Источник: COCO 80 + OpenImages common + типичный вывод RAM++
# ---------------------------------------------------------------------------

BUILTIN_TAGS: list[str] = [
    # --- COCO 80 object categories ---
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train",
    "truck", "boat", "traffic light", "fire hydrant", "stop sign",
    "parking meter", "bench", "bird", "cat", "dog", "horse", "sheep",
    "cow", "elephant", "bear", "zebra", "giraffe", "backpack", "umbrella",
    "handbag", "tie", "suitcase", "frisbee", "skis", "snowboard",
    "sports ball", "kite", "baseball bat", "baseball glove", "skateboard",
    "surfboard", "tennis racket", "bottle", "wine glass", "cup", "fork",
    "knife", "spoon", "bowl", "banana", "apple", "sandwich", "orange",
    "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair",
    "couch", "potted plant", "bed", "dining table", "toilet", "tv",
    "laptop", "mouse", "remote", "keyboard", "cell phone", "microwave",
    "oven", "toaster", "sink", "refrigerator", "book", "clock", "vase",
    "scissors", "teddy bear", "hair drier", "toothbrush",

    # --- Животные (дополнительно) ---
    "fish", "rabbit", "duck", "chicken", "turkey", "deer", "fox",
    "wolf", "lion", "tiger", "leopard", "monkey", "gorilla", "panda",
    "koala", "frog", "snake", "turtle", "lizard", "butterfly", "bee",
    "ant", "spider", "fly", "mosquito", "worm", "crab", "lobster",
    "shrimp", "octopus", "whale", "dolphin", "shark", "seal", "penguin",
    "parrot", "eagle", "owl", "pigeon", "crow",

    # --- Транспорт и дороги ---
    "helicopter", "rocket", "ship", "submarine", "bicycle lane",
    "road", "highway", "bridge", "tunnel", "crosswalk", "sidewalk",
    "street", "intersection", "traffic jam", "parking lot", "garage",
    "railway", "station", "airport", "harbor", "taxi", "ambulance",
    "fire truck", "police car", "van", "scooter", "tram", "cable car",

    # --- Здания и архитектура ---
    "building", "house", "apartment", "skyscraper", "tower", "castle", "church",
    "mosque", "temple", "cathedral", "museum", "library", "school",
    "hospital", "hotel", "restaurant", "shop", "market", "mall",
    "factory", "warehouse", "barn", "lighthouse", "stadium", "theater",
    "cinema", "office", "university", "palace", "monument", "fountain",
    "gate", "fence", "wall", "roof", "window", "door", "staircase",
    "balcony", "chimney", "arch",

    # --- Природа и ландшафт ---
    "sky", "cloud", "sun", "moon", "star", "rainbow", "lightning",
    "snow", "ice", "rain", "fog", "mist", "wind", "storm", "tornado",
    "mountain", "hill", "valley", "cliff", "canyon", "cave", "volcano",
    "desert", "beach", "ocean", "sea", "lake", "river", "waterfall",
    "pond", "swamp", "island", "forest", "jungle", "field", "meadow",
    "garden", "park", "flower", "tree", "grass", "bush", "leaf",
    "branch", "root", "soil", "rock", "stone", "sand", "mud",

    # --- Еда и напитки (дополнительно) ---
    "bread", "rice", "pasta", "noodles", "soup", "salad", "sushi",
    "burger", "taco", "burrito", "steak", "chicken", "fish fillet",
    "egg", "cheese", "butter", "milk", "cream", "yogurt", "ice cream",
    "chocolate", "candy", "cookie", "muffin", "pie", "fruit",
    "vegetable", "mushroom", "garlic", "onion", "tomato", "potato",
    "pepper", "cucumber", "lettuce", "corn", "strawberry", "grape",
    "watermelon", "pineapple", "coconut", "lemon", "lime", "mango",
    "peach", "pear", "cherry", "beer", "wine", "cocktail", "juice",
    "coffee", "tea", "water bottle",

    # --- Интерьер и мебель ---
    "table", "desk", "shelf", "cabinet", "wardrobe", "sofa", "armchair",
    "bed", "pillow", "blanket", "curtain", "carpet", "floor", "ceiling",
    "lamp", "chandelier", "mirror", "painting", "poster", "photo frame",
    "fireplace", "radiator", "fan", "air conditioner", "television",
    "speaker", "headphones", "camera", "tripod", "clock", "calendar",

    # --- Одежда и аксессуары ---
    "shirt", "t-shirt", "jacket", "coat", "dress", "skirt", "pants",
    "jeans", "shorts", "suit", "tie", "scarf", "hat", "cap", "helmet",
    "gloves", "socks", "shoes", "boots", "sneakers", "sandals",
    "glasses", "sunglasses", "watch", "ring", "necklace", "bracelet",
    "bag", "purse", "wallet",

    # --- Спорт и активности ---
    "football", "basketball", "volleyball", "tennis", "golf", "swimming",
    "running", "cycling", "skiing", "snowboarding", "surfing", "hiking",
    "climbing", "boxing", "martial arts", "yoga", "gym", "workout",
    "dancing", "music", "concert", "festival", "party",
    "playground", "race", "tournament",

    # --- Технологии ---
    "computer", "tablet", "phone", "smartwatch", "robot", "drone",
    "printer", "scanner", "projector", "microphone", "calculator",
    "battery", "charger", "cable", "screen", "keyboard", "touchscreen",

    # --- Медицина ---
    "doctor", "nurse", "patient", "surgery", "stethoscope", "syringe",
    "medicine", "pill", "bandage", "wheelchair", "crutches", "glasses",

    # --- Инструменты и предметы ---
    "hammer", "screwdriver", "wrench", "saw", "drill", "nail", "screw",
    "rope", "chain", "lock", "key", "pipe", "bucket", "ladder",
    "brush", "paint", "pen", "pencil", "notebook", "envelope",
    "newspaper", "magazine", "sign", "flag", "trophy", "medal",
    "candle", "torch", "flashlight", "battery", "box", "bag",
    "bottle", "jar", "can", "container", "package",

    # --- Сцена / контекст ---
    "indoor", "outdoor", "nature", "urban", "rural", "city", "town",
    "village", "suburb", "countryside", "landscape", "aerial view",
    "close-up", "portrait", "group", "crowd", "empty", "crowded",
    "day", "night", "morning", "sunset", "sunrise",
    "colorful", "monochrome", "dark", "bright", "foggy", "sunny",
    "rainy", "snowy",

    # --- Действия и состояния ---
    "standing", "sitting", "walking", "running", "jumping", "lying",
    "eating", "drinking", "talking", "laughing", "smiling", "crying",
    "reading", "writing", "working", "playing", "sleeping", "cooking",
    "driving", "flying", "swimming", "climbing", "falling", "holding",
    "carrying", "pointing", "watching", "looking",

    # --- Абстрактные / описательные ---
    "old", "new", "large", "small", "tall", "short", "wide", "narrow",
    "round", "square", "flat", "curved", "straight", "thick", "thin",
    "heavy", "light", "wet", "dry", "clean", "dirty", "broken",
    "new", "vintage", "modern", "traditional", "luxury", "simple",
    "wooden", "metal", "plastic", "glass", "stone", "paper", "fabric",
    "leather", "rubber",
]

# ---------------------------------------------------------------------------
# Ручные переопределения — для известных плохих переводов Хельсинки
# ---------------------------------------------------------------------------

MANUAL_OVERRIDES: dict[str, str] = {
    "person": "человек",
    "people": "люди",
    "man": "мужчина",
    "woman": "женщина",
    "child": "ребёнок",
    "boy": "мальчик",
    "girl": "девочка",
    "baby": "младенец",
    "cat": "кошка",
    "dog": "собака",
    "bird": "птица",
    "fish": "рыба",
    "horse": "лошадь",
    "cow": "корова",
    "sheep": "овца",
    "pig": "свинья",
    "car": "автомобиль",
    "truck": "грузовик",
    "bus": "автобус",
    "train": "поезд",
    "boat": "лодка",
    "airplane": "самолёт",
    "bicycle": "велосипед",
    "motorcycle": "мотоцикл",
    "sky": "небо",
    "water": "вода",
    "tree": "дерево",
    "flower": "цветок",
    "grass": "трава",
    "forest": "лес",
    "mountain": "гора",
    "snow": "снег",
    "sun": "солнце",
    "moon": "луна",
    "cloud": "облако",
    "road": "дорога",
    "building": "здание",
    "house": "дом",
    "food": "еда",
    "bread": "хлеб",
    "fruit": "фрукт",
    "vegetable": "овощ",
    "chair": "стул",
    "table": "стол",
    "bed": "кровать",
    "book": "книга",
    "phone": "телефон",
    "computer": "компьютер",
    "indoor": "помещение",
    "outdoor": "улица",
    "night": "ночь",
    "day": "день",
    "colorful": "красочный",
    "dark": "тёмный",
    "bright": "яркий",
    "old": "старый",
    "new": "новый",
    "large": "большой",
    "small": "маленький",
    "wooden": "деревянный",
    "metal": "металлический",
    "race": "гонка",
    "light": "свет",
    "flat": "плоский",
    "fan": "болельщик",
    "boxing": "бокс",
    "glass": "стекло",
    "stone": "камень",
    "hot dog": "хот-дог",
    "cell phone": "мобильный телефон",
    "traffic light": "светофор",
    "stop sign": "знак стоп",
    "fire hydrant": "пожарный гидрант",
    "baseball bat": "бита",
    "baseball glove": "бейсбольная перчатка",
    "sports ball": "спортивный мяч",
    "tennis racket": "теннисная ракетка",
    "wine glass": "бокал",
    "potted plant": "комнатное растение",
    "dining table": "обеденный стол",
    "hair drier": "фен",
    "teddy bear": "плюшевый мишка",
    "parking meter": "паркомат",
    "close-up": "крупный план",
    "aerial view": "вид с воздуха",
    "martial arts": "боевые искусства",
    "ice cream": "мороженое",
    "water bottle": "бутылка воды",
    "fish fillet": "рыбное филе",
    "bicycle lane": "велодорожка",
    "cable car": "канатная дорога",
    "traffic jam": "пробка",
    "parking lot": "парковка",
}


# ---------------------------------------------------------------------------
# Функция очистки перевода
# ---------------------------------------------------------------------------

def _clean_translation(text: str) -> str:
    """Убирает артефакты, которые появляются после Helsinki-NLP."""
    import html
    text = html.unescape(text)
    text = text.strip()
    # убираем лишние точки в конце
    text = text.rstrip(".")
    # убираем скобки с транслитерацией (иногда модель добавляет "(eng)")
    text = re.sub(r"\s*\([^)]*\)\s*$", "", text)
    # убираем кавычки
    text = text.strip("\"'«»")
    # нормализуем пробелы
    text = re.sub(r"\s+", " ", text).strip()
    # Helsinki переводит как начало предложения — приводим к нижнему регистру
    text = text.lower()
    return text or text  # вернуть как есть, если стало пустым


# ---------------------------------------------------------------------------
# Загрузка тегов из файла RAM++
# ---------------------------------------------------------------------------

def _load_ram_tags(path: str) -> list[str]:
    """Читает список тегов из официального файла RAM++ (одна строка = один тег)."""
    lines = Path(path).read_text(encoding="utf-8").splitlines()
    return [line.strip() for line in lines if line.strip()]


# ---------------------------------------------------------------------------
# Перевод через Helsinki-NLP
# ---------------------------------------------------------------------------

def _translate_batch(tags: list[str], batch_size: int = 32) -> dict[str, str]:
    """
    Переводит список тегов батчами через Helsinki-NLP/opus-mt-en-ru.
    Возвращает {en: ru}.
    """
    try:
        from transformers import pipeline as hf_pipeline
        from tqdm import tqdm
    except ImportError:
        print("ОШИБКА: установи transformers и tqdm:\n  pip install transformers tqdm")
        sys.exit(1)

    print("Загружаем Helsinki-NLP/opus-mt-en-ru ...")
    translator = hf_pipeline(
        "translation_en_to_ru",
        model="Helsinki-NLP/opus-mt-en-ru",
        device=-1,  # CPU — этот скрипт не требует GPU
    )

    result: dict[str, str] = {}
    batches = [tags[i : i + batch_size] for i in range(0, len(tags), batch_size)]

    for batch in tqdm(batches, desc="Перевод тегов"):
        outputs = translator(batch, max_length=64)
        for tag, out in zip(batch, outputs):
            result[tag] = _clean_translation(out["translation_text"])

    return result


# ---------------------------------------------------------------------------
# Основная логика
# ---------------------------------------------------------------------------

def build_vocabulary(
    ram_tags_file: str | None = None,
    no_translate: bool = False,
) -> dict[str, str]:
    # Собираем список тегов
    if ram_tags_file:
        tags = _load_ram_tags(ram_tags_file)
        print(f"Загружено {len(tags)} тегов из {ram_tags_file}")
    else:
        # Убираем дубли, сохраняем порядок
        seen: set[str] = set()
        tags = []
        for t in BUILTIN_TAGS:
            if t not in seen:
                seen.add(t)
                tags.append(t)
        print(f"Используем встроенный список: {len(tags)} тегов")

    if no_translate:
        # Просто сохраняем en→en (для отладки)
        vocab = {t: t for t in tags}
        # Поверх ставим ручные переопределения
        vocab.update(MANUAL_OVERRIDES)
        return vocab

    # Переводим только те теги, для которых нет ручного переопределения
    to_translate = [t for t in tags if t not in MANUAL_OVERRIDES]
    print(f"Переводим {len(to_translate)} тегов (остальные {len(MANUAL_OVERRIDES)} — ручные переопределения)")

    translated = _translate_batch(to_translate)

    # Финальный словарь: сначала автоперевод, потом ручные (они приоритетнее)
    vocab: dict[str, str] = {}
    for tag in tags:
        if tag in MANUAL_OVERRIDES:
            vocab[tag] = MANUAL_OVERRIDES[tag]
        elif tag in translated:
            vocab[tag] = translated[tag]

    return vocab


def main() -> None:
    parser = argparse.ArgumentParser(description="Генерация словаря тегов EN→RU")
    parser.add_argument(
        "--ram-tags",
        metavar="FILE",
        help="Путь к ram_tag_list.txt из репозитория recognize-anything",
    )
    parser.add_argument(
        "--no-translate",
        action="store_true",
        help="Не запускать переводчик — полезно для отладки структуры",
    )
    parser.add_argument(
        "--output",
        default=str(OUTPUT_PATH),
        help=f"Путь для сохранения JSON (по умолчанию: {OUTPUT_PATH})",
    )
    args = parser.parse_args()

    vocab = build_vocabulary(
        ram_tags_file=args.ram_tags,
        no_translate=args.no_translate,
    )

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as f:
        json.dump(vocab, f, ensure_ascii=False, indent=2, sort_keys=True)

    print(f"\nСловарь сохранён: {output_path}")
    print(f"Всего записей: {len(vocab)}")

    # Показываем первые 10 для проверки
    print("\nПервые 10 записей:")
    for i, (en, ru) in enumerate(list(vocab.items())[:10]):
        print(f"  {en!r:30s} → {ru!r}")


if __name__ == "__main__":
    main()
