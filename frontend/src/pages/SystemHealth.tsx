import { Activity, RefreshCw, Server, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import StatusBadge, { type StatusBadgeStatus } from "../components/StatusBadge";
import { getSystemStatus } from "../lib/api";
import type { JsonValue, SystemStatus } from "../lib/types";

const sensitivePattern = /(api[_-]?key|secret|token|password|credential|authorization|bearer|private[_-]?key)/i;
const openAiKeyPattern = /^sk-[A-Za-z0-9_-]{16,}$/;
const bearerTokenPattern = /^Bearer\s+\S{8,}$/i;
const jwtPattern = /^[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/;
const tokenCharacterPattern = /^[A-Za-z0-9_+/=-]+$/;

function looksLikeUrlOrHostname(value: string) {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    return true;
  }
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{2,5})?$/i.test(value);
}

function shannonEntropy(value: string) {
  const counts = new Map<string, number>();
  for (const char of value) {
    counts.set(char, (counts.get(char) ?? 0) + 1);
  }
  return Array.from(counts.values()).reduce((entropy, count) => {
    const probability = count / value.length;
    return entropy - probability * Math.log2(probability);
  }, 0);
}

function looksLikeSecretValue(value: string) {
  const trimmed = value.trim();
  if (openAiKeyPattern.test(trimmed) || bearerTokenPattern.test(trimmed) || jwtPattern.test(trimmed)) {
    return true;
  }
  if (trimmed.length < 32 || looksLikeUrlOrHostname(trimmed) || !tokenCharacterPattern.test(trimmed)) {
    return false;
  }
  const hasLetter = /[A-Za-z]/.test(trimmed);
  const hasDigit = /\d/.test(trimmed);
  return hasLetter && hasDigit && shannonEntropy(trimmed) >= 3.5;
}

function sanitizeValue(key: string, value: JsonValue): JsonValue | string {
  if (sensitivePattern.test(key)) {
    return "[hidden]";
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => sanitizeValue(String(index), item));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([childKey, childValue]) => [childKey, sanitizeValue(childKey, childValue)]),
    );
  }
  if (typeof value === "string" && (sensitivePattern.test(value) || looksLikeSecretValue(value))) {
    return "[hidden]";
  }
  return value;
}

function displayValue(value: JsonValue | string) {
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (value === null || value === undefined) {
    return "n/a";
  }
  if (typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }
  return String(value);
}

function statusFromValue(value: JsonValue | undefined): StatusBadgeStatus {
  if (typeof value === "boolean") {
    return value ? "ok" : "degraded";
  }
  if (typeof value === "string") {
    const normalized = value.toLowerCase();
    if (["ok", "healthy", "connected", "ready", "success"].includes(normalized)) {
      return "ok";
    }
    if (["degraded", "unhealthy", "failed", "error", "missing"].includes(normalized)) {
      return "degraded";
    }
  }
  return "unknown";
}

function KeyValuePanel({
  title,
  icon: Icon,
  data,
}: {
  title: string;
  icon: typeof Activity;
  data: Record<string, JsonValue>;
}) {
  const entries = Object.entries(data).filter(([key]) => !sensitivePattern.test(key));

  return (
    <section className="rounded-md border border-slate-200 bg-white p-4">
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-slate-950">{title}</h2>
      </div>
      {entries.length > 0 ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          {entries.map(([key, value]) => (
            <div key={key} className="min-w-0 rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt className="break-words text-xs font-medium text-slate-500">{key}</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">
                {displayValue(sanitizeValue(key, value))}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-sm text-slate-600">
          No public fields.
        </p>
      )}
    </section>
  );
}

export default function SystemHealth() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadStatus() {
    setIsLoading(true);
    setError(null);
    try {
      setStatus(await getSystemStatus());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to load system status.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus();
  }, []);

  const dependencyEntries = useMemo(() => Object.entries(status?.dependencies ?? {}), [status]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-slate-950">System Health</h1>
          <p className="mt-1 text-sm text-slate-600">Runtime dependencies and model configuration.</p>
        </div>
        <button
          type="button"
          onClick={() => void loadStatus()}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-sky-300"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </header>

      {error ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      {isLoading ? (
        <div className="rounded-md border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-600">
          Loading system status.
        </div>
      ) : status ? (
        <div className="space-y-5">
          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="mb-4 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-950">Dependencies</h2>
            </div>
            {dependencyEntries.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {dependencyEntries.map(([name, ok]) => (
                  <div key={name} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="break-words text-sm font-medium text-slate-950">{name}</p>
                      <StatusBadge status={ok ? "ok" : "degraded"} />
                    </div>
                    <p className="text-xs text-slate-500">{ok ? "available" : "unavailable"}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-sm text-slate-600">
                No dependencies reported.
              </p>
            )}
          </section>

          <div className="grid gap-5 xl:grid-cols-2">
            <KeyValuePanel title="LLM" icon={Server} data={status.llm} />
            <KeyValuePanel title="Embedding" icon={Activity} data={status.embedding} />
            <section className="rounded-md border border-slate-200 bg-white p-4">
              <div className="mb-4 flex items-center gap-2">
                <Server className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-950">Milvus</h2>
              </div>
              <div className="mb-3">
                <StatusBadge status={statusFromValue(status.milvus.status)} />
              </div>
              <dl className="grid gap-3 sm:grid-cols-2">
                {Object.entries(status.milvus)
                  .filter(([key]) => !sensitivePattern.test(key))
                  .map(([key, value]) => (
                    <div key={key} className="min-w-0 rounded-md border border-slate-200 bg-slate-50 p-3">
                      <dt className="break-words text-xs font-medium text-slate-500">{key}</dt>
                      <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">
                        {displayValue(sanitizeValue(key, value))}
                      </dd>
                    </div>
                  ))}
              </dl>
            </section>
            <KeyValuePanel title="App" icon={Activity} data={status.app} />
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-600">
          No system status.
        </div>
      )}
    </div>
  );
}
