"use client";
// Responsibility: one question, or one answer with its facts, interpretation and limits.
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ChatAnswer } from "@/lib/types";

export function Question({ text }: { text: string }) {
  return (
    <div className="border-l-4 border-primary pl-5">
      <p className="text-sm font-semibold text-dark/75">You asked</p>
      <h2 className="mt-1 whitespace-pre-wrap break-words text-2xl font-semibold tracking-tight">{text}</h2>
    </div>
  );
}

interface AnswerProps {
  text: string;
  answer: ChatAnswer;
  onShowEvidence: () => void;
}

export function Answer({ text, answer, onShowEvidence }: AnswerProps) {
  const count = answer.evidence.length;
  if (answer.isInsufficient) {
    return (
      <Card>
        <h3 className="font-semibold">Not enough evidence</h3>
        <p className="mt-2 break-words">{text}</p>
      </Card>
    );
  }
  return (
    <Card className="space-y-5 break-words">
      {answer.shortSummary && <p className="text-xl font-semibold tracking-tight">{answer.shortSummary}</p>}
      <div>
        <h3 className="text-sm font-semibold">What your data shows</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-dark/80">
          {text.split("\n\n").map((statement, index) => (
            <li key={index}>{statement}</li>
          ))}
        </ul>
      </div>
      {answer.interpretation && (
        <div>
          <h3 className="text-sm font-semibold">What it may mean (AI interpretation)</h3>
          <p className="mt-2 text-dark/80">{answer.interpretation}</p>
        </div>
      )}
      {answer.limitations && (
        <div>
          <h3 className="text-sm font-semibold">What this can’t show</h3>
          <p className="mt-2 text-dark/80">{answer.limitations}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button variant="secondary" onClick={onShowEvidence} className="!px-5 !py-2.5" aria-haspopup="dialog">
          See evidence
        </Button>
        <span className="text-sm text-dark/75">
          Based on {count} {count === 1 ? "entry" : "entries"}
          {answer.confidence < 0.5 && ", low confidence"}
        </span>
      </div>
    </Card>
  );
}
