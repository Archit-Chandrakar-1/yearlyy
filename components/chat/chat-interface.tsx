"use client";
// Responsibility: conversations, question form and states, for a whole project or only its career data.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Answer, Question } from "@/components/chat/chat-message";
import { ChatNotice } from "@/components/chat/chat-notice";
import { ConversationPicker } from "@/components/chat/conversation-picker";
import { SuggestedQuestions } from "@/components/chat/suggested-questions";
import { EvidenceDrawer } from "@/components/dashboard/evidence-drawer";
import { ProjectGate } from "@/components/project/project-gate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorNotice } from "@/components/ui/error-notice";
import { LoadingBlock } from "@/components/ui/loading-block";
import { Progress } from "@/components/ui/progress";
import { useChat } from "@/hooks/use-chat";
import { MAX_QUESTION_LENGTH } from "@/lib/constants";
import { getStarterQuestions } from "@/lib/starter-questions";
import type { ChatScope, SourcedEvidence } from "@/lib/types";

interface ConversationProps {
  chat: ReturnType<typeof useChat>;
  hasConsent: boolean;
  starterQuestions: string[];
  /** Scrolls to the latest question when the page opens, not only after asking. */
  opensAtLatest: boolean;
}

function Conversation({ chat, hasConsent, starterQuestions, opensAtLatest }: ConversationProps) {
  const { conversations, messages, activeId, open, ask, pendingQuestion, error } = chat;
  const [draft, setDraft] = useState("");
  const [isAccepted, setIsAccepted] = useState(false);
  const [evidence, setEvidence] = useState<SourcedEvidence[] | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const latestRef = useRef<HTMLLIElement>(null);
  const shouldScroll = useRef(opensAtLatest);

  const isBusy = pendingQuestion !== null;
  const canAsk = (hasConsent || isAccepted) && !isBusy;
  const lastQuestionIndex = messages.findLastIndex((message) => !message.answer);
  const latestAnswer = messages.at(-1)?.answer;

  // Bring the newest question to the top, so its answer is read from the beginning.
  useEffect(() => {
    if (shouldScroll.current) latestRef.current?.scrollIntoView({ block: "start" });
  }, [messages.length, pendingQuestion]);

  async function submit(question: string) {
    const text = question.trim();
    if (!canAsk || text.length < 3) return;
    setDraft("");
    shouldScroll.current = true;
    // The button just pressed may disappear, so keep keyboard focus somewhere useful.
    inputRef.current?.focus({ preventScroll: true });
    if (!(await ask(text))) setDraft(text);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit(draft);
    }
  }

  return (
    <div className="space-y-8">
      <ConversationPicker conversations={conversations} activeId={activeId} isBusy={isBusy} onOpen={open} />

      {messages.length > 0 && (
        <ol aria-label="Conversation" className="space-y-8">
          {messages.map((message, index) => (
            <li
              key={message.id}
              ref={index === lastQuestionIndex && !isBusy ? latestRef : undefined}
              className="scroll-mt-6"
            >
              {message.answer ? (
                <Answer
                  text={message.content}
                  answer={message.answer}
                  onShowEvidence={() => setEvidence(message.answer!.evidence)}
                />
              ) : (
                <Question text={message.content} />
              )}
            </li>
          ))}
        </ol>
      )}

      {pendingQuestion && (
        <ol className="space-y-8">
          <li ref={latestRef} className="scroll-mt-6">
            <Question text={pendingQuestion} />
          </li>
          <li>
            <Card className="space-y-4">
              <p>Looking through your entries…</p>
              <Progress label="Finding an answer" />
            </Card>
          </li>
        </ol>
      )}
      <p role="status" className="sr-only">
        {isBusy ? "Looking through your entries" : latestAnswer ? "Answer ready" : ""}
      </p>

      {!hasConsent && !isBusy && <ChatNotice isAccepted={isAccepted} onChange={setIsAccepted} />}
      {error && <ErrorNotice message={error} />}

      {!isBusy && messages.length === 0 && (
        <SuggestedQuestions
          label="Questions to start with"
          questions={starterQuestions}
          isDisabled={!canAsk}
          onSelect={submit}
        />
      )}
      {!isBusy && latestAnswer && latestAnswer.followUpQuestions.length > 0 && (
        <SuggestedQuestions
          label="You could also ask"
          questions={latestAnswer.followUpQuestions}
          isDisabled={!canAsk}
          onSelect={submit}
        />
      )}

      <p id="question-help" className="text-sm text-dark/75">
        {hasConsent || isAccepted
          ? "Answers use only selected entries from this project, and can be wrong. Check the sources."
          : "Agree to the notice above to ask a question."}
      </p>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit(draft);
        }}
        className="sticky bottom-3 !mt-3 rounded-card border border-dark/25 bg-light p-4"
      >
        <label htmlFor="question" className="text-sm font-medium">
          Your question
        </label>
        <div className="mt-2 flex items-center gap-3">
          <textarea
            id="question"
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            maxLength={MAX_QUESTION_LENGTH}
            aria-describedby="question-help"
            className="max-h-32 min-w-0 flex-1 resize-none rounded-2xl border border-dark/50 bg-light px-4 py-3 [field-sizing:content]"
          />
          <Button type="submit" disabled={!canAsk || draft.trim().length < 3} className="!px-5 sm:!px-7">
            {isBusy ? "Asking…" : "Ask"}
          </Button>
        </div>
      </form>

      {evidence && <EvidenceDrawer title="Supporting entries" evidence={evidence} onClose={() => setEvidence(null)} />}
    </div>
  );
}

interface ChatProps {
  projectId: string;
  scope: ChatScope;
  starterQuestions: string[];
}

export function Chat({ projectId, scope, starterQuestions }: ChatProps) {
  const chat = useChat(projectId, scope);
  const { state, reload } = chat;

  if (state.status === "error") return <ErrorNotice message={state.error.message} onRetry={reload} />;
  if (state.status !== "success") return <LoadingBlock label="Loading your questions" />;
  return (
    <Conversation
      chat={chat}
      hasConsent={state.data.hasConsent}
      starterQuestions={starterQuestions}
      opensAtLatest={scope === "year"}
    />
  );
}

export function ChatInterface() {
  return (
    <ProjectGate>
      {({ project, dataSources }) =>
        dataSources.length === 0 ? (
          <EmptyState
            title="There’s nothing to ask about yet"
            message="Upload some of your year first, then you can ask questions about it."
            action={{ href: `/project/${project.id}/upload`, label: "Upload data" }}
          />
        ) : (
          <Chat
            projectId={project.id}
            scope="year"
            starterQuestions={getStarterQuestions(dataSources.map((source) => source.kind))}
          />
        )
      }
    </ProjectGate>
  );
}
