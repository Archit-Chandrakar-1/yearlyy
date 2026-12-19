"use client";
// Responsibility: chat state, message list and question input.
import { ChatMessage } from "@/components/chat/chat-message";
import { SuggestedQuestions } from "@/components/chat/suggested-questions";

export function ChatInterface() {
  return (
    <div className="space-y-6">
      <ChatMessage />
      <SuggestedQuestions />
    </div>
  );
}
