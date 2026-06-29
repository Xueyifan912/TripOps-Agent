import { Activity, AlertTriangle, CheckCircle2, Clock, MinusCircle, XCircle } from "lucide-react";

export type StatusBadgeStatus =
  | "success"
  | "failed"
  | "skipped"
  | "running"
  | "ok"
  | "degraded"
  | "unknown";

interface StatusBadgeProps {
  status: StatusBadgeStatus;
}

const statusStyles: Record<StatusBadgeStatus, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  failed: "border-red-200 bg-red-50 text-red-700",
  skipped: "border-slate-200 bg-slate-100 text-slate-600",
  running: "border-sky-200 bg-sky-50 text-sky-700",
  ok: "border-emerald-200 bg-emerald-50 text-emerald-700",
  degraded: "border-amber-200 bg-amber-50 text-amber-700",
  unknown: "border-slate-200 bg-slate-50 text-slate-600",
};

const statusIcons = {
  success: CheckCircle2,
  failed: XCircle,
  skipped: MinusCircle,
  running: Clock,
  ok: CheckCircle2,
  degraded: AlertTriangle,
  unknown: Activity,
} satisfies Record<StatusBadgeStatus, typeof Activity>;

export default function StatusBadge({ status }: StatusBadgeProps) {
  const Icon = statusIcons[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${statusStyles[status]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="capitalize">{status}</span>
    </span>
  );
}
