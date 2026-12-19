// Responsibility: ask-your-year chat page.
import type { Metadata } from "next";
import { ChatInterface } from "@/components/chat/chat-interface";

export const metadata: Metadata = { title: "Ask yearlyy" };

export default function ChatPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Ask your year</h1>
      <ChatInterface />
    </div>
  );
}
