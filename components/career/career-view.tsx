"use client";
// Responsibility: the Career Review page's flow and states: add a dataset, agree, analyse, read.
import Link from "next/link";
import { useState } from "react";
import { CareerConsent } from "@/components/career/career-consent";
import { CareerPreviewCard } from "@/components/career/career-preview-card";
import { CareerResults } from "@/components/career/career-results";
import { Chat } from "@/components/chat/chat-interface";
import { ProjectGate } from "@/components/project/project-gate";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { LoadingBlock } from "@/components/ui/loading-block";
import { Progress } from "@/components/ui/progress";
import { FileDropzone } from "@/components/upload/file-dropzone";
import { useCareer } from "@/hooks/use-career";
import { CAREER_STARTER_QUESTIONS } from "@/lib/starter-questions";

function CareerPage({ projectId, year }: { projectId: string; year: number }) {
  const { state, reload, pending, busy, error, limitation, check, save, cancel, analyse } = useCareer(projectId);
  const [isAccepted, setIsAccepted] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);

  if (state.status === "error") return <ErrorNotice message={state.error.message} onRetry={reload} />;
  if (state.status !== "success") return <LoadingBlock label="Loading your career review" />;
  const { dataset, review, isRunning, hasFailed, hasConsent } = state.data;

  if (busy === "analysing") {
    return (
      <Card role="status" className="space-y-5">
        <h2 className="text-2xl font-semibold tracking-tight">Reviewing your career year</h2>
        <Progress label="Career review in progress" />
        <p className="text-dark/75">
          This can take up to a minute. Every conclusion is checked against your records before you see it.
        </p>
      </Card>
    );
  }
  if (isRunning) {
    return (
      <Card role="status" className="space-y-4">
        <p>Your career review is still being made.</p>
        <Button variant="secondary" onClick={reload}>
          Check again
        </Button>
      </Card>
    );
  }

  const isChoosingFile = !dataset || isReplacing;
  return (
    <div className="space-y-6">
      {error && <ErrorNotice message={error} />}
      {limitation && <Card role="alert">{limitation}</Card>}
      <p role="status" className="sr-only">
        {busy === "checking" ? "Checking your file" : ""}
      </p>

      {pending ? (
        <CareerPreviewCard
          fileName={pending.file.name}
          preview={pending.preview}
          isReplacing={dataset !== null}
          isSaving={busy === "saving"}
          onSave={async () => {
            await save();
            setIsReplacing(false);
          }}
          onCancel={cancel}
        />
      ) : (
        isChoosingFile && (
          <Card className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                {dataset ? "Replace your career dataset" : "Add your career dataset"}
              </h2>
              <p className="mt-2 max-w-2xl text-dark/75">
                Each row is one observation from {year}, with its evidence and how certain it is. You’ll see a
                check of every row before anything is saved.
              </p>
            </div>
            <FileDropzone accept=".csv" hint="CSV, up to 4 MB and 200 rows" isBusy={busy !== null} onSelect={check} />
            {dataset && (
              <Button variant="secondary" onClick={() => setIsReplacing(false)}>
                Keep the current dataset
              </Button>
            )}
          </Card>
        )
      )}

      {dataset && !isChoosingFile && !pending && !review && (
        <Card className="space-y-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Your dataset is ready</h2>
            <p className="mt-2 break-words text-dark/75">
              {dataset.fileName}, {dataset.recordCount} rows.
              {hasFailed && " The last review didn’t finish. Your data is safe, so you can try again."}
            </p>
          </div>
          {!hasConsent && <CareerConsent isAccepted={isAccepted} onChange={setIsAccepted} />}
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => analyse(false)} disabled={busy !== null || (!hasConsent && !isAccepted)}>
              Make my career review
            </Button>
            <Button variant="secondary" onClick={() => setIsReplacing(true)} disabled={busy !== null}>
              Use a different file
            </Button>
          </div>
        </Card>
      )}

      {review && !isChoosingFile && !pending && (
        <>
          <CareerResults key={review.createdAt} review={review} />
          <Card className="space-y-4">
            <p className="max-w-3xl text-sm text-dark/75">
              Written by AI from {dataset.recordCount} records you supplied, so check it before presenting it. It
              stays private to this project.
            </p>
            <div className="flex flex-wrap items-start gap-3">
              <Link href={`/project/${projectId}/dashboard#career-plan`} className={`${buttonStyles} !px-5 !py-2.5`}>
                Turn this into an action plan
              </Link>
              <ConfirmButton
                label="Make it again"
                question="Replace this review with a new one?"
                confirmLabel="Replace review"
                disabled={busy !== null}
                className="!px-5 !py-2.5"
                onConfirm={() => analyse(true)}
              />
              <Button
                variant="secondary"
                onClick={() => setIsReplacing(true)}
                disabled={busy !== null}
                className="!px-5 !py-2.5"
              >
                Use a different file
              </Button>
            </div>
          </Card>
        </>
      )}

      {dataset && !isChoosingFile && !pending && (
        <section aria-labelledby="ask-your-year" className="!mt-14 space-y-6">
          <div>
            <h2 id="ask-your-year" className="text-3xl font-semibold tracking-tight">
              Ask your year
            </h2>
            <p className="mt-2 max-w-2xl text-dark/75">
              Questions here are answered only from your career dataset, with the records behind each answer.
            </p>
          </div>
          <Chat projectId={projectId} scope="career" starterQuestions={CAREER_STARTER_QUESTIONS} />
        </section>
      )}
    </div>
  );
}

export function CareerView() {
  return <ProjectGate>{({ project }) => <CareerPage projectId={project.id} year={project.year} />}</ProjectGate>;
}
