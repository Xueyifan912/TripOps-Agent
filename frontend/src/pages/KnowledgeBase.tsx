import { Database, RefreshCw, Search, Trash2, UploadCloud } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { deleteDocument, ingestDocument, listDocuments, searchDocuments } from "../lib/api";
import type { DocumentRecord, DocumentType, JsonValue } from "../lib/types";

const docTypes: DocumentType[] = ["policy", "sop", "city_guide", "other"];

function stringifyResult(result: JsonValue) {
  if (typeof result === "string") {
    return result;
  }
  return JSON.stringify(result, null, 2);
}

export default function KnowledgeBase() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState<DocumentType>("policy");
  const [content, setContent] = useState("");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<JsonValue[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshDocuments() {
    setError(null);
    setIsLoading(true);
    try {
      const response = await listDocuments();
      setDocuments(response.documents);
      setSelectedDocId((current) => {
        if (current && response.documents.some((doc) => doc.doc_id === current)) {
          return current;
        }
        return response.documents[0]?.doc_id ?? null;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to load documents.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void refreshDocuments();
  }, []);

  const selectedDocument = useMemo(
    () => documents.find((doc) => doc.doc_id === selectedDocId) ?? null,
    [documents, selectedDocId],
  );

  async function handleIngest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !content.trim() || isSaving) {
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const response = await ingestDocument({
        title: title.trim(),
        doc_type: docType,
        content: content.trim(),
      });
      setTitle("");
      setContent("");
      await refreshDocuments();
      setSelectedDocId(response.doc_id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to ingest document.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || isSearching) {
      return;
    }

    setIsSearching(true);
    setSearchResults([]);
    setError(null);
    try {
      const response = await searchDocuments(trimmed);
      setSearchResults(response.results);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Search failed.");
    } finally {
      setIsSearching(false);
    }
  }

  async function handleDelete(docId: string) {
    setError(null);
    try {
      await deleteDocument(docId);
      await refreshDocuments();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-slate-950">Knowledge Base</h1>
          <p className="mt-1 text-sm text-slate-600">Plain-text policy, SOP, and city guide documents.</p>
        </div>
        <button
          type="button"
          onClick={() => void refreshDocuments()}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-sky-300"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </header>

      {error ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(320px,0.8fr)_minmax(0,1.2fr)]">
        <section className="rounded-md border border-slate-200 bg-white p-4">
          <div className="mb-4 flex items-center gap-2">
            <UploadCloud className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-950">Ingest Document</h2>
          </div>
          <form onSubmit={handleIngest} className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Title</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Document Type</span>
              <select
                value={docType}
                onChange={(event) => setDocType(event.target.value as DocumentType)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              >
                {docTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Content</span>
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                rows={10}
                className="w-full resize-y rounded-md border border-slate-300 px-3 py-2 text-sm leading-6 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              />
            </label>
            <button
              type="submit"
              disabled={isSaving || !title.trim() || !content.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              {isSaving ? "Ingesting" : "Ingest"}
            </button>
          </form>
        </section>

        <div className="space-y-5">
          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="mb-4 flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-950">Search</h2>
            </div>
            <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                placeholder="Search documents"
              />
              <button
                type="submit"
                disabled={isSearching || !query.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                {isSearching ? "Searching" : "Search"}
              </button>
            </form>
            <div className="mt-4 space-y-3">
              {searchResults.length > 0 ? (
                searchResults.map((result, index) => (
                  <pre
                    key={index}
                    className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-800"
                  >
                    {stringifyResult(result)}
                  </pre>
                ))
              ) : (
                <p className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-sm text-slate-600">
                  No search results.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="mb-4 flex items-center gap-2">
              <Database className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-950">Documents</h2>
            </div>
            {isLoading ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-8 text-center text-sm text-slate-600">
                Loading documents.
              </div>
            ) : documents.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-8 text-center text-sm text-slate-600">
                No documents.
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-[minmax(240px,0.75fr)_minmax(0,1fr)]">
                <div className="space-y-2">
                  {documents.map((doc) => (
                    <button
                      key={doc.doc_id}
                      type="button"
                      onClick={() => setSelectedDocId(doc.doc_id)}
                      className={`w-full rounded-md border px-3 py-2 text-left transition focus:outline-none focus:ring-2 focus:ring-sky-200 ${
                        selectedDocId === doc.doc_id
                          ? "border-sky-300 bg-sky-50"
                          : "border-slate-200 bg-slate-50 hover:border-slate-300"
                      }`}
                    >
                      <span className="block break-words text-sm font-medium text-slate-950">{doc.title}</span>
                      <span className="mt-1 block text-xs text-slate-500">{doc.doc_type}</span>
                    </button>
                  ))}
                </div>
                <div className="min-w-0 rounded-md border border-slate-200 bg-slate-50 p-3">
                  {selectedDocument ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="break-words text-sm font-semibold text-slate-950">
                            {selectedDocument.title}
                          </h3>
                          <p className="mt-1 break-all text-xs text-slate-500">{selectedDocument.doc_id}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDelete(selectedDocument.doc_id)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 transition hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-200"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                      <dl className="grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
                        <div>
                          <dt className="font-medium text-slate-500">Created</dt>
                          <dd className="break-words">{selectedDocument.created_at}</dd>
                        </div>
                        <div>
                          <dt className="font-medium text-slate-500">Vector Dim</dt>
                          <dd>{selectedDocument.vector_dim ?? "n/a"}</dd>
                        </div>
                      </dl>
                      <p className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-800">
                        {selectedDocument.content}
                      </p>
                    </div>
                  ) : (
                    <p className="py-8 text-center text-sm text-slate-600">No document selected.</p>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
