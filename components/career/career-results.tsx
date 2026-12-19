"use client";
// Responsibility: presents a career review: conclusions, priorities and the 30-day plan, each
// with its evidence label and source records.
import { useState, type ReactNode } from "react";
import { CareerSources } from "@/components/career/career-sources";
import { Card } from "@/components/ui/card";
import { BASIS_LABELS, LEVEL_LABELS } from "@/lib/labels";
import type { CareerBasis, CareerConclusion, CareerReview, Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import styles from "./career-results.module.css";

const BASIS_STYLES: Record<CareerBasis, string> = {
  confirmed: "bg-primary text-dark",
  interpretation: "border border-dark/40",
  insufficient: "border border-dashed border-dark/50",
};
const PRIORITY_STYLES = ["border border-subtle bg-light text-dark", "bg-primary text-dark", "bg-dark text-light"];
const WEEK_DAYS = ["Days 1 to 7", "Days 8 to 14", "Days 15 to 21", "Days 22 to 30"];

type ShowSources = (title: string, sourceIds: string[]) => void;

interface SourcesButtonProps {
  title: string;
  sourceIds: string[];
  onShow: ShowSources;
}

function SourcesButton({ title, sourceIds, onShow }: SourcesButtonProps) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => onShow(title, sourceIds)}
      className="rounded text-left text-sm font-medium underline underline-offset-2"
    >
      <span className="sr-only">Show sources for {title}: </span>
      Sources: {sourceIds.join(", ")}
    </button>
  );
}

const Confidence = ({ level }: { level: Level }) => <span className="text-sm">{LEVEL_LABELS[level]} confidence</span>;

function Section({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className={styles.rise}>
      <h2 className="text-3xl font-semibold tracking-tight">{title}</h2>
      {intro && <p className="mt-2 max-w-2xl text-dark/75">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Conclusion({ item, onShow }: { item: CareerConclusion; onShow: ShowSources }) {
  const parts = [
    ["Confirmed evidence", item.confirmedEvidence],
    ["Reasonable interpretation", item.interpretation],
    ["What’s missing", item.missingEvidence],
  ].filter(([, text]) => text);
  return (
    <Card className="flex flex-col">
      <p className={cn("self-start rounded-full px-3 py-1 text-sm font-medium", BASIS_STYLES[item.basis])}>
        {BASIS_LABELS[item.basis]}
      </p>
      <h3 className="mt-4 break-words text-2xl font-semibold tracking-tight">{item.title}</h3>
      <dl className="mb-6 mt-4 space-y-4">
        {parts.map(([term, text]) => (
          <div key={term}>
            <dt className="text-sm font-semibold">{term}</dt>
            <dd className="mt-1 break-words text-dark/80">{text}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <SourcesButton title={item.title} sourceIds={item.sourceIds} onShow={onShow} />
        <Confidence level={item.confidence} />
      </div>
    </Card>
  );
}

function Conclusions({ title, intro, items, onShow }: { title: string; intro: string; items: CareerConclusion[]; onShow: ShowSources }) {
  return (
    <Section title={title} intro={intro}>
      {items.length === 0 ? (
        <Card>Your records don’t support a conclusion here yet.</Card>
      ) : (
        <ul className="grid gap-6 xl:grid-cols-2">
          {items.map((item) => (
            <li key={item.title} className="grid">
              <Conclusion item={item} onShow={onShow} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function CareerResults({ review }: { review: CareerReview }) {
  const [shown, setShown] = useState<{ title: string; sourceIds: string[] } | null>(null);
  const show: ShowSources = (title, sourceIds) => setShown({ title, sourceIds });

  return (
    <div className="space-y-14">
      {review.headline && (
        <p className={cn("max-w-5xl text-3xl font-semibold tracking-tight sm:text-4xl", styles.rise)}>{review.headline}</p>
      )}

      <Conclusions
        title="Career strengths"
        intro="Each one rests on at least one confirmed record."
        items={review.strengths}
        onShow={show}
      />
      <Conclusions
        title="Where progress slowed"
        intro="Places where momentum dropped, based on your records."
        items={review.slowed}
        onShow={show}
      />
      <Conclusions
        title="Root causes"
        intro="The most likely reasons behind it."
        items={review.rootCauses}
        onShow={show}
      />

      {review.gaps.length > 0 && (
        <Section title="Not shown yet" intro="Missing evidence, not missing ability.">
          <ul className="grid gap-4 md:grid-cols-2">
            {review.gaps.map(({ topic, whyItMatters, sourceIds }) => (
              <li key={topic} className="rounded-card border border-dashed border-dark/50 p-6">
                <h3 className="text-lg font-semibold">{topic}</h3>
                <p className="mb-3 mt-2 text-dark/80">{whyItMatters}</p>
                <SourcesButton title={topic} sourceIds={sourceIds} onShow={show} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Top three priorities">
        {review.priorities.length === 0 ? (
          <Card>Your records don’t support a clear priority yet.</Card>
        ) : (
          <ol className="grid gap-6 xl:grid-cols-3">
            {review.priorities.map((item, index) => (
              <li key={item.title} className={cn("flex flex-col rounded-card p-6 sm:p-8", PRIORITY_STYLES[index])}>
                <p className="text-sm font-semibold">Priority {index + 1}</p>
                <h3 className="mt-3 break-words text-2xl font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-3">{item.reason}</p>
                <dl className="mb-6 mt-5 space-y-4">
                  <div>
                    <dt className="text-sm font-semibold">First step</dt>
                    <dd className="mt-1">{item.firstStep}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-semibold">How you’ll know</dt>
                    <dd className="mt-1">{item.successMeasure}</dd>
                  </div>
                </dl>
                <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                  <SourcesButton title={item.title} sourceIds={item.sourceIds} onShow={show} />
                  <Confidence level={item.confidence} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </Section>

      {review.plan.length > 0 && (
        <Section title="Your 30-day plan">
          <ol className="grid gap-6 md:grid-cols-2">
            {review.plan.map(({ week, focus, actions }) => (
              <li key={week} className="grid">
                <Card>
                  <p className="text-sm font-semibold text-dark/75">{WEEK_DAYS[week - 1]}</p>
                  <h3 className="mt-2 text-xl font-semibold tracking-tight">{focus}</h3>
                  <ul className="mt-5 space-y-5">
                    {actions.map(({ action, doneWhen, sourceIds }) => (
                      <li key={action} className="border-t border-subtle pt-5">
                        <p className="font-medium">{action}</p>
                        <p className="mb-2 mt-1 text-sm text-dark/80">Done when: {doneWhen}</p>
                        <SourcesButton title={action} sourceIds={sourceIds} onShow={show} />
                      </li>
                    ))}
                  </ul>
                </Card>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {review.limitations && (
        <Section title="What this review can’t show">
          <p className="max-w-3xl text-dark/80">{review.limitations}</p>
        </Section>
      )}

      {shown && (
        <CareerSources
          title={shown.title}
          sources={review.sources.filter(({ sourceId }) => shown.sourceIds.includes(sourceId))}
          onClose={() => setShown(null)}
        />
      )}
    </div>
  );
}
