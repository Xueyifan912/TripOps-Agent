import { GitBranch, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import TraceTimeline from "../components/TraceTimeline";
import StatusBadge from "../components/StatusBadge";
import { getTrace } from "../lib/api";
import type { TraceDetail } from "../lib/types";

interface ToolTraceProps {
  traceId?: string;
}

export default function ToolTrace({ traceId }: ToolTraceProps) {
  const [trace, setTrace] = useState<TraceDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  async function loadTrace(id: string) {
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    setIsLoading(true);
    setError(null);
    try {
      const nextTrace = await getTrace(id);
      if (seq === requestSeq.current) {
        setTrace(nextTrace);
      }
    } catch (caught) {
      if (seq === requestSeq.current) {
        setError(caught instanceof Error ? caught.message : "Failed to load trace.");
        setTrace(null);
      }
    } finally {
      if (seq === requestSeq.current) {
        setIsLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!traceId) {
      requestSeq.current += 1;
      setTrace(null);
      setError(null);
      setIsLoading(false);
      return;
    }
    void loadTrace(traceId);
  }, [traceId]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-slate-950">Tool Trace</h1>
          <p className="mt-1 text-sm text-slate-600">Ordered execution timeline for selected agent trace.</p>
        </div>
        {traceId ? (
          <button
            type="button"
            onClick={() => void loadTrace(traceId)}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-sky-300"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>
        ) : null}
      </header>

      {!traceId ? (
        <section className="rounded-md border border-dashed border-slate-300 bg-white px-4 py-14 text-center">
          <GitBranch className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-700">No trace selected.</p>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Trace ID</p>
                <p className="mt-1 break-all text-sm font-semibold text-slate-950">{traceId}</p>
              </div>
              {trace ? <StatusBadge status={trace.status} /> : null}
            </div>
            {trace ? (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-xs font-medium text-slate-500">Session</dt>
                  <dd className="mt-1 break-all text-slate-800">{trace.session_id ?? "n/a"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Started</dt>
                  <dd className="mt-1 break-words text-slate-800">{trace.started_at ?? "n/a"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Ended</dt>
                  <dd className="mt-1 break-words text-slate-800">{trace.ended_at ?? "n/a"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Events</dt>
                  <dd className="mt-1 text-slate-800">{trace.events.length}</dd>
                </div>
              </dl>
            ) : null}
          </div>

          {error ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          {isLoading ? (
            <div className="rounded-md border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-600">
              Loading trace.
            </div>
          ) : trace ? (
            <TraceTimeline events={trace.events} />
          ) : null}
        </section>
      )}
    </div>
  );
}
