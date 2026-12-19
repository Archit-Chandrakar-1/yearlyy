"use client";
// Responsibility: opens an earlier conversation or starts a new one.
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { ChatConversation } from "@/lib/types";

const NEW = "new";
const EARLIER = "earlier";
const MAX_TITLE = 60;

const toKey = (id: string | null | undefined) => (id === undefined ? NEW : (id ?? EARLIER));
const getTitle = ({ messages }: ChatConversation) => {
  const question = messages[0]?.content ?? "Conversation";
  return question.length > MAX_TITLE ? `${question.slice(0, MAX_TITLE)}…` : question;
};

interface ConversationPickerProps {
  conversations: ChatConversation[];
  activeId: string | null | undefined;
  isBusy: boolean;
  onOpen: (id: string | null | undefined) => void;
}

export function ConversationPicker({ conversations, activeId, isBusy, onOpen }: ConversationPickerProps) {
  if (conversations.length === 0) return null;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-0 max-w-md flex-1 basis-64">
        <label htmlFor="conversation" className="mb-2 block text-sm font-medium">
          Conversation
        </label>
        <Select
          id="conversation"
          value={toKey(activeId)}
          disabled={isBusy}
          onChange={({ target }) =>
            onOpen(target.value === NEW ? undefined : target.value === EARLIER ? null : target.value)
          }
        >
          {activeId === undefined && <option value={NEW}>New conversation</option>}
          {conversations.map((conversation) => (
            <option key={toKey(conversation.id)} value={toKey(conversation.id)}>
              {getTitle(conversation)}
            </option>
          ))}
        </Select>
      </div>
      <Button variant="secondary" disabled={isBusy || activeId === undefined} onClick={() => onOpen(undefined)}>
        Start new conversation
      </Button>
    </div>
  );
}
