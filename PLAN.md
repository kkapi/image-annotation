# План разработки

> Последнее обновление: 2026-04-28 (сессия 2)

---

## Что уже сделано

### Backend — каркас
- [x] Структура проекта (FastAPI + модули)
- [x] Конфигурация через pydantic-settings + `.env`
- [x] Логирование (loguru)
- [x] CORS middleware (localhost:5173, localhost:3000)
- [x] Lifespan: инициализация БД при старте

### API
- [x] `GET /api/v1/health` — health check
- [x] `POST /api/v1/annotate` — аннотация изображения (работает в mock-режиме)

### База данных
- [x] SQLAlchemy модели: `User`, `ApiKey`, `Annotation`, `UsageLog`
- [x] Async session factory (aiosqlite)
- [x] Автосоздание таблиц при старте

### Pydantic-схемы
- [x] `AnnotationResponse`, `TagSchema`, `HealthResponse`
- [x] `UserCreate`, `UserResponse`, `TokenResponse`
- [x] `ApiKeyCreate`, `ApiKeyResponse`
- [x] `AnnotationListResponse` (для будущей истории)

### ML-пайплайн
- [x] Оркестратор `Pipeline` — полный цикл: RAG → tagging ∥ captioning → reconciliation → score
- [x] Mock-режим всех компонентов (`USE_MOCK_ML=1`) — работает end-to-end
- [x] `QwenCaptioner` — протестирован на GPU, работает. Фикс: `min_pixels`/`max_pixels` в процессоре (иначе OOM на изображениях > ~1MP), `temperature=None` в generate
- [x] `HybridTagger` — протестирован: ru-CLIP работает (96 мс), RAM++ отсутствует — graceful degradation работает корректно
- [x] `CLIPReconciler` — протестирован. Фикс: фильтрация по `tag↔image` (не `tag↔caption`), порог `0.240`, нормировочный делитель `0.30`
- [x] `ChromaRag` — реализован (ChromaDB persistent), индекс пустой
- [x] Полный пайплайн — протестирован end-to-end на реальном изображении (~5.4 сек)

### Прочее
- [x] `app/ml/data/tag_vocab_en_ru.json` — 528 тегов, HTML-сущности (`&quot;`, `&lt;`) исправлены
- [x] `bcrypt==4.0.1` заменил `passlib` (несовместимость с chromadb решена)

### Тесты
- [x] 3 smoke-теста пайплайна в mock-режиме

---

## Что нужно сделать

### 1. Тестирование Tagger на реальных моделях
**Приоритет:** Низкий — ru-CLIP работает, RAM++ опционален

- [x] ru-CLIP загружается и выдаёт теги на GPU (96 мс)
- [x] Graceful degradation при отсутствии пакета `ram` — подтверждено
- [ ] Установить пакет `ram` и протестировать RAM++ на GPU (необязательно для защиты)

### 2. Тестирование реальных ML-моделей ✅
- [x] `QwenCaptioner` — работает на GPU, описание точное и на русском
- [x] `HybridTagger` (ru-CLIP) — работает на GPU, 96 мс
- [x] `CLIPReconciler` — работает, фильтрация тегов корректна
- [x] Полный пайплайн — протестирован end-to-end, ~5.4 сек, VRAM в норме
- [ ] `ChromaRag` с реальными проиндексированными данными (индекс пустой)

### 3. Аутентификация (JWT) ✅
- [x] `app/services/auth.py` — регистрация, логин, bcrypt напрямую (без passlib)
- [x] `POST /api/v1/auth/register` — 201, проверка дублей
- [x] `POST /api/v1/auth/login` — access (30 мин) + refresh (7 дней) токены
- [x] `POST /api/v1/auth/refresh` — обновление access-токена
- [x] `GET /api/v1/auth/me` — профиль текущего пользователя
- [x] `app/api/deps.py` — `get_current_user` dependency для защищённых эндпоинтов

### 4. API-ключи
**Приоритет:** Средний

- [ ] Сервис `app/services/keys.py`
- [ ] `POST /api/v1/keys` — создание ключа
- [ ] `GET /api/v1/keys` — список ключей пользователя
- [ ] `DELETE /api/v1/keys/{id}` — деактивация ключа

