# Автоматизированная система семантической аннотации изображений

Магистерская ВКР: разработка гибридного метода аннотации изображений
с двухпотоковой обработкой, кросс-модальным согласованием и RAG-усилением.

## Стек

* **Backend**: FastAPI + SQLAlchemy + SQLite
* **ML**: PyTorch, Transformers (Qwen2.5-VL-3B), RAM++, ru-CLIP, multilingual CLIP
* **Vector store**: ChromaDB (embedded)
* **Frontend**: React + TypeScript + shadcn/ui (отдельный репозиторий)

## Системные требования

| Режим | RAM | VRAM | Назначение |
|---|---|---|---|
| Mock | 2 GB | — | Разработка API без GPU |
| Production | 16 GB | 8 GB | Полная работа с реальными моделями |

* Python 3.11+
* CUDA 12.1+ (для GPU-режима)

## Установка

### 1. Клонирование и venv

```bash
git clone <repo>
cd image-annotation
python3.11 -m venv .venv
source .venv/bin/activate         # Windows: .venv\Scripts\activate
```

### 2. PyTorch с CUDA

Сначала ставим PyTorch — он не в `requirements.txt`, потому что зависит от вашей CUDA:

```bash
pip install torch==2.4.1 torchvision==0.19.1 \
    --index-url https://download.pytorch.org/whl/cu121
```

Для CPU-only:
```bash
pip install torch==2.4.1 torchvision==0.19.1 \
    --index-url https://download.pytorch.org/whl/cpu
```

### 3. Остальные зависимости

```bash
pip install -r requirements.txt
```

### 4. .env

```bash
cp .env.example .env
# отредактируйте при необходимости
```

## Запуск

### Mock-режим (для разработки API)

В этом режиме модели заменены детерминированными заглушками.
GPU и веса не нужны, запускается за секунду.

```bash
USE_MOCK_ML=1 uvicorn app.main:app --reload
```

Откройте http://localhost:8000/docs — Swagger UI.

### Production-режим

```bash
unset USE_MOCK_ML
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

При первом запуске Hugging Face скачает веса (~5 GB суммарно) в `~/.cache/huggingface`.

## Структура проекта

```
image-annotation/
├── app/
│   ├── api/                 # FastAPI роутеры
│   │   ├── annotate.py      # POST /api/v1/annotate
│   │   └── health.py        # GET /api/v1/health
│   ├── core/                # Конфиг и логирование
│   ├── db/                  # SQLAlchemy модели и сессия
│   ├── ml/                  # ML-пайплайн (ваша научная новизна)
│   │   ├── pipeline.py      # оркестратор всех стадий
│   │   ├── captioner.py     # Qwen2.5-VL для русских описаний
│   │   ├── tagger.py        # RAM++ + ru-CLIP для тегов
│   │   ├── reconciler.py    # Кросс-модальное согласование (новизна)
│   │   ├── rag.py           # ChromaDB RAG-индекс
│   │   └── types.py         # dataclass'ы для передачи данных
│   ├── schemas/             # Pydantic-схемы API
│   └── main.py              # entry point
├── data/                    # БД, изображения, ChromaDB (в gitignore)
├── experiments/             # Jupyter-ноутбуки для главы 3 ВКР
├── scripts/                 # Подготовка данных, индексация RAG
└── tests/                   # pytest
```

## Тесты

```bash
USE_MOCK_ML=1 pytest tests/ -v
```

## План реализации

| День | Задача | Готово? |
|---|---|---|
| 1 | Окружение, smoke-тест Qwen2.5-VL и RAM++ | ☐ |
| 2 | Captioner и Tagger без mock | ☐ |
| 3 | FastAPI + JWT + API-ключи + SQLAlchemy | ☐ |
| 4 | RAG на ChromaDB, индексация COCO subset | ☐ |
| 5–6 | React фронтенд (отдельный репозиторий) | ☐ |
| 7 | Polish, Docker Compose | ☐ |
| 8–11 | Эксперименты для главы 3 ВКР | ☐ |
| 12 | Buffer + демо-видео | ☐ |

## API-эндпоинты

В текущем скелете:
* `GET /api/v1/health` — проверка работоспособности
* `POST /api/v1/annotate` — основной эндпоинт аннотации

К добавлению (по плану):
* `POST /api/v1/auth/register`, `/auth/login`, `/auth/refresh`
* `GET/POST/DELETE /api/v1/keys` — управление API-ключами
* `GET /api/v1/annotations` — история
* `GET /api/v1/annotations/search?q=...` — семантический поиск
* `GET /api/v1/usage` — статистика для биллинга

## Известные TODO

* [ ] Реализовать `HybridTagger.tag()` — сейчас бросает NotImplementedError
* [ ] Подготовить словарь `tag_vocab_en_ru.json` через `scripts/build_tag_vocabulary.py`
* [ ] Подключить JWT auth и middleware с rate-limiting
* [ ] Заполнить ChromaDB эталонными примерами из COCO subset
* [ ] Docker Compose

rm data/annotations.db

source .venv/bin/activate

uvicorn app.main:app --host 0.0.0.0 --port 8000

cd client

npm run dev
