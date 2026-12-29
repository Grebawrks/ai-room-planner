"use client";

import {
  Download,
  ImagePlus,
  Loader2,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";

import { BeforeAfterSlider } from "@/components/studio/before-after-slider";
import { ModeSelector } from "@/components/studio/mode-selector";
import { RenderBreakdown } from "@/components/studio/render-breakdown";
import { ScanningOverlay } from "@/components/studio/scanning-overlay";
import { SpecsPanel } from "@/components/studio/specs-panel";
import { StatusPill } from "@/components/studio/status-pill";
import { StyleGrid } from "@/components/studio/style-grid";
import { Button } from "@/components/ui/button";
import { Field, Switch } from "@/components/ui/field";
import { getInteriorStyle } from "@/data/interiorStyles";
import { getRoomType, ROOM_TYPES } from "@/data/roomCatalog";
import { SAMPLE_ROOMS } from "@/data/sampleRooms";
import { INTENSITIES, getRedesignMode } from "@/data/studioModes";
import {
  prepareRoomPhoto,
  MAX_IMAGE_SIZE_BYTES,
  formatFileSize,
} from "@/lib/architecture/photo";
import {
  calculateFloorArea,
  calculateVolume,
  runSpatialChecks,
} from "@/lib/architecture/validation";
import { downloadFilename, type SliderViewMode } from "@/lib/studio/slider";
import {
  describeAiError,
  downloadDataUrl,
  toApiImagePayload,
} from "@/lib/studio/imagePayload";
import { useProjectsData } from "@/lib/storage/useProjectsData";
import { cn } from "@/lib/utils";
import {
  createEmptyProjectContent,
  type RoomProjectContent,
  type RoomTypeId,
  type StyleId,
} from "@/types/architecture";
import type {
  GenerateResponse,
  GeneratedRender,
  RedesignMode,
  StructureIntensity,
} from "@/types/studio";

/** Where the canvas image comes from. */
type CanvasSource =
  | { kind: "none" }
  | { kind: "photo"; dataUrl: string; label: string }
  | { kind: "sample"; sampleId: string; dataUrl: string; label: string };

interface StudioWorkspaceProps {
  initialStyleId?: StyleId;
}

/**
 * Split-screen AI Studio.
 *
 * The left inspector owns every input; the right canvas owns every output. State
 * lives here so both halves stay in sync without prop-drilling through contexts.
 *
 * Visually this is the gallery's workbench: a white 400px inspector that scrolls
 * on its own with the Generate/Save bar pinned to its foot, and an alabaster
 * stage where the photographs are the only saturated thing on screen.
 */
export function StudioWorkspace({ initialStyleId }: StudioWorkspaceProps) {
  const [content, setContent] = useState<RoomProjectContent>(() => {
    const base = createEmptyProjectContent();
    return initialStyleId ? { ...base, style: { ...base.style, styleId: initialStyleId } } : base;
  });

  const [mode, setMode] = useState<RedesignMode>("full-redesign");
  const [intensity, setIntensity] = useState<StructureIntensity>("balanced");
  const [structureLock, setStructureLock] = useState(true);

  const [source, setSource] = useState<CanvasSource>({ kind: "none" });
  const [isPreparing, setIsPreparing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [renders, setRenders] = useState<GeneratedRender[]>([]);
  const [activeRenderId, setActiveRenderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<SliderViewMode>("split");
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<{ code: string; message: string } | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { save } = useProjectsData();

  const activeRender = useMemo(
    () => renders.find((render) => render.id === activeRenderId) ?? renders[0] ?? null,
    [renders, activeRenderId],
  );

  const area = calculateFloorArea(content.dimensions);
  const volume = calculateVolume(content.dimensions);
  const notes = useMemo(() => runSpatialChecks(content), [content]);
  const warningCount = notes.filter((note) => note.severity !== "info").length;

  const style = getInteriorStyle(content.style.styleId);
  const roomType = getRoomType(content.roomType);
  const modeDef = getRedesignMode(mode);

  const updateContent = useCallback((patch: Partial<RoomProjectContent>) => {
    setContent((current) => ({ ...current, ...patch }));
    setSavedMessage(null);
  }, []);

  // --- Image input -------------------------------------------------------

  async function handleFile(file: File | undefined) {
    if (!file) return;

    setUploadError(null);
    setIsPreparing(true);

    try {
      const photo = await prepareRoomPhoto(file);
      setContent((current) => ({ ...current, photo }));
      setSource({ kind: "photo", dataUrl: photo.dataUrl, label: photo.fileName });
      setRenders([]);
      setActiveRenderId(null);
      setAiError(null);
    } catch (cause) {
      setUploadError(
        cause instanceof Error ? cause.message : "That image could not be used.",
      );
    } finally {
      setIsPreparing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function loadSample(sampleId: string) {
    const sample = SAMPLE_ROOMS.find((entry) => entry.id === sampleId);
    if (!sample) return;

    setContent((current) => ({
      ...current,
      roomType: sample.roomType,
      style: { ...current.style, styleId: sample.styleId },
      dimensions: {
        widthM: sample.widthM,
        lengthM: sample.lengthM,
        ceilingHeightM: sample.ceilingHeightM,
      },
      openings: { doors: sample.doors, windows: sample.windows },
      naturalLight: sample.naturalLight,
    }));

    // The sample photo is a same-origin file, so the canvas stays untainted and
    // `toApiImagePayload` can rasterise it for the API without CORS trouble.
    setSource({
      kind: "sample",
      sampleId: sample.id,
      dataUrl: sample.beforeSrc,
      label: sample.label,
    });
    setRenders([]);
    setActiveRenderId(null);
    setAiError(null);
    setUploadError(null);
  }

  function clearImage() {
    setSource({ kind: "none" });
    setContent((current) => ({ ...current, photo: null }));
    setRenders([]);
    setActiveRenderId(null);
    setAiError(null);
  }

  // --- Generation --------------------------------------------------------

  async function handleGenerate() {
    if (source.kind === "none" || isGenerating) return;

    setIsGenerating(true);
    setAiError(null);
    setSavedMessage(null);

    try {
      const image = await toApiImagePayload(source.dataUrl);

      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: image.imageBase64,
          mimeType: image.mimeType,
          mode,
          intensity,
          structureLock,
          styleId: content.style.styleId,
          project: { ...content, photo: null },
        }),
      });

      const data = (await response.json()) as GenerateResponse;

      if (!data.ok) {
        setAiError({
          code: data.code,
          message: describeAiError(data.code, data.error),
        });
        return;
      }

      setRenders((current) => [data.render, ...current].slice(0, 10));
      setActiveRenderId(data.render.id);
      setViewMode("split");
    } catch (cause) {
      setAiError({
        code: "UPSTREAM_ERROR",
        message:
          cause instanceof Error
            ? cause.message
            : "The generation request failed. Try again.",
      });
    } finally {
      setIsGenerating(false);
    }
  }

  // --- Save --------------------------------------------------------------

  async function handleSave() {
    if (isSaving) return;

    setIsSaving(true);
    setSaveError(null);
    setSavedMessage(null);

    try {
      const name =
        content.name.trim().length > 0
          ? content.name.trim()
          : `${style.label} ${roomType.label.toLowerCase()}`;

      await save({ ...content, name }, { generatedRenders: renders });

      setSavedMessage("Project saved.");
    } catch (cause) {
      setSaveError(
        cause instanceof Error ? cause.message : "The project could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleDownload() {
    if (!activeRender) return;

    downloadDataUrl(
      activeRender.dataUrl,
      downloadFilename(`${content.name || style.label} ${activeRender.mode}`),
    );
  }

  const canGenerate = source.kind !== "none" && !isGenerating;

  return (
    <div className="mx-auto grid w-full max-w-[1700px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[400px_1fr] lg:items-start lg:gap-7 lg:px-8 lg:py-7">
      {/* ================= LEFT INSPECTOR ================= */}
      <aside className="studio-scroll flex flex-col gap-3 lg:sticky lg:top-[5rem] lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto lg:pr-1">
        {/* 1. Image */}
        <section className="border-border-subtle bg-surface flex flex-col gap-3 rounded-xl border p-4 shadow-[0_1px_2px_rgb(24_23_21/0.04)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[10px] font-semibold tracking-[0.16em] uppercase">
              Room photo
            </h2>
            {source.kind !== "none" ? (
              <button
                type="button"
                onClick={clearImage}
                className="text-muted-foreground hover:text-danger flex items-center gap-1 text-[10px] transition-colors"
              >
                <Trash2 aria-hidden="true" className="size-3" />
                Clear
              </button>
            ) : null}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="sr-only"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />

          {source.kind === "none" ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isPreparing}
              className="border-border-strong hover:border-primary/50 hover:bg-surface-muted flex flex-col items-center gap-2 rounded-lg border border-dashed px-3 py-7 transition-colors"
            >
              {isPreparing ? (
                <Loader2 aria-hidden="true" className="text-primary size-5 animate-spin" />
              ) : (
                <ImagePlus aria-hidden="true" className="text-muted-foreground size-5" />
              )}
              <span className="text-xs font-medium">
                {isPreparing ? "Preparing…" : "Upload a room photo"}
              </span>
              <span className="text-muted-foreground font-mono text-[10px]">
                JPG · PNG · WEBP · max {formatFileSize(MAX_IMAGE_SIZE_BYTES)}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL or static photo */}
              <img
                src={source.dataUrl}
                alt={source.label}
                className="border-border-subtle size-14 shrink-0 rounded-md border object-cover"
              />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[11px] font-medium">{source.label}</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-muted-foreground hover:text-primary flex w-fit items-center gap-1 text-[10px] transition-colors"
                >
                  <Upload aria-hidden="true" className="size-2.5" />
                  Replace
                </button>
              </div>
            </div>
          )}

          {uploadError ? (
            <p role="alert" className="text-danger text-[10px]">
              {uploadError}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <span className="text-muted-foreground font-mono text-[9px] tracking-[0.16em] uppercase">
              Try a sample room
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {SAMPLE_ROOMS.map((sample) => {
                const selected =
                  source.kind === "sample" && source.sampleId === sample.id;

                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => loadSample(sample.id)}
                    title={sample.description}
                    aria-pressed={selected}
                    className={cn(
                      "group flex flex-col overflow-hidden rounded-md border text-left transition-all",
                      selected
                        ? "border-primary/60 ring-primary/25 ring-1"
                        : "border-border-subtle hover:border-border-strong",
                    )}
                  >
                    {/* Warm stone behind the photo: a failed load stays calm. */}
                    <span className="bg-surface-muted block aspect-[4/3] w-full overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element -- local static photo */}
                      <img
                        src={sample.beforeSrc}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    </span>
                    <span
                      className={cn(
                        "truncate px-1.5 py-1 text-[9px] leading-none font-medium",
                        selected ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {sample.roomType === "living-room"
                        ? "Living"
                        : sample.roomType === "bedroom"
                          ? "Bedroom"
                          : "Office"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. Mode */}
        <section className="border-border-subtle bg-surface flex flex-col gap-2.5 rounded-xl border p-4 shadow-[0_1px_2px_rgb(24_23_21/0.04)]">
          <h2 className="text-[10px] font-semibold tracking-[0.16em] uppercase">Mode</h2>
          <ModeSelector value={mode} onChange={setMode} disabled={isGenerating} />
          <p className="text-muted-foreground text-[10px] leading-relaxed">
            {modeDef.description}
          </p>
        </section>

        {/* 3. Room type + style */}
        <section className="border-border-subtle bg-surface flex flex-col gap-2.5 rounded-xl border p-4 shadow-[0_1px_2px_rgb(24_23_21/0.04)]">
          <h2 className="text-[10px] font-semibold tracking-[0.16em] uppercase">
            Room &amp; style
          </h2>

          <Field label="Room type" htmlFor="studio-room-type">
            <select
              id="studio-room-type"
              value={content.roomType}
              disabled={isGenerating}
              onChange={(event) =>
                updateContent({ roomType: event.target.value as RoomTypeId })
              }
              className="border-border-strong bg-surface hover:border-[#C4BBA9] focus-visible:border-primary h-8 w-full rounded-lg border px-2 text-xs focus-visible:outline-none"
            >
              {ROOM_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
          </Field>

          <StyleGrid
            value={content.style.styleId}
            onChange={(styleId) => updateContent({ style: { ...content.style, styleId } })}
            disabled={isGenerating}
          />
        </section>

        {/* 4. Structure lock + intensity */}
        <section className="border-border-subtle bg-surface flex flex-col gap-3.5 rounded-xl border p-4 shadow-[0_1px_2px_rgb(24_23_21/0.04)]">
          <Switch
            id="structure-lock"
            checked={structureLock}
            onCheckedChange={setStructureLock}
            label="Strict structure lock"
            description="Keeps walls, windows, doors, ceiling and camera angle exactly as photographed."
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground font-mono text-[9px] tracking-[0.16em] uppercase">
              Intensity
            </span>
            <div role="radiogroup" aria-label="Intensity" className="grid grid-cols-3 gap-1">
              {INTENSITIES.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  role="radio"
                  aria-checked={intensity === entry.id}
                  disabled={isGenerating}
                  onClick={() => setIntensity(entry.id)}
                  title={entry.description}
                  className={cn(
                    "rounded-md border px-1.5 py-1.5 text-[10px] font-medium transition-colors",
                    intensity === entry.id
                      ? "border-primary/40 bg-accent-soft text-primary"
                      : "border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground",
                  )}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Specs */}
        <SpecsPanel content={content} onChange={updateContent} disabled={isGenerating} />

        {/* 6. Sticky actions */}
        <div className="border-border-subtle bg-background/95 sticky bottom-0 flex flex-col gap-2 border-t pt-3 pb-1 backdrop-blur">
          <div className="flex gap-2">
            <Button
              onClick={() => void handleGenerate()}
              disabled={!canGenerate}
              className="flex-1"
              size="md"
            >
              {isGenerating ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Wand2 aria-hidden="true" className="size-4" />
              )}
              {isGenerating ? "Rendering…" : "Generate Redesign"}
            </Button>

            <Button
              variant="secondary"
              onClick={() => void handleSave()}
              disabled={isSaving || renders.length === 0}
              size="md"
              title={renders.length === 0 ? "Generate a render first" : "Save project"}
            >
              {isSaving ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Save aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>

          {savedMessage ? (
            <p className="text-success flex items-center gap-1 text-[10px]">
              <span aria-hidden="true" className="bg-success size-1.5 rounded-full" />
              {savedMessage}
            </p>
          ) : null}
          {saveError ? (
            <p role="alert" className="text-danger text-[10px]">
              {saveError}
            </p>
          ) : null}

          {/* The Studio hides the site footer to keep the split screen exactly one
              viewport tall, so the credit lives here instead: one quiet line,
              inside the pinned action bar, costing no canvas height. */}
          <p className="text-muted-foreground/80 pt-0.5 text-center font-mono text-[9px] tracking-[0.14em] uppercase">
            Built by <span className="text-primary">Emin Grebić</span>
          </p>
        </div>
      </aside>

      {/* ================= RIGHT CANVAS ================= */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusPill />
          <p className="text-muted-foreground font-mono text-[10px]">
            {roomType.label} &middot; {style.label} &middot; {modeDef.shortLabel}
          </p>
        </div>

        {aiError ? (
          <div
            role="alert"
            className="border-warning/30 bg-warning/5 flex flex-col gap-1 rounded-xl border p-3.5"
          >
            <p className="text-warning text-xs font-medium">
              {aiError.code === "AI_NOT_CONFIGURED"
                ? "AI generation is not configured"
                : "Generation failed"}
              <span className="text-warning/70 ml-1.5 font-mono text-[10px]">
                {aiError.code}
              </span>
            </p>
            <p className="text-warning/90 text-[11px] leading-relaxed">{aiError.message}</p>
          </div>
        ) : null}

        {/* Canvas */}
        <div className="border-border-subtle bg-surface relative overflow-hidden rounded-2xl border shadow-[0_2px_10px_-6px_rgb(24_23_21/0.18)]">
          {source.kind === "none" ? (
            <div className="flex aspect-[3/2] flex-col items-center justify-center gap-4 p-8 text-center">
              <span className="border-border-subtle bg-surface-muted text-primary grid size-14 place-items-center rounded-full border">
                <ImagePlus aria-hidden="true" className="size-6" />
              </span>
              <div className="flex flex-col gap-1.5">
                <p className="font-editorial text-xl font-medium">Start with a room photo</p>
                <p className="text-muted-foreground max-w-sm text-xs leading-relaxed">
                  Upload a photo or load one of the sample rooms to see the Studio in
                  action.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => loadSample(SAMPLE_ROOMS[0].id)}
              >
                <Sparkles aria-hidden="true" className="size-3.5" />
                Try a sample room
              </Button>
            </div>
          ) : activeRender ? (
            <div className="relative">
              <BeforeAfterSlider
                beforeSrc={source.dataUrl}
                afterSrc={activeRender.dataUrl}
                beforeAlt={`${source.label} before redesign`}
                afterAlt={`${source.label} after redesign`}
                mode={viewMode}
                className="rounded-none border-0"
              />
              {isGenerating ? <ScanningOverlay /> : null}
            </div>
          ) : (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL or static photo */}
              <img
                src={source.dataUrl}
                alt={source.label}
                className="aspect-[3/2] w-full object-cover"
              />

              {/* Floating spec chips */}
              <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap gap-1.5">
                <Chip>{area > 0 ? `${area} m²` : "area —"}</Chip>
                {volume !== null ? <Chip>{volume} m³</Chip> : null}
                <Chip>{style.label}</Chip>
                <Chip>{modeDef.label}</Chip>
                {structureLock ? <Chip accent>structure locked</Chip> : null}
                {warningCount > 0 ? (
                  <Chip accent>
                    {warningCount} check{warningCount === 1 ? "" : "s"}
                  </Chip>
                ) : null}
              </div>

              {isGenerating ? <ScanningOverlay /> : null}
            </div>
          )}
        </div>

        {/* Controls */}
        {activeRender ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {(["split", "after", "before"] as const).map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => setViewMode(entry)}
                className={cn(
                  "rounded-md border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors",
                  viewMode === entry
                    ? "border-primary/40 bg-accent-soft text-primary"
                    : "border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground",
                )}
              >
                {entry}
              </button>
            ))}

            <span className="bg-border-subtle mx-1 h-4 w-px" aria-hidden="true" />

            <button
              type="button"
              onClick={handleDownload}
              className="border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors"
            >
              <Download aria-hidden="true" className="size-3" />
              PNG
            </button>

            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={!canGenerate}
              className="border-primary/30 bg-accent-soft text-primary hover:bg-primary/15 hover:border-primary/50 flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors disabled:opacity-40"
            >
              <Sparkles aria-hidden="true" className="size-3" />
              Variation
            </button>
          </div>
        ) : null}

        {/* Variation history */}
        {renders.length > 1 ? (
          <div className="flex flex-col gap-2">
            <span className="text-muted-foreground font-mono text-[10px] tracking-[0.14em] uppercase">
              Session variations &middot; {renders.length}
            </span>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {renders.map((render, index) => (
                <button
                  key={render.id}
                  type="button"
                  onClick={() => setActiveRenderId(render.id)}
                  title={`${render.mode} · ${render.intensity}`}
                  className={cn(
                    "relative shrink-0 overflow-hidden rounded-md border transition-all",
                    activeRender?.id === render.id
                      ? "border-primary ring-primary/25 ring-1"
                      : "border-border-subtle hover:border-border-strong",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
                  <img
                    src={render.dataUrl}
                    alt={`Variation ${renders.length - index}`}
                    className="h-16 w-24 object-cover"
                  />
                  <span className="absolute bottom-0 left-0 bg-black/60 px-1.5 py-0.5 font-mono text-[9px] text-white/90">
                    v{renders.length - index}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Breakdown */}
        {activeRender ? (
          <div className="border-border-subtle bg-surface rounded-2xl border p-5 shadow-[0_1px_2px_rgb(24_23_21/0.04)]">
            <RenderBreakdown render={activeRender} content={content} />
          </div>
        ) : source.kind !== "none" ? (
          <div className="border-border-subtle bg-surface rounded-2xl border p-5 shadow-[0_1px_2px_rgb(24_23_21/0.04)]">
            <p className="text-muted-foreground text-xs leading-relaxed">
              Press <span className="text-foreground font-medium">Generate Redesign</span>{" "}
              to create the first render. The architectural specs on the left shape the
              prompt, and the structure lock keeps the room&apos;s shell intact.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Chip({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 font-mono text-[10px] backdrop-blur",
        accent
          ? "border-primary/30 bg-primary/85 text-white"
          : "text-foreground border-white/50 bg-white/85",
      )}
    >
      {children}
    </span>
  );
}
