// Responsibility: chooses starter questions that fit the kinds of data a project has.
import type { DataSourceKind } from "@/lib/types";

/** Money questions need expenses. The others need something besides expenses. */
export function getStarterQuestions(kinds: DataSourceKind[]): string[] {
  const hasActivity = kinds.some((kind) => kind !== "expenses");
  return [
    ...(hasActivity
      ? [
          "Which month was my most productive?",
          "What were my biggest achievements?",
          "What patterns reduced my productivity?",
        ]
      : []),
    ...(kinds.includes("expenses") ? ["Where did I spend the most money?"] : []),
    ...(hasActivity ? ["What were my most difficult periods?", "What should I improve next year?"] : []),
  ];
}
