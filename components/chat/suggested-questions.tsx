"use client";
// Responsibility: a labelled list of questions the user can ask with one click.
import { secondaryButtonStyles } from "@/components/ui/button";

interface SuggestedQuestionsProps {
  label: string;
  questions: string[];
  isDisabled: boolean;
  onSelect: (question: string) => void;
}

export function SuggestedQuestions({ label, questions, isDisabled, onSelect }: SuggestedQuestionsProps) {
  return (
    <section aria-label={label}>
      <h3 className="text-sm font-semibold">{label}</h3>
      <ul className="mt-3 flex flex-wrap gap-3">
        {questions.map((question) => (
          <li key={question}>
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => onSelect(question)}
              className={`${secondaryButtonStyles} !px-5 !py-2.5 text-left`}
            >
              {question}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
