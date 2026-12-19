// Responsibility: explains what asking a question sends to the AI provider and asks for agreement.
// Update CHAT_CONSENT_VERSION in lib/constants.ts whenever this wording changes.
import { Card } from "@/components/ui/card";

export function ChatNotice({ isAccepted, onChange }: { isAccepted: boolean; onChange: (isAccepted: boolean) => void }) {
  return (
    <Card>
      <h2 className="text-xl font-semibold tracking-tight">Before you ask</h2>
      <p className="mt-2 max-w-2xl">
        Each question is sent to Google Gemini with your last two questions and answers in the conversation,
        and up to 100 of your entries that match. We hide emails,
        phone numbers, ID numbers and the names we recognise, but some details may be missed. On Google’s free
        plan, this content may be used to improve its products. Questions and answers are saved in this project.
      </p>
      <label className="mt-5 flex max-w-2xl cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={isAccepted}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-dark"
        />
        <span className="font-medium">
          I agree to send my questions and matching entries to Google Gemini to get answers.
        </span>
      </label>
    </Card>
  );
}
