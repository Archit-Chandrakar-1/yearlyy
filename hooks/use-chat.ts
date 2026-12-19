"use client";
// Responsibility: loads saved conversations, switches between them and sends questions, one at a time.
import { useCallback, useEffect, useState } from "react";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import { CHAT_CONSENT_VERSION } from "@/lib/constants";
import type { AsyncState, ChatConversation, ChatHistory, ChatMessage, ChatScope } from "@/lib/types";

/** `undefined` means a new conversation that has no messages yet. */
type ActiveId = ChatConversation["id"] | undefined;

export function useChat(projectId: string, scope: ChatScope) {
  const [state, setState] = useState<AsyncState<ChatHistory>>({ status: "loading" });
  const [activeId, setActiveId] = useState<ActiveId>(undefined);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<ChatHistory>(`/api/chat/${projectId}?scope=${scope}`);
      setState({ status: "success", data });
      setActiveId(data.conversations[0]?.id);
    } catch (failure) {
      setState({ status: "error", error: toErrorDetails(failure) });
    }
  }, [projectId, scope]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const conversations = state.status === "success" ? state.data.conversations : [];
  const messages = conversations.find(({ id }) => id === activeId)?.messages ?? [];

  function open(id: ActiveId) {
    setActiveId(id);
    setError(null);
  }

  /** Returns false if the question could not be answered, so the caller can keep its text. */
  async function ask(question: string): Promise<boolean> {
    if (pendingQuestion || state.status !== "success") return false;
    setPendingQuestion(question);
    setError(null);
    try {
      const reply = await apiRequest<{ conversationId: string; messages: ChatMessage[] }>("/api/chat", {
        method: "POST",
        body: {
          projectId,
          question,
          scope,
          conversationId: activeId ?? undefined,
          // The page only allows asking once the notice has been accepted.
          consentVersion: CHAT_CONSENT_VERSION,
        },
      });
      const earlier = conversations.find(({ id }) => id === reply.conversationId)?.messages ?? [];
      setState({
        status: "success",
        data: {
          hasConsent: true,
          conversations: [
            { id: reply.conversationId, messages: [...earlier, ...reply.messages] },
            ...conversations.filter(({ id }) => id !== reply.conversationId),
          ],
        },
      });
      setActiveId(reply.conversationId);
      return true;
    } catch (failure) {
      setError(toErrorDetails(failure).message);
      return false;
    } finally {
      setPendingQuestion(null);
    }
  }

  return { state, reload, conversations, messages, activeId, open, ask, pendingQuestion, error };
}
