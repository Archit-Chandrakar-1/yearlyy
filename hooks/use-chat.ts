"use client";
// Responsibility: loads the saved conversation and sends questions, one at a time.
import { useCallback, useEffect, useState } from "react";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import { CHAT_CONSENT_VERSION } from "@/lib/constants";
import type { AsyncState, ChatHistory, ChatMessage } from "@/lib/types";

export function useChat(projectId: string) {
  const [state, setState] = useState<AsyncState<ChatHistory>>({ status: "loading" });
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<ChatHistory>(`/api/chat/${projectId}`, { projectId });
      setState({ status: "success", data });
    } catch (failure) {
      setState({ status: "error", error: toErrorDetails(failure) });
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Returns false if the question could not be answered, so the caller can keep its text. */
  async function ask(question: string): Promise<boolean> {
    if (pendingQuestion || state.status !== "success") return false;
    setPendingQuestion(question);
    setError(null);
    try {
      const { messages } = await apiRequest<{ messages: ChatMessage[] }>("/api/chat", {
        method: "POST",
        projectId,
        // The page only allows asking once the notice has been accepted.
        body: { projectId, question, consentVersion: CHAT_CONSENT_VERSION },
      });
      setState((current) =>
        current.status === "success"
          ? { status: "success", data: { messages: [...current.data.messages, ...messages], hasConsent: true } }
          : current,
      );
      return true;
    } catch (failure) {
      setError(toErrorDetails(failure).message);
      return false;
    } finally {
      setPendingQuestion(null);
    }
  }

  return { state, reload, ask, pendingQuestion, error };
}
