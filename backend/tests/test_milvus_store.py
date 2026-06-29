from __future__ import annotations

from typing import Any

from app.services.milvus_store import MilvusDocumentStore


class FakeEntity:
    def to_dict(self) -> dict[str, Any]:
        return {
            "entity": {
                "title": "上海差旅政策",
                "doc_type": "policy",
                "content": "员工 staff 级别北京到上海出差应优先选择经济舱。",
            }
        }


class FakeHit:
    id = "doc-1"
    distance = 0.91
    entity = FakeEntity()


class FakeCollection:
    def load(self) -> None:
        pass

    def search(self, **_: Any) -> list[list[FakeHit]]:
        return [[FakeHit()]]


def test_search_extracts_nested_pymilvus_entity_fields() -> None:
    store = MilvusDocumentStore(host="localhost", port=19530)
    store._collection = FakeCollection()

    hits = store.search([0.1, 0.2, 0.3], top_k=1)

    assert hits == [
        {
            "id": "doc-1",
            "score": 0.91,
            "title": "上海差旅政策",
            "doc_type": "policy",
            "content": "员工 staff 级别北京到上海出差应优先选择经济舱。",
        }
    ]
