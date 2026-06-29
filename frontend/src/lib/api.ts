import type {
  ChatRequest,
  ChatResponse,
  DeleteDocumentResponse,
  DocumentIngestRequest,
  DocumentIngestResponse,
  DocumentListResponse,
  DocumentSearchResponse,
  SystemStatus,
  TraceDetail,
} from "./types";

const API_BASE = import.meta.env?.VITE_API_BASE ?? "http://127.0.0.1:8000/api/v1";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    ...init,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function sendChat(body: ChatRequest): Promise<ChatResponse> {
  return requestJson<ChatResponse>("/chat", {
    method: "POST",
    body: JSON.stringify({ stream: false, locale: "zh-CN", ...body }),
  });
}

export function ingestDocument(
  body: DocumentIngestRequest,
): Promise<DocumentIngestResponse> {
  return requestJson<DocumentIngestResponse>("/documents/ingest", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function listDocuments(): Promise<DocumentListResponse> {
  return requestJson<DocumentListResponse>("/documents");
}

export function searchDocuments(
  q: string,
  topK = 5,
): Promise<DocumentSearchResponse> {
  const params = new URLSearchParams({ q, top_k: String(topK) });
  return requestJson<DocumentSearchResponse>(`/documents/search?${params}`);
}

export function deleteDocument(docId: string): Promise<DeleteDocumentResponse> {
  return requestJson<DeleteDocumentResponse>(
    `/documents/${encodeURIComponent(docId)}`,
    { method: "DELETE" },
  );
}

export function getTrace(traceId: string): Promise<TraceDetail> {
  return requestJson<TraceDetail>(`/traces/${encodeURIComponent(traceId)}`);
}

export function getSystemStatus(): Promise<SystemStatus> {
  return requestJson<SystemStatus>("/system/status");
}