### 5. Сохранение аннотаций в БД ✅
- [x] `app/services/annotations.py` — `save_annotation()`
- [x] `/annotate` сохраняет результат в таблицу `annotations`
- [x] Авторизация опциональна: если токен передан — `user_id` заполняется, иначе NULL
- [x] `annotations.user_id` — nullable (поддержка анонимных запросов)

### 6. История и поиск аннотаций
**Приоритет:** Средний

- [ ] `GET /api/v1/annotations` — список с пагинацией и фильтрами
- [ ] `GET /api/v1/annotations/{id}` — конкретная аннотация
- [ ] `GET /api/v1/annotations/search?q=...` — семантический поиск по описаниям

### 7. Статистика использования
**Приоритет:** Низкий

- [ ] `GET /api/v1/usage` — подсчёт запросов по дням, лимиты тарифа
- [ ] Логирование в таблицу `usage_logs`

### 8. RAG-индексация
**Приоритет:** Средний — RAG работает, но без данных бесполезен

- [ ] Скрипт `scripts/index_coco.py` — создать и запустить индексацию подмножества COCO в ChromaDB (файла нет)
- [ ] Проверка RAG-контекста в промпте Qwen

### 9. Тесты
**Приоритет:** Средний

- [ ] Тесты API-эндпоинтов (`/annotate`, `/health`) через httpx
- [ ] Тесты аутентификации (register → login → access → refresh)
- [ ] Тесты API-ключей
- [ ] Unit-тесты ML-компонентов (mock-режим)
- [ ] Тесты ошибок (неверный формат файла, превышение размера)

### 10. Frontend (React + TypeScript)
**Приоритет:** Высокий — нужен для демонстрации на защите

#### Инфраструктура ✅
- [x] Vite + React 18 + TypeScript — инициализирован в `client/`
- [x] TailwindCSS v4 + shadcn/ui — настроены, компоненты установлены
- [x] react-router-dom, TanStack Query, Zustand, react-dropzone, recharts, axios
- [x] `src/lib/api.ts` — axios instance, interceptors (auth header + refresh при 401), все API-функции и типы
- [x] `src/store/auth.ts` — Zustand с persist в localStorage
- [x] `src/hooks/useAuth.ts` — login, register (автологин), logout. Фикс: токен передаётся в `me()` напрямую до setAuth
- [x] `src/components/layout/Sidebar.tsx` + `AppLayout.tsx` — защищённый layout с сайдбаром

#### Страницы (каркас создан, требуют доработки и подключения API)
- [x] `LandingPage` — hero, 3 шага, features, footer
- [x] `LoginPage` — форма, обработка ошибок
- [x] `RegisterPage` — форма с подтверждением пароля, автологин после регистрации
- [x] `AnnotatePage` — dropzone + спиннер + карточка результата (описание, теги, score, мета)
- [x] `HistoryPage` — таблица с mock-данными, пагинация
- [x] `DashboardPage` — stat-карточки, BarChart + LineChart (recharts, mock)
- [x] `ApiKeysPage` — таблица mock-ключей + пример curl
- [x] `ProfilePage` — данные из Zustand + mock квота

#### Что нужно доработать
- [ ] Подключить реальный `GET /api/v1/annotations` когда эндпоинт будет готов (HistoryPage)
- [ ] Подключить реальную статистику на DashboardPage
- [ ] Реализовать CRUD API-ключей (ApiKeysPage)
- [ ] Визуальная полировка всех страниц под макет из `image-annotator-ui.html`
- [ ] Сквозное тестирование flow: регистрация → логин → аннотация → история

### 11. Эксперименты для главы 4 ВКР
**Приоритет:** Высокий — самая объёмная часть текста

#### Тестовый набор (решение зафиксировано)
- 200 изображений из COCO val2017
- Эталонные описания: 5 английских caption из COCO → перевод через `Helsinki-NLP/opus-mt-en-ru` (локально, бесплатно)
- Эталонные теги: английские категории COCO → словарь `tag_vocab_en_ru.json`

#### Подготовка (сделать перед ноутбуками)
- [ ] Скачать COCO val2017 аннотации: `annotations_trainval2017.zip` (~241 MB) с http://images.cocodataset.org/annotations/
- [ ] Скачать COCO val2017 изображения: `val2017.zip` (~6.3 GB) с http://images.cocodataset.org/zips/ — или только 200 штук через `datasets` (HuggingFace, стриминг)
- [ ] Распаковать в `data/coco/` (annotations/ и val2017/)
- [ ] Создать скрипт `scripts/prepare_test_set.py` — выбрать 200 изображений, перевести captions, сохранить в `data/test_set.json`

