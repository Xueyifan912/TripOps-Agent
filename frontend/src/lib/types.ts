export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type MessageRole = "system" | "user" | "assistant" | "tool";

export interface ChatMessage {
  role: MessageRole;
  content: string;
  name?: string | null;
  tool_call_id?: string | null;
}

export interface ChatRequest {
  messages: ChatMessage[];
  stream?: boolean;
  session_id?: string | null;
  user_id?: string | null;
  locale?: string;
}

export interface ToolCallInfo {
  id: string;
  name: string;
  arguments: Record<string, JsonValue>;
  output_preview?: string | null;
  status: "success" | "failed";
  duration_ms?: number | null;
  error?: string | null;
}

export interface RagSourceInfo {
  doc_id: string;
  title: string;
  doc_type: string;
  score: number;
  content_preview: string;
}

export interface ChatChoice {
  index: number;
  message?: ChatMessage;
  delta?: Partial<ChatMessage>;
  finish_reason?: string | null;
  [key: string]: JsonValue | ChatMessage | Partial<ChatMessage> | undefined;
}

export interface ChatResponse {
  id: string;
  object: "chat.completion";
  created: number;
  model: string;
  choices: ChatChoice[];
  usage?: Record<string, number> | null;
  session_id?: string | null;
  trace_id?: string | null;
  tool_calls: ToolCallInfo[];
  rag_sources: RagSourceInfo[];
}

export type DocumentType = "policy" | "sop" | "city_guide" | "other";

export interface DocumentRecord {
  doc_id: string;
  title: string;
  doc_type: DocumentType;
  content: string;
  created_at: string;
  vector_dim?: number | null;
  metadata: Record<string, JsonValue>;
}

export interface DocumentListResponse {
  documents: DocumentRecord[];
}

export interface DocumentIngestRequest {
  title: string;
  content: string;
  doc_type?: DocumentType;
  metadata?: Record<string, JsonValue>;
}

export interface DocumentIngestResponse {
  doc_id: string;
  collection: string;
  inserted_at: string;
  vector_dim?: number | null;
}

export interface DocumentSearchResponse {
  query: string;
  results: JsonValue[];
}

export interface DeleteDocumentResponse {
  deleted: boolean;
}

export interface TraceEventInfo {
  type: string;
  name?: string | null;
  status: "success" | "failed" | "skipped";
  duration_ms?: number | null;
  summary?: string | null;
  arguments: Record<string, JsonValue>;
  output_preview?: string | null;
  error?: string | null;
}

export interface TraceDetail {
  trace_id: string;
  session_id?: string | null;
  started_at?: string | null;
  ended_at?: string | null;
  status: "success" | "failed" | "running";
  events: TraceEventInfo[];
  usage: Record<string, number>;
  error?: string | null;
}

export interface SystemStatus {
  app: Record<string, JsonValue>;
  llm: Record<string, JsonValue>;
  embedding: Record<string, JsonValue>;
  dependencies: Record<string, boolean>;
  milvus: Record<string, JsonValue>;
}
