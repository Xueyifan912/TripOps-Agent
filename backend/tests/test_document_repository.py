from __future__ import annotations

from app.domain.schemas import DocumentRecord
from app.services.document_repository import DocumentRepository
from app.services.milvus_store import utc_now


def test_document_repository_create_list_get_delete() -> None:
    repo = DocumentRepository()
    record = DocumentRecord(
        doc_id="doc-1",
        title="travel policy",
        doc_type="policy",
        content="hotel standard",
        created_at=utc_now(),
        vector_dim=1536,
        metadata={"source": "manual"},
    )

    repo.save(record)

    assert repo.get("doc-1") == record
    assert repo.list()[0].title == "travel policy"
    assert repo.delete("doc-1") is True
    assert repo.get("doc-1") is None
    assert repo.delete("doc-1") is False


def test_save_copies_record_so_caller_mutation_cannot_change_repository() -> None:
    repo = DocumentRepository()
    record = DocumentRecord(
        doc_id="doc-1",
        title="travel policy",
        doc_type="policy",
        content="hotel standard",
        created_at=utc_now(),
        vector_dim=1536,
        metadata={"source": "manual", "nested": {"region": "apac"}},
    )

    repo.save(record)
    record.title = "mutated title"
    record.metadata["source"] = "mutated"
    record.metadata["nested"]["region"] = "emea"

    saved = repo.get("doc-1")
    assert saved is not None
    assert saved.title == "travel policy"
    assert saved.metadata == {"source": "manual", "nested": {"region": "apac"}}
    assert repo.list()[0].metadata == {"source": "manual", "nested": {"region": "apac"}}
