from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Request

from app.domain.schemas import (
    DocumentIngestRequest,
    DocumentIngestResponse,
    DocumentListResponse,
    DocumentRecord,
)
from app.services.embeddings import EmbeddingService
from app.services.milvus_store import new_doc_id, utc_now

router = APIRouter(tags=["documents"])


@router.post("/documents/ingest", response_model=DocumentIngestResponse)
async def ingest_document(body: DocumentIngestRequest, request: Request) -> DocumentIngestResponse:
    milvus = getattr(request.app.state, "milvus", None)
    if milvus is None or not milvus.connected:
        raise HTTPException(status_code=503, detail="Milvus 未连接，无法写入知识库")

    embedder = EmbeddingService()
    vector = await embedder.embed_text(body.content)
    doc_id = new_doc_id()
    inserted_at = utc_now()
    try:
        milvus.insert_vector(
            doc_id=doc_id,
            title=body.title,
            doc_type=body.doc_type,
            content=body.content,
            vector=vector,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"向量库写入失败: {exc}") from exc

    repo = getattr(request.app.state, "document_repository", None)
    if repo is not None:
        repo.save(
            DocumentRecord(
                doc_id=doc_id,
                title=body.title,
                doc_type=body.doc_type,
                content=body.content,
                created_at=inserted_at,
                vector_dim=len(vector),
                metadata=body.metadata,
            )
        )

    return DocumentIngestResponse(
        doc_id=doc_id,
        collection=getattr(milvus, "collection_name", "travel_knowledge"),
        inserted_at=inserted_at,
        vector_dim=len(vector),
    )


@router.get("/documents/search")
async def search_documents(
    request: Request,
    q: str = Query(..., min_length=1, description="查询文本"),
    top_k: int = Query(5, ge=1, le=20),
) -> dict:
    milvus = getattr(request.app.state, "milvus", None)
    if milvus is None or not milvus.connected:
        raise HTTPException(status_code=503, detail="Milvus 未连接，无法检索")

    embedder = EmbeddingService()
    vector = await embedder.embed_text(q)
    try:
        hits = milvus.search(vector, top_k=top_k)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"检索失败: {exc}") from exc

    return {"query": q, "results": hits}


@router.get("/documents", response_model=DocumentListResponse)
async def list_documents(request: Request) -> DocumentListResponse:
    repo = getattr(request.app.state, "document_repository", None)
    if repo is None:
        return DocumentListResponse(documents=[])
    return DocumentListResponse(documents=repo.list())


@router.get("/documents/{doc_id}", response_model=DocumentRecord)
async def get_document(doc_id: str, request: Request) -> DocumentRecord:
    repo = getattr(request.app.state, "document_repository", None)
    record = repo.get(doc_id) if repo is not None else None
    if record is None:
        raise HTTPException(status_code=404, detail="Document not found")
    return record


@router.delete("/documents/{doc_id}")
async def delete_document(doc_id: str, request: Request) -> dict[str, bool]:
    repo = getattr(request.app.state, "document_repository", None)
    record = repo.get(doc_id) if repo is not None else None
    if record is None:
        raise HTTPException(status_code=404, detail="Document not found")

    milvus = getattr(request.app.state, "milvus", None)
    if milvus is not None:
        if not milvus.connected:
            raise HTTPException(status_code=503, detail="Milvus is not connected")
        try:
            milvus.delete_vector(doc_id)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Vector delete failed: {exc}") from exc

    repo.delete(doc_id)

    return {"deleted": True}
