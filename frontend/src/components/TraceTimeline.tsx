import { Braces, Timer } from "lucide-react";

import type { TraceEventInfo } from "../lib/types";
import StatusBadge from "./StatusBadge";

interface TraceTimelineProps {
  events: TraceEventInfo[];
}

function formatJson(value: unknown) {
  if (value === undefined || value === null) {
    return "";
  }
  return JSON.stringify(value, null, 2);
}

export default function TraceTimeline({ events }: TraceTimelineProps) {
  if (events.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-600">
        No trace events recorded.
      </div>
    );
  }

  return (
    <ol className="space-y-3">
      {events.map((event, index) => (
        <li key={`${event.type}-${event.name ?? "event"}-${index}`} className="rounded-md border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                  {index + 1}
                </span>
                <p className="break-words text-sm font-semibold text-slate-950">
                  {event.name ?? event.type}
                </p>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {event.type}
                </span>
              </div>
              {event.summary ? (
                <p className="mt-2 max-w-4xl whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                  {event.summary}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <StatusBadge status={event.status} />
              {typeof event.duration_ms === "number" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                  {event.duration_ms} ms
                </span>
              ) : null}
            </div>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="min-w-0 rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Braces className="h-3.5 w-3.5" aria-hidden="true" />
                Arguments
              </div>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs leading-5 text-slate-800">
                {formatJson(event.arguments) || "{}"}
              </pre>
            </div>
            <div className="min-w-0 rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 text-xs font-semibold text-slate-600">Output Preview</div>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs leading-5 text-slate-800">
                {event.output_preview || event.error || "No output preview."}
              </pre>
            </div>
          </div>

          {event.error ? (
            <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {event.error}
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
