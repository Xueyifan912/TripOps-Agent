import {
  Activity,
  BotMessageSquare,
  Database,
  GitBranch,
  PanelLeftClose,
} from "lucide-react";
import type { ReactNode } from "react";

export type PageKey = "chat" | "trace" | "knowledge" | "health";

interface ShellProps {
  page: PageKey;
  onPageChange: (page: PageKey) => void;
  children: ReactNode;
}

const navItems = [
  { key: "chat", label: "Chat Console", icon: BotMessageSquare },
  { key: "trace", label: "Tool Trace", icon: GitBranch },
  { key: "knowledge", label: "Knowledge Base", icon: Database },
  { key: "health", label: "System Health", icon: Activity },
] satisfies Array<{ key: PageKey; label: string; icon: typeof Activity }>;

export default function Shell({ page, onPageChange, children }: ShellProps) {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-950 lg:flex">
      <aside className="border-b border-slate-800 bg-slate-950 text-slate-100 lg:fixed lg:inset-y-0 lg:left-0 lg:w-[260px] lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col">
          <div className="border-b border-slate-800 px-5 py-5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-indigo-500 text-white">
                <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">TravelPilot Agent</p>
                <p className="truncate text-xs text-slate-400">Business Travel AI</p>
              </div>
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto px-3 py-3 lg:flex-col lg:overflow-visible">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.key === page;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onPageChange(item.key)}
                  className={`flex min-w-max items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-sky-300 lg:min-w-0 ${
                    active
                      ? "bg-slate-800 text-white"
                      : "text-slate-300 hover:bg-slate-900 hover:text-white"
                  }`}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto hidden border-t border-slate-800 px-5 py-4 text-xs text-slate-500 lg:block">
            RAG + Tools + Trace
          </div>
        </div>
      </aside>

      <main className="min-h-screen flex-1 lg:pl-[260px]">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
