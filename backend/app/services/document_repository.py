from __future__ import annotations

import threading

from app.domain.schemas import DocumentRecord


class DocumentRepository:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._records: dict[str, DocumentRecord] = {}

    def save(self, record: DocumentRecord) -> None:
        with self._lock:
            self._records[record.doc_id] = record.model_copy(deep=True)

    def get(self, doc_id: str) -> DocumentRecord | None:
        with self._lock:
            record = self._records.get(doc_id)
            return record.model_copy(deep=True) if record is not None else None

    def list(self) -> list[DocumentRecord]:
        with self._lock:
            return [
                record.model_copy(deep=True)
                for record in sorted(
                    self._records.values(),
                    key=lambda item: item.created_at,
                    reverse=True,
                )
            ]

    def delete(self, doc_id: str) -> bool:
        with self._lock:
            return self._records.pop(doc_id, None) is not None
