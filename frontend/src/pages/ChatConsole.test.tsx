import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import ChatConsole, {
  createInitialChatConsoleState,
  getLatestTraceStatus,
  type ChatConsoleState,
} from "./ChatConsole";

const completedResponse = {
  id: "chatcmpl-test",
  object: "chat.completion" as const,
  created: 1,
  model: "qwen-plus",
  choices: [{ index: 0, message: { role: "assistant" as const, content: "done" } }],
  usage: null,
  session_id: null,
  trace_id: "trace_123",
  tool_calls: [],
  rag_sources: [],
};

test("completed chat response reports the latest trace as success", () => {
  const state: ChatConsoleState = {
    ...createInitialChatConsoleState(),
    latestResponse: completedResponse,
    isSending: false,
  };

  assert.equal(getLatestTraceStatus(state), "success");

  const html = renderToStaticMarkup(
    <ChatConsole
      state={state}
      onStateChange={() => undefined}
      onTraceSelected={() => undefined}
    />,
  );

  assert.match(html, /success/);
  assert.doesNotMatch(html, /running/);
});

test("chat state can be owned outside the page so navigation does not reset messages", () => {
  const state: ChatConsoleState = {
    ...createInitialChatConsoleState(),
    messages: [
      { role: "user", content: "plan trip" },
      { role: "assistant", content: "done" },
    ],
    latestResponse: completedResponse,
  };

  const html = renderToStaticMarkup(
    <ChatConsole
      state={state}
      onStateChange={() => undefined}
      onTraceSelected={() => undefined}
    />,
  );

  assert.match(html, /plan trip/);
  assert.match(html, /done/);
});
