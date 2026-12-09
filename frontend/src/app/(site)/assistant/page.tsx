"use client";

import AgentConversations from "@/components/AgentConversations";
import ProtectedPage from "@/components/ProtectedPage";

export default function AssistantPage() {
  return (
    <ProtectedPage roles={["User", "Admin"]}>
      <AgentConversations />
    </ProtectedPage>
  );
}
