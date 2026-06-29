import { ArrowRight, Bot, FileSearch, Send, TerminalSquare, User } from "lucide-react";
import { FormEvent, type Dispatch, type SetStateAction } from "react";

import { sendChat } from "../lib/api";
import type { ChatMessage, ChatResponse } from "../lib/types";
import StatusBadge, { type StatusBadgeStatus } from "../components/StatusBadge";

interface ChatConsoleProps {
  state: ChatConsoleState;
  onStateChange: Dispatch<SetStateAction<ChatConsoleState>>;
  onTraceSelected: (traceId: string) => void;
}

const initialPrompt =
  "员工 E001，staff，2026-07-01 从北京到上海拜访客户，帮我规划一天差旅并检查差标。";

export interface ChatConsoleState {
  messages: ChatMessage[];
  prompt: string;
  latestResponse: ChatResponse | null;
  isSending: boolean;
  error: string | null;
}

export function createInitialChatConsoleState(): ChatConsoleState {
  return {
    messages: [],
    prompt: initialPrompt,
    latestResponse: null,
    isSending: false,
    error: null,
  };
}

export function getLatestTraceStatus(state: ChatConsoleState): StatusBadgeStatus {
  if (state.isSending) {
    return "running";
  }
  if (state.latestResponse?.trace_id) {
    return "success";
  }
  return "unknown";
}

export default function ChatConsole({ state, onStateChange, onTraceSelected }: ChatConsoleProps) {
  const { messages, prompt, latestResponse, isSending, error } = state;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || isSending) {
      return;
    }

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    onStateChange((previous) => ({
      ...previous,
      messages: nextMessages,
      prompt: "",
      latestResponse: null,
      isSending: true,
      error: null,
    }));

    try {
      const response = await sendChat({ messages: nextMessages });
      const assistantContent = response.choices[0]?.message?.content ?? "";
      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: assistantContent || "No assistant content returned.",
      };
      onStateChange((previous) => ({
        ...previous,
        messages: [...nextMessages, assistantMessage],
        latestResponse: response,
      }));
    } catch (caught) {
      onStateChange((previous) => ({
        ...previous,
        error: caught instanceof Error ? caught.message : "Chat request failed.",
        messages: nextMessages,
      }));
    } finally {
      onStateChange((previous) => ({
        ...previous,
        isSending: false,
      }));
    }
  }

  const toolCalls = latestResponse?.tool_calls ?? [];
  const ragSources = latestResponse?.rag_sources ?? [];
  const latestTraceStatus = getLatestTraceStatus(state);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-slate-950">Chat Console</h1>
          <p className="mt-1 text-sm text-slate-600">Agent responses with trace metadata and retrieval context.</p>
        </div>
        {latestResponse?.trace_id ? (
          <button
            type="button"
            onClick={() => onTraceSelected(latestResponse.trace_id!)}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400"
          >
            <TerminalSquare className="h-4 w-4" aria-hidden="true" />
            Open trace
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(340px,0.6fr)]">
        <section className="rounded-md border border-slate-200 bg-white">
          <div className="max-h-[62vh] min-h-[360px] space-y-4 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="flex h-full min-h-[320px] items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-600">
                Start with the prepared travel-policy prompt below.
              </div>
            ) : (
              messages.map((message, index) => {
                const isAssistant = message.role === "assistant";
                const Icon = isAssistant ? Bot : User;
                return (
                  <article key={`${message.role}-${index}`} className="flex gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                        isAssistant ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 text-xs font-semibold uppercase text-slate-500">
                        {message.role}
                      </div>
                      <div className="whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-800">
                        {message.content}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <form onSubmit={handleSubmit} className="border-t border-slate-200 p-4">
            {error ? (
              <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}
            <div className="flex flex-col gap-3 sm:flex-row">
              <textarea
                value={prompt}
                onChange={(event) =>
                  onStateChange((previous) => ({
                    ...previous,
                    prompt: event.target.value,
                  }))
                }
                rows={3}
                className="min-h-24 flex-1 resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-slate-950 outline-none transition placeholder:text-slate-500 focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                placeholder="Enter a travel planning request"
              />
              <button
                type="submit"
                disabled={isSending || !prompt.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {isSending ? "Sending" : "Send"}
              </button>
            </div>
          </form>
        </section>

        <aside className="space-y-5">
          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-950">Latest Trace</h2>
              <StatusBadge status={latestTraceStatus} />
            </div>
            {latestResponse?.trace_id ? (
              <button
                type="button"
                onClick={() => onTraceSelected(latestResponse.trace_id!)}
                className="w-full break-all rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm font-medium text-sky-700 transition hover:border-sky-300 hover:bg-sky-50 focus:outline-none focus:ring-2 focus:ring-sky-200"
              >
                {latestResponse.trace_id}
              </button>
            ) : (
              <p className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-sm text-slate-600">
                No trace yet.
              </p>
            )}
          </section>

          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <TerminalSquare className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-950">Tool Calls</h2>
            </div>
            {toolCalls.length > 0 ? (
              <div className="space-y-3">
                {toolCalls.map((tool) => (
                  <article key={tool.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="break-words text-sm font-medium text-slate-950">{tool.name}</p>
                      <StatusBadge status={tool.status} />
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
                      {tool.output_preview || tool.error || "No output preview."}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-sm text-slate-600">
                No tool calls.
              </p>
            )}
          </section>

          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-950">RAG Sources</h2>
            </div>
            {ragSources.length > 0 ? (
              <div className="space-y-3">
                {ragSources.map((source) => (
                  <article key={source.doc_id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="break-words text-sm font-medium text-slate-950">{source.title}</p>
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700">
                        {source.score.toFixed(3)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{source.doc_type}</p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
                      {source.content_preview}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-sm text-slate-600">
                No RAG sources.
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
