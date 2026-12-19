// Responsibility: Ask Yearlyy page.
import type { Metadata } from "next";
import { ChatInterface } from "@/components/chat/chat-interface";

export const metadata: Metadata = { title: "Ask Yearlyy" };

export default function ChatPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-title font-semibold">Ask Yearlyy</h1>
        <p className="mt-3 text-lg text-dark/75">Ask questions about your year.</p>
      </div>
      <ChatInterface />
    </div>
  );
}
