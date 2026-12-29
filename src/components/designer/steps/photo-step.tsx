"use client";

import { ImagePlus, Loader2, RefreshCw, Trash2, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  ALLOWED_IMAGE_EXTENSIONS,
  formatFileSize,
  MAX_IMAGE_SIZE_BYTES,
  prepareRoomPhoto,
} from "@/lib/architecture/photo";
import { cn } from "@/lib/utils";
import type { RoomPhoto } from "@/types/architecture";

interface PhotoStepProps {
  photo: RoomPhoto | null;
  onChange: (photo: RoomPhoto | null) => void;
}

/**
 * Step 1: optional reference photo.
 *
 * The photo is optional by design: a user with no camera handy must still be
 * able to finish a draft. Support for drag-and-drop, click-to-upload, preview,
 * metadata and remove/replace all live here.
 */
export function PhotoStep({ photo, onChange }: PhotoStepProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;

    setError(null);
    setIsProcessing(true);

    try {
      const prepared = await prepareRoomPhoto(file);
      onChange(prepared);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That image could not be used.");
    } finally {
      setIsProcessing(false);
      // Reset so selecting the same file again still fires onChange.
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  }

  function handleRemove() {
    setError(null);
    onChange(null);
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">Add a reference photo</h2>
        <p className="text-muted-foreground text-sm">
          Optional. A photo of the actual room helps Phase 4 keep the real proportions and
          window positions. You can skip this and add it later.
        </p>
      </header>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ALLOWED_IMAGE_EXTENSIONS.join(",")}
        className="sr-only"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      {photo ? (
        <div className="border-border-subtle bg-surface flex flex-col gap-4 rounded-xl border p-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview, not an optimised remote asset */}
          <img
            src={photo.dataUrl}
            alt={`Preview of ${photo.fileName}`}
            className="border-border-subtle max-h-80 w-full rounded-lg border object-contain"
          />

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <dt className="text-muted-foreground text-xs">File</dt>
              <dd className="truncate font-medium" title={photo.fileName}>
                {photo.fileName}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Original size</dt>
              <dd className="font-medium">{formatFileSize(photo.originalSizeBytes)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Resolution</dt>
              <dd className="font-medium">
                {photo.widthPx} × {photo.heightPx}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Type</dt>
              <dd className="font-medium">
                {photo.mimeType.replace("image/", "").toUpperCase()}
              </dd>
            </div>
          </dl>

          <p className="text-muted-foreground text-xs">
            Stored at {photo.widthPx} × {photo.heightPx} to keep the draft small in browser
            storage.
          </p>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={isProcessing}
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Replace photo
            </Button>
            <Button variant="ghost" size="sm" onClick={handleRemove}>
              <Trash2 aria-hidden="true" className="size-4" />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors",
            isDragging
              ? "border-primary bg-primary/5"
              : "border-border-subtle bg-surface-muted/40",
          )}
        >
          {isProcessing ? (
            <>
              <Loader2 aria-hidden="true" className="text-primary size-8 animate-spin" />
              <p className="text-sm font-medium">Preparing your photo…</p>
            </>
          ) : (
            <>
              <ImagePlus aria-hidden="true" className="text-muted-foreground size-8" />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">
                  Drop an image here, or choose a file
                </p>
                <p className="text-muted-foreground text-xs">
                  JPG, JPEG, PNG or WEBP · up to {formatFileSize(MAX_IMAGE_SIZE_BYTES)}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                <Upload aria-hidden="true" className="size-4" />
                Choose photo
              </Button>
            </>
          )}
        </div>
      )}

      {error ? (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      ) : null}

      <p className="text-muted-foreground text-xs">
        Files are validated in the browser. Nothing is uploaded to a server yet.
      </p>
    </div>
  );
}
