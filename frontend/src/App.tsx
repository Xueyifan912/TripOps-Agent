import { useState } from "react";

import Shell, { type PageKey } from "./components/Shell";
import ChatConsole, {
  createInitialChatConsoleState,
  type ChatConsoleState,
} from "./pages/ChatConsole";
import KnowledgeBase from "./pages/KnowledgeBase";
import SystemHealth from "./pages/SystemHealth";
import ToolTrace from "./pages/ToolTrace";

export default function App() {
  const [page, setPage] = useState<PageKey>("chat");
  const [selectedTraceId, setSelectedTraceId] = useState<string | undefined>();
  const [chatState, setChatState] = useState<ChatConsoleState>(createInitialChatConsoleState);

  function handleTraceSelected(traceId: string) {
    setSelectedTraceId(traceId);
    setPage("trace");
  }

  return (
    <Shell page={page} onPageChange={setPage}>
      {page === "chat" ? (
        <ChatConsole
          state={chatState}
          onStateChange={setChatState}
          onTraceSelected={handleTraceSelected}
        />
      ) : null}
      {page === "trace" ? <ToolTrace traceId={selectedTraceId} /> : null}
      {page === "knowledge" ? <KnowledgeBase /> : null}
      {page === "health" ? <SystemHealth /> : null}
    </Shell>
  );
}
