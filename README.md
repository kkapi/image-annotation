# Автоматизированная система семантической аннотации изображений

Магистерская ВКР. Система принимает изображение и возвращает:
- текстовое описание на **русском языке** (Qwen2.5-VL-3B с RAG few-shot контекстом)
- список **тегов на русском** с confidence-скорами (RAM++ + мультиязычный CLIP)
- **consistency score** ∈ [0, 1] — количественная метрика согласованности аннотации без эксперта

Ключевое отличие от «голого» VLM: двухпотоковая обработка с кросс-модальным согласованием результатов и RAG-индексом на ChromaDB.

Доступ — через веб-интерфейс (React SPA) и REST API с авторизацией по API-ключам.

---

## Системные требования

| Режим | VRAM | RAM | Назначение |
|---|---|---|---|
| Mock (без GPU) | — | 2 ГБ | Разработка, тесты API и фронтенда |
| Production | 8 ГБ | 16 ГБ | Реальные модели |

- Python 3.11
- Node.js 18+
- CUDA 12.1 (для production)

---

## Установка

### 1. Клонировать репозиторий и создать venv

```bash
git clone <repo-url>
cd image-annotation
python3.11 -m venv .venv
source .venv/bin/activate
```

### 2. Установить PyTorch с CUDA

PyTorch не входит в `requirements.txt` — версия зависит от вашего драйвера.

```bash
# CUDA 12.1 (рекомендуется):
pip install torch==2.4.1 torchvision==0.19.1 \
    --index-url https://download.pytorch.org/whl/cu121

# Только CPU (mock-режим):
pip install torch==2.4.1 torchvision==0.19.1 \
    --index-url https://download.pytorch.org/whl/cpu
```

### 3. Установить зависимости проекта

```bash
pip install -r requirements.txt
```

### 4. Настроить окружение

```bash
cp .env.example .env
```

В `.env` достаточно значений по умолчанию для разработки. В production поменяйте `SECRET_KEY`:

```bash
openssl rand -hex 32
```

### 5. Установить зависимости фронтенда

```bash
cd client
npm install
cd ..
```

---

## Запуск

### Mock-режим (разработка без GPU)

Все ML-модели заменены детерминированными заглушками. GPU и веса не нужны.

```bash
# Терминал 1 — бэкенд
USE_MOCK_ML=1 uvicorn app.main:app --reload

# Терминал 2 — фронтенд
cd client && npm run dev
```

- Бэкенд: http://localhost:8000
- Swagger UI: http://localhost:8000/docs
- Фронтенд: http://localhost:5173

### Production-режим

При первом запуске Hugging Face автоматически скачает веса моделей (~6 ГБ) в `~/.cache/huggingface/`.

```bash
# Терминал 1 — бэкенд
uvicorn app.main:app --host 0.0.0.0 --port 8000

# Терминал 2 — фронтенд
cd client && npm run dev
```

---

## Подготовка данных (RAG-индекс и тестовый набор)

Для работы production-режима и экспериментов нужно заполнить RAG-индекс и подготовить тестовый набор из COCO val2017.

### Быстрый старт (только RAG, 500 изображений)

Скачивает аннотации COCO (~241 МБ), переводит подписи EN→RU через Helsinki-NLP/opus-mt-en-ru и индексирует в ChromaDB:

```bash
python scripts/index_coco.py
```

По умолчанию индексирует 500 изображений. Для другого числа:

```bash
python scripts/index_coco.py --count 300
```

### Полная подготовка к экспериментам (RAG + тестовый набор)

Формирует тестовый набор из 200 изображений (seed=42), исключает их из RAG, доводит индекс до 700 записей:

```bash
python scripts/prepare_experiments.py
```

Результат:
- `data/coco/val2017/` — 200 тестовых изображений
- `data/coco/annotations/` — аннотации COCO
- `data/test_set.json` — тестовый набор с переведёнными подписями

Если аннотации уже скачаны:

```bash
python scripts/prepare_experiments.py --skip-download
```

---

## Эксперименты (глава 4 ВКР)

Ноутбуки находятся в `experiments/`. Для запуска нужен JupyterLab:

```bash
pip install jupyterlab
jupyter lab
```

Порядок запуска:

| Ноутбук | Что делает |
|---|---|
| `00_prepare_dataset.ipynb` | Проверка тестового набора |
| `01_baseline_blip2.ipynb` | Базовое решение: BLIP-2 + перевод |
| `02_baseline_qwen.ipynb` | Базовое решение: Qwen без пайплайна |
| `03_our_method.ipynb` | Оценка разработанного метода |
| `04_ablation.ipynb` | Вклад отдельных компонентов |
| `06_robustness.ipynb` | Устойчивость к искажениям |

Перед запуском ноутбуков выполните `scripts/prepare_experiments.py`.

---

## Тесты

```bash
USE_MOCK_ML=1 pytest tests/ -v
```

---

## Структура проекта

```
image-annotation/
├── app/
│   ├── api/
│   │   ├── annotate.py      # POST /api/v1/annotate
│   │   ├── auth.py          # JWT: register / login / refresh
│   │   ├── keys.py          # CRUD API-ключей
│   │   ├── history.py       # История аннотаций
│   │   └── health.py        # GET /api/v1/health
│   ├── core/                # Конфиг (pydantic-settings) и loguru
│   ├── db/                  # SQLAlchemy async + модели
│   ├── ml/
│   │   ├── pipeline.py      # Оркестратор: RAG → tagger ‖ captioner → reconciler
│   │   ├── captioner.py     # Qwen2.5-VL-3B-Instruct (4-bit)
│   │   ├── tagger.py        # RAM++ + мультиязычный CLIP
│   │   ├── reconciler.py    # Кросс-модальное согласование + consistency score
│   │   ├── rag.py           # ChromaDB: индексация и поиск соседей
│   │   └── types.py         # Dataclass'ы между стадиями
│   ├── schemas/             # Pydantic-схемы запросов/ответов
│   ├── services/            # Бизнес-логика (auth, keys, usage, annotations)
│   └── main.py
├── client/                  # React + TypeScript + Vite + shadcn/ui
├── data/
│   ├── chroma/              # Векторный индекс ChromaDB (в .gitignore)
│   ├── uploads/             # Загруженные изображения (в .gitignore)
│   ├── coco/                # Датасет COCO (в .gitignore)
│   └── test_set.json        # Тестовый набор 200 изображений
├── experiments/             # Jupyter-ноутбуки для главы 4 ВКР
├── scripts/
│   ├── index_coco.py        # Быстрая индексация RAG
│   ├── prepare_experiments.py  # Полная подготовка данных
│   └── build_tag_vocabulary.py # Генерация словаря EN→RU
└── tests/
```

---

## API

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/v1/health` | Health check |
| `POST` | `/api/v1/annotate` | Аннотация изображения (`multipart/form-data`) |
| `POST` | `/api/v1/auth/register` | Регистрация |
| `POST` | `/api/v1/auth/login` | Вход, возвращает JWT |
| `POST` | `/api/v1/auth/refresh` | Обновление access-токена |
| `GET/POST/DELETE` | `/api/v1/keys` | Управление API-ключами |
| `GET` | `/api/v1/annotations` | История аннотаций (пагинация) |
| `GET` | `/api/v1/usage` | Статистика использования |

Аутентификация — Bearer-токен. Поддерживается JWT (`eyJ...`) и API-ключ (`ak_...`).

Полная документация: http://localhost:8000/docs
