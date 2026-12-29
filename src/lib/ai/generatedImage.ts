/**
 * Shape shared by every image provider, plus the input a generation call takes.
 *
 * Kept in its own module so the Hugging Face provider does not have to import
 * the Gemini one just to reuse a type: the two providers are independent, and
 * only the API route needs a single common shape.
 */
export interface GeneratedImage {
  /** `data:image/...;base64,...` ready for an `<img src>`. */
  dataUrl: string;
  /** Raw base64 payload, without the data URL prefix. */
  base64: string;
  mimeType: string;
  /** Short architectural commentary shown under the render. */
  notes: string;
  /** Model that actually produced the image. */
  model: string;
  /** True when the documented fallback model had to be used. */
  usedFallback: boolean;
}

/**
 * Facts used to write the short design notes.
 *
 * Image-to-image models return pixels only, never text, so the notes are written
 * locally from the choices the user already made. That is honest and it keeps
 * the render card informative even with a model that cannot talk.
 */
export interface ImageEditContext {
  styleLabel: string;
  modeLabel: string;
  intensityLabel: string;
  structureLock: boolean;
}

export interface GenerateRedesignInput {
  /** Base64 image payload. A `data:` prefix is tolerated and stripped. */
  imageBase64: string;
  mimeType: string;
  prompt: string;
  /** Optional design context, used for the short notes. */
  context?: ImageEditContext;
}