#### Модели, которые скачаются автоматически при первом запуске
| Модель | Размер | Ноутбук |
|---|---|---|
| `Helsinki-NLP/opus-mt-en-ru` | ~300 MB | prepare_test_set |
| `Salesforce/blip2-opt-2.7b` | ~6 GB | 01, 05 |
| Qwen2.5-VL-3B-Instruct (уже есть) | ~3 GB | 02, 03, 04, 05 |

#### Метрики
- BLEU-1/4: `sacrebleu`
- METEOR: `nltk`
- CIDEr: `pycocoevalcap`
- SPICE: **пропустить** (Java-зависимость, сложно, упомянуть в тексте как "not computed")
- CLIPScore: мультиязычный CLIP (уже в reconciler)
- F1 по тегам: `scikit-learn`
- Время инференса + VRAM: `time` + `torch.cuda.memory_allocated`

#### Ноутбуки
- [x] `experiments/00_prepare_dataset.ipynb` — перевод COCO captions, сборка `test_set.json`
- [ ] `experiments/01_baseline_blip2.ipynb` — BLIP-2 (английский) + Helsinki перевод → метрики
- [ ] `experiments/02_baseline_qwen.ipynb` — Qwen2.5-VL без пайплайна (прямой вызов) → метрики
- [ ] `experiments/03_our_method.ipynb` — полный двухпотоковый пайплайн → метрики
- [ ] `experiments/04_ablation.ipynb` — отключение RAG / reconciler / ru-CLIP по одному → таблица вклада
- [ ] `experiments/05_ru_strategies.ipynb` — BLIP-2+перевод vs Qwen direct (качество + скорость)
- [ ] `experiments/06_robustness.ipynb` — Gaussian noise / JPEG / motion blur → деградация метрик

#### Зависимости для экспериментов (добавить в requirements.txt)
- `albumentations` — аугментации для 4.5
- `datasets` — загрузка COCO через HuggingFace
- `scikit-learn` — F1 score
- `matplotlib` + `seaborn` — графики в ноутбуках
- `jupyterlab` — запуск ноутбуков

---

## Рекомендуемый порядок работы

| Этап | Статус | Задачи |
|------|--------|--------|
| 1 | ✅ | ML-модели протестированы на GPU |
| 2 | ✅ | Auth + сохранение аннотаций в БД |
| 3 | ⚠️ | Frontend — каркас готов, требует доработки и полировки |
| 4 | ❌ | Эндпоинт истории + подключение к фронту |
| 5 | ❌ | Эксперименты для главы 4 ВКР |
| 6 | ❌ | API-ключи (CRUD), полировка, тесты |


оутбук создан в experiments/00_prepare_dataset.ipynb. Что в нём:

  6 шагов:                                                                                                                                                                                                  
  1. Проверка наличия файлов COCO (понятная ошибка, если не скачано)
  2. Загрузка аннотаций и построение индексов                                                                                                                                                               
  3. Выборка 200 изображений (seed=42 — воспроизводимо)
  4. Перевод всех captions батчами через Helsinki-NLP (~1000 переводов за ~5–10 мин)                                                                                                                        
  5. Маппинг 80 категорий COCO → русские теги (встроенный словарь + tag_vocab)                                                                                                                              
  6. Сохранение data/test_set.json + визуализация статистики и случайного примера                                                                                                                           
                                                                                                                                                                                                            
  Перед запуском нужно скачать:                                                                                                                                                                             
  # Аннотации (~241 MB) — обязательно                                                                                                                                                                       
  wget http://images.cocodataset.org/annotations/annotations_trainval2017.zip -P data/coco/                                                                                                                 
  unzip data/coco/annotations_trainval2017.zip -d data/coco/                                                                                                                                                
                                                                                                                                                                                                            
  # Изображения (~6.3 GB)                                                                                                                                                                                   
  wget http://images.cocodataset.org/zips/val2017.zip -P data/coco/                                                                                                                                         
  unzip data/coco/val2017.zip -d data/coco/                        
                                                                                                                                                                                                            
  Начать с аннотаций — они маленькие и нужны обязательно. Изображения качать параллельно пока работаешь над другим. Делать следующий ноутбук (01_baseline_blip2.ipynb)?   