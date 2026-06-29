from __future__ import annotations

from openai import AsyncOpenAI

from app.config import settings


class EmbeddingService:
    def __init__(
        self,
        model: str | None = None,
        dimensions: int | None = None,
    ) -> None:
        self._client = AsyncOpenAI(
            api_key=settings.openai_api_key or "dummy",
            base_url=settings.openai_base_url,
        )
        self._model = model or settings.openai_embedding_model
        self._dimensions = (
            dimensions if dimensions is not None else settings.openai_embedding_dimensions
        )

    async def embed_text(self, text: str) -> list[float]:
        kwargs: dict[str, object] = {
            "model": self._model,
            "input": text[:8000],
        }
        if self._dimensions is not None:
            kwargs["dimensions"] = self._dimensions
        resp = await self._client.embeddings.create(**kwargs)
        return list(resp.data[0].embedding)
