from __future__ import annotations

from fastapi.testclient import TestClient

from app.domain.schemas import DocumentRecord
from app.main import create_app
from app.services.document_repository import DocumentRepository
from app.services.milvus_store import utc_now


class FakeMilvus:
    def __init__(self, *, connected: bool = True, fail_delete: bool = False) -> None:
        self.connected = connected
        self.fail_delete = fail_delete
        self.deleted_doc_ids: list[str] = []

    def delete_vector(self, doc_id: str) -> None:
        self.deleted_doc_ids.append(doc_id)
        if self.fail_delete:
            raise RuntimeError("delete failed")


def make_record(doc_id: str = "doc-1") -> DocumentRecord:
    return DocumentRecord(
        doc_id=doc_id,
        title="travel policy",
        doc_type="policy",
        content="hotel standard",
        created_at=utc_now(),
        vector_dim=1536,
        metadata={"source": "manual"},
    )


def make_client(repo: DocumentRepository, milvus: FakeMilvus | None) -> TestClient:
    app = create_app()
    app.state.document_repository = repo
    if milvus is not None:
        app.state.milvus = milvus
    return TestClient(app)


def test_delete_returns_500_and_keeps_metadata_when_vector_delete_fails() -> None:
    repo = DocumentRepository()
    repo.save(make_record())
    milvus = FakeMilvus(connected=True, fail_delete=True)
    client = make_client(repo, milvus)

    response = client.delete("/api/v1/documents/doc-1")

    assert response.status_code == 500
    assert repo.get("doc-1") is not None
    assert milvus.deleted_doc_ids == ["doc-1"]


def test_delete_returns_503_and_keeps_metadata_when_milvus_exists_but_disconnected() -> None:
    repo = DocumentRepository()
    repo.save(make_record())
    milvus = FakeMilvus(connected=False)
    client = make_client(repo, milvus)

    response = client.delete("/api/v1/documents/doc-1")

    assert response.status_code == 503
    assert repo.get("doc-1") is not None
    assert milvus.deleted_doc_ids == []


def test_delete_removes_metadata_and_vector_when_connected_vector_delete_succeeds() -> None:
    repo = DocumentRepository()
    repo.save(make_record())
    milvus = FakeMilvus(connected=True)
    client = make_client(repo, milvus)

    response = client.delete("/api/v1/documents/doc-1")

    assert response.status_code == 200
    assert response.json() == {"deleted": True}
    assert repo.get("doc-1") is None
    assert milvus.deleted_doc_ids == ["doc-1"]


def test_delete_allows_metadata_only_delete_when_no_milvus_object_exists() -> None:
    repo = DocumentRepository()
    repo.save(make_record())
    client = make_client(repo, milvus=None)

    response = client.delete("/api/v1/documents/doc-1")

    assert response.status_code == 200
    assert response.json() == {"deleted": True}
    assert repo.get("doc-1") is None
