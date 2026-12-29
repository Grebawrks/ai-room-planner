"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  Loader2,
  Save,
  Sparkles,
} from "lucide-react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { buildPromptPayload } from "@/lib/ai/promptBuilder";
import { MAX_NAME_LENGTH } from "@/lib/architecture/validation";
import type { RoomProject, RoomProjectContent } from "@/types/architecture";

interface SaveStepProps {
  content: RoomProjectContent;
  errors: Record<string, string[]>;
  onNameChange: (name: string) => void;
  onSave: () => void;
  isSaving: boolean;
  savedProject: RoomProject | null;
  saveError: string | null;
  /** Where the project will be written: Supabase or this browser. */
  storageTarget: "cloud" | "local";
}

/**
 * Step 5: name the project, save it as a local draft, and show the prepared AI
 * prompt.
 *
 * There is deliberately no generated image here. Phase 4 connects the image API;
 * pretending to have one now would be a lie in the UI. The prompt preview is a
 * real, deterministic render of exactly what will be sent.
 */
export function SaveStep({
  content,
  errors,
  onNameChange,
  onSave,
  isSaving,
  savedProject,
  saveError,
  storageTarget,
}: SaveStepProps) {
  const payload = buildPromptPayload(content);
  const nameError = errors["name"]?.[0];
  const isCloud = storageTarget === "cloud";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">Save the draft</h2>
        <p className="text-muted-foreground text-sm">
          The project is stored in this browser. Nothing is uploaded anywhere, and no AI
          image is generated yet.
        </p>
      </header>

      {/* --- Name and save -------------------------------------------------- */}
      <section className="border-border-subtle bg-surface flex flex-col gap-4 rounded-xl border p-5">
        <Field
          label="Project name"
          htmlFor="projectName"
          error={nameError}
          hint="Something you will recognise later, for example “Living room, ground floor”."
        >
          <Input
            id="projectName"
            value={content.name}
            maxLength={MAX_NAME_LENGTH}
            placeholder="Living room, ground floor"
            onChange={(event) => onNameChange(event.target.value)}
            aria-invalid={nameError ? true : undefined}
          />
        </Field>

        {saveError ? (
          <p role="alert" className="text-danger flex items-start gap-2 text-sm">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {saveError}
          </p>
        ) : null}

        {savedProject ? (
          <div className="border-success/40 bg-success/5 flex flex-col gap-3 rounded-lg border p-4">
            <p className="text-success flex items-center gap-2 text-sm font-medium">
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
              Draft saved
            </p>
            <p className="text-muted-foreground text-xs">
              “{savedProject.name}” is now in My Projects. You can reopen it at any time from
              this browser.
            </p>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/projects" size="sm">
                Open My Projects
              </ButtonLink>
              <ButtonLink href={`/projects/${savedProject.id}`} variant="secondary" size="sm">
                View this project
              </ButtonLink>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={onSave} disabled={isSaving}>
              {isSaving ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Save aria-hidden="true" className="size-4" />
              )}
              {isSaving ? "Saving…" : "Save draft project"}
            </Button>
            <p className="text-muted-foreground text-xs">
              {isCloud
                ? "Saved to your account in the cloud, with the photo uploaded privately."
                : "Saved locally in this browser only."}
            </p>
          </div>
        )}
      </section>

      {/* --- AI placeholder -------------------------------------------------- */}
      <section className="border-border-subtle bg-surface-muted/50 flex flex-col gap-3 rounded-xl border border-dashed p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
          <Sparkles aria-hidden="true" className="text-muted-foreground size-4" />
          AI visualisation
        </h3>

        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <CloudOff aria-hidden="true" className="size-4 shrink-0" />
          <span>
            <strong className="text-foreground">Not connected yet.</strong> The image
            generation API is planned for Phase 4. No rendering is produced at this stage
            and no API key is required.
          </span>
        </p>

        <p className="text-muted-foreground text-xs">
          Your inputs are already stored in the structured shape the API will need, so
          connecting it later will not require re-entering anything.
        </p>
      </section>

      {/* --- Prompt preview --------------------------------------------------- */}
      <details className="border-border-subtle bg-surface group rounded-xl border">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-medium">
          <span className="flex items-center gap-2">
            <ChevronDown
              aria-hidden="true"
              className="text-muted-foreground size-4 transition-transform group-open:rotate-180"
            />
            Prepared AI prompt preview
          </span>
          <span className="text-muted-foreground text-xs font-normal">
            {payload.promptText.length} characters
          </span>
        </summary>

        <div className="flex flex-col gap-4 border-t p-4">
          <p className="text-muted-foreground text-xs">
            This is the exact structured payload Phase 4 will send. It is generated from your
            inputs and is fully deterministic.
          </p>

          <div className="flex flex-col gap-1.5">
            <h4 className="text-xs font-semibold tracking-wide uppercase">Prompt</h4>
            <pre className="bg-surface-muted border-border-subtle overflow-x-auto rounded-lg border p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
              {payload.promptText}
            </pre>
          </div>

          <div className="flex flex-col gap-1.5">
            <h4 className="text-xs font-semibold tracking-wide uppercase">Negative prompt</h4>
            <pre className="bg-surface-muted border-border-subtle overflow-x-auto rounded-lg border p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
              {payload.negativePromptText}
            </pre>
          </div>

          <div className="flex flex-col gap-1.5">
            <h4 className="text-xs font-semibold tracking-wide uppercase">
              Structured payload
            </h4>
            <pre className="bg-surface-muted border-border-subtle max-h-80 overflow-auto rounded-lg border p-3 font-mono text-xs leading-relaxed">
              {JSON.stringify(payload, null, 2)}
            </pre>
          </div>

          <dl className="text-muted-foreground grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div>
              <dt>Schema</dt>
              <dd className="text-foreground font-medium">v{payload.schemaVersion}</dd>
            </div>
            <div>
              <dt>Style</dt>
              <dd className="text-foreground font-medium">{payload.style.label}</dd>
            </div>
            <div>
              <dt>Furniture</dt>
              <dd className="text-foreground font-medium">{payload.furniture.totalCount}</dd>
            </div>
            <div>
              <dt>Reference image</dt>
              <dd className="text-foreground font-medium">
                {payload.usesReferenceImage ? "yes" : "no"}
              </dd>
            </div>
          </dl>
        </div>
      </details>
    </div>
  );
}
