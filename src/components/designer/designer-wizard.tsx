"use client";

import { ArrowLeft, ArrowRight, Loader2, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { StepIndicator } from "@/components/designer/step-indicator";
import { ParametersStep } from "@/components/designer/steps/parameters-step";
import { PhotoStep } from "@/components/designer/steps/photo-step";
import { ReviewStep } from "@/components/designer/steps/review-step";
import { SaveStep } from "@/components/designer/steps/save-step";
import { StyleStep } from "@/components/designer/steps/style-step";
import { Button } from "@/components/ui/button";
import {
  canLeaveStep,
  groupIssuesByPath,
  validateProjectContent,
} from "@/lib/architecture/validation";
import { useIsClient } from "@/lib/hooks/useIsClient";
import {
  clearWizardDraft,
  loadWizardDraft,
  saveWizardDraft,
  type WizardDraft,
} from "@/lib/storage/projectsStorage";
import { useProjectsData } from "@/lib/storage/useProjectsData";
import {
  createEmptyProjectContent,
  DESIGNER_STEPS,
  type RoomPhoto,
  type RoomProject,
  type RoomProjectContent,
} from "@/types/architecture";

const LAST_STEP_INDEX = DESIGNER_STEPS.length - 1;

/**
 * Hydration gate for the designer.
 *
 * The wizard restores an interrupted session from `localStorage`, which the
 * server cannot read. Rendering the wizard only after the client has mounted
 * keeps server and first client markup identical, and lets the inner component
 * read the saved draft synchronously during render instead of in an effect.
 */
export function DesignerWizard() {
  const isClient = useIsClient();

  if (!isClient) {
    return (
      <div className="flex items-center justify-center gap-2 py-24">
        <Loader2 aria-hidden="true" className="text-muted-foreground size-4 animate-spin" />
        <p className="text-muted-foreground text-sm">Preparing the designer…</p>
      </div>
    );
  }

  return <DesignerWizardInner initialDraft={loadWizardDraft()} />;
}

interface DesignerWizardInnerProps {
  initialDraft: WizardDraft | null;
}

/**
 * The five-step room designer.
 *
 * Owns all wizard state in one place: every step component is a controlled,
 * stateless view that reports changes upward. That keeps the flow predictable
 * and makes the draft autosave trivial to reason about.
 *
 * Persistence happens in two layers:
 *  - the in-progress session is mirrored to `localStorage` on every change, so a
 *    reload returns the user to the same step;
 *  - the finished project is saved explicitly in step 5.
 */
function DesignerWizardInner({ initialDraft }: DesignerWizardInnerProps) {
  const [content, setContent] = useState<RoomProjectContent>(
    () => initialDraft?.content ?? createEmptyProjectContent(),
  );
  const [stepIndex, setStepIndex] = useState<number>(() => initialDraft?.stepIndex ?? 0);
  const [maxReached, setMaxReached] = useState<number>(() => initialDraft?.stepIndex ?? 0);
  const [editingId, setEditingId] = useState<string | null>(
    () => initialDraft?.editingId ?? null,
  );
  const [restoredDraft, setRestoredDraft] = useState<boolean>(() => initialDraft !== null);

  const [savedProject, setSavedProject] = useState<RoomProject | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [stepErrors, setStepErrors] = useState<Record<string, string[]>>({});

  // Cloud-aware persistence. `useProjectsData` decides between Supabase and
  // `localStorage`, so this component never imports the Supabase client.
  const { save: saveProject, source } = useProjectsData();
  const storageTarget: "cloud" | "local" = source === "cloud" ? "cloud" : "local";

  // Mirror the session to storage on every change so a reload is not lossy.
  // Writing to an external system from an effect is exactly what effects are for.
  useEffect(() => {
    saveWizardDraft({
      content,
      stepIndex,
      editingId,
      savedAt: new Date().toISOString(),
    });
  }, [content, stepIndex, editingId]);

  const errors = useMemo(
    () => groupIssuesByPath(validateProjectContent(content)),
    [content],
  );

  /** Merge a patch into the project content. */
  const updateContent = useCallback((patch: Partial<RoomProjectContent>) => {
    setContent((current) => ({ ...current, ...patch }));
    setSavedProject(null);
    setSaveError(null);
    setStepErrors({});
  }, []);

  const updatePhoto = useCallback((photo: RoomPhoto | null) => {
    setContent((current) => ({ ...current, photo }));
    setSavedProject(null);
  }, []);

  const updateName = useCallback((name: string) => {
    setContent((current) => ({ ...current, name }));
    setSavedProject(null);
    setSaveError(null);
    setStepErrors({});
  }, []);

  function goToStep(nextIndex: number) {
    const clamped = Math.min(LAST_STEP_INDEX, Math.max(0, nextIndex));
    setStepIndex(clamped);
    setMaxReached((current) => Math.max(current, clamped));
    setStepErrors({});
  }

  function handleNext() {
    const gate = canLeaveStep(content, stepIndex);

    if (!gate.ok) {
      setStepErrors(groupIssuesByPath(gate.issues));
      return;
    }

    goToStep(stepIndex + 1);
  }

  function handleBack() {
    goToStep(stepIndex - 1);
  }

  /**
   * Save through the shared data hook, which routes to the cloud when the user
   * is signed in and to `localStorage` otherwise. This component therefore has
   * no knowledge of Supabase at all.
   */
  async function handleSave() {
    const issues = validateProjectContent(content);

    if (issues.length > 0) {
      setStepErrors(groupIssuesByPath(issues));
      setSaveError("Please fix the highlighted fields before saving.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      const project = await saveProject(content, { id: editingId ?? undefined });

      setSavedProject(project);
      setEditingId(project.id);
      clearWizardDraft();
    } catch (cause) {
      setSaveError(
        cause instanceof Error && cause.message.length > 0
          ? cause.message
          : "The project could not be saved. Check your connection and try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleReset() {
    setContent(createEmptyProjectContent());
    setStepIndex(0);
    setMaxReached(0);
    setEditingId(null);
    setSavedProject(null);
    setSaveError(null);
    setStepErrors({});
    setRestoredDraft(false);
    clearWizardDraft();
  }

  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === LAST_STEP_INDEX;

  return (
    <div className="flex flex-col gap-8">
      <StepIndicator
        currentIndex={stepIndex}
        reachableIndex={maxReached}
        onSelect={goToStep}
      />

      {restoredDraft ? (
        <div className="border-border-subtle bg-surface-muted/60 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5">
          <p className="text-muted-foreground text-xs">
            Unsaved work from your last visit was restored.
          </p>
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Start over
          </Button>
        </div>
      ) : null}

      <section
        aria-labelledby={`step-${DESIGNER_STEPS[stepIndex].id}`}
        className="border-border-subtle bg-surface rounded-xl border p-5 shadow-sm sm:p-6"
      >
        <h2 id={`step-${DESIGNER_STEPS[stepIndex].id}`} className="sr-only">
          {DESIGNER_STEPS[stepIndex].title}
        </h2>

        {stepIndex === 0 ? (
          <PhotoStep photo={content.photo} onChange={updatePhoto} />
        ) : null}

        {stepIndex === 1 ? (
          <ParametersStep
            content={content}
            onChange={updateContent}
            errors={stepErrors}
          />
        ) : null}

        {stepIndex === 2 ? (
          <StyleStep content={content} onChange={updateContent} errors={stepErrors} />
        ) : null}

        {stepIndex === 3 ? <ReviewStep content={content} /> : null}

        {stepIndex === 4 ? (
          <SaveStep
            content={content}
            errors={{ ...errors, ...stepErrors }}
            onNameChange={updateName}
            onSave={handleSave}
            isSaving={isSaving}
            savedProject={savedProject}
            saveError={saveError}
            storageTarget={storageTarget}
          />
        ) : null}
      </section>

      {/* Field errors raised by a blocked Next press, shown once above the footer. */}
      {Object.keys(stepErrors).length > 0 && stepIndex !== 4 ? (
        <div
          role="alert"
          className="border-danger/40 bg-danger/5 text-danger flex flex-col gap-1 rounded-lg border p-3 text-sm"
        >
          <p className="font-medium">Please correct the following before continuing:</p>
          <ul className="list-inside list-disc text-xs">
            {Object.entries(stepErrors).flatMap(([path, messages]) =>
              messages.map((message) => <li key={`${path}-${message}`}>{message}</li>),
            )}
          </ul>
        </div>
      ) : null}

      <nav className="flex items-center justify-between gap-3" aria-label="Step navigation">
        <Button variant="secondary" onClick={handleBack} disabled={isFirstStep}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back
        </Button>

        <p className="text-muted-foreground text-xs">
          Step {stepIndex + 1} of {DESIGNER_STEPS.length}
        </p>

        {isLastStep ? (
          <span className="text-muted-foreground text-xs">Save when you are ready</span>
        ) : (
          <Button onClick={handleNext}>
            Next
            <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
        )}
      </nav>
    </div>
  );
}
