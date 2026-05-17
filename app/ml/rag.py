"""
RAG-модуль: индексация эталонных аннотаций и поиск ближайших соседей.

Использует ChromaDB как embeddable vector store (без отдельного сервера).
Хранилище — локальная директория, инициализируется один раз.

Workflow:
  * index_example() — добавление эталонной пары (изображение, аннотация)
                      в индекс на этапе подготовки данных.
  * retrieve_neighbours() — поиск top-K похожих изображений
                           для нового изображения во время инференса.
"""
from __future__ import annotations

import os
import uuid
from pathlib import Path
from typing import Protocol

from PIL import Image

from app.core.config import settings
from app.core.logging import logger


class RagProtocol(Protocol):
    def retrieve_neighbours(
        self, image: Image.Image, top_k: int = 3
    ) -> list[dict]:
        ...

    def index_example(
        self,
        image_path: str,
        caption: str,
        tags: list[str],
        image: Image.Image | None = None,
    ) -> str:
        ...


# ---------------------------------------------------------------------------
# Mock
# ---------------------------------------------------------------------------

class MockRag:
    def __init__(self) -> None:
        logger.warning("RAG работает в MOCK-режиме")
        self._fake_examples = [
            {
                "id": "mock-1",
                "image_path": "fake/path1.jpg",
                "caption": "На фотографии запечатлён городской пейзаж.",
                "tags": ["город", "здание", "улица"],
                "distance": 0.15,
            },
            {
                "id": "mock-2",
                "image_path": "fake/path2.jpg",
                "caption": "На переднем плане видны люди, идущие по тротуару.",
                "tags": ["человек", "улица"],
                "distance": 0.22,
            },
        ]

    def retrieve_neighbours(
        self, image: Image.Image, top_k: int = 3
    ) -> list[dict]:
        return self._fake_examples[:top_k]

    def index_example(
        self,
        image_path: str,
        caption: str,
        tags: list[str],
        image: Image.Image | None = None,
    ) -> str:
        return f"mock-{uuid.uuid4().hex[:8]}"


# ---------------------------------------------------------------------------
# Реальная реализация на ChromaDB
# ---------------------------------------------------------------------------

class ChromaRag:
    """
    RAG на ChromaDB. Эмбеддинги изображений считаются через CLIP image encoder
    (тот же, что используется в reconciler — экономит память).
    """

    def __init__(self, image_encoder=None) -> None:
        import chromadb
        from chromadb.config import Settings as ChromaSettings

        persist_dir = settings.chroma_persist_dir
        persist_dir.mkdir(parents=True, exist_ok=True)

        self.client = chromadb.PersistentClient(
            path=str(persist_dir),
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self.collection = self.client.get_or_create_collection(
            name=settings.rag_collection_name,
            metadata={"hnsw:space": "cosine"},
        )
        logger.info(
            f"ChromaDB подключена: {persist_dir}, "
            f"в коллекции {self.collection.count()} записей"
        )

        # Image encoder (CLIP-ViT-B-32). Можно передать готовый,
        # чтобы не загружать модель дважды.
        if image_encoder is None:
            from sentence_transformers import SentenceTransformer
            self.image_encoder = SentenceTransformer("clip-ViT-B-32")
        else:
            self.image_encoder = image_encoder

    def _embed(self, image: Image.Image) -> list[float]:
        emb = self.image_encoder.encode(image, convert_to_numpy=True)
        return emb.tolist()

    def index_example(
        self,
        image_path: str,
        caption: str,
        tags: list[str],
        image: Image.Image | None = None,
    ) -> str:
        if image is None:
            image = Image.open(image_path).convert("RGB")
        emb = self._embed(image)
        doc_id = str(uuid.uuid4())
        self.collection.add(
            ids=[doc_id],
            embeddings=[emb],
            metadatas=[{
                "image_path": image_path,
                "caption": caption,
                "tags": ", ".join(tags),
            }],
            documents=[caption],
        )
        return doc_id

    # Максимальное cosine distance для включения в few-shot контекст.
    # ChromaDB возвращает значения в [0, 2]; 0.5 ≈ cosine similarity > 0.75.
    RAG_MAX_DISTANCE = 0.5

    def retrieve_neighbours(
        self, image: Image.Image, top_k: int = 3
    ) -> list[dict]:
        if self.collection.count() == 0:
            return []
        emb = self._embed(image)
        result = self.collection.query(
            query_embeddings=[emb],
            n_results=top_k,
        )
        examples = []
        for i in range(len(result["ids"][0])):
            distance = result["distances"][0][i]
            if distance > self.RAG_MAX_DISTANCE:
                logger.debug(
                    f"RAG: сосед {i+1} отброшен (distance={distance:.3f} > {self.RAG_MAX_DISTANCE})"
                )
                continue
            meta = result["metadatas"][0][i]
            examples.append({
                "id": result["ids"][0][i],
                "image_path": meta["image_path"],
                "caption": meta["caption"],
                "tags": meta.get("tags", "").split(", "),
                "distance": distance,
            })
        return examples


# ---------------------------------------------------------------------------
# Фабрика
# ---------------------------------------------------------------------------

def get_rag(mock: bool | None = None, image_encoder=None) -> RagProtocol:
    if mock is None:
        mock = os.getenv("USE_MOCK_ML", "0") == "1"
    if mock:
        return MockRag()
    return ChromaRag(image_encoder=image_encoder)
