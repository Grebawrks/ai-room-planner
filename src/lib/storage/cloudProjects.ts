"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  buildPhotoPath,
  dataUrlToBlob,
  mapContentToInsert,
  mapRowToProject,
  type ProjectRow,
} from "@/lib/supabase/mappers";
import { ROOM_PHOTOS_BUCKET, SIGNED_URL_TTL_SECONDS } from "@/lib/supabase/config";
import { buildPromptPayload } from "@/lib/ai/promptBuilder";
import type { RoomProject, RoomProjectContent } from "@/types/architecture";

/**
 * Supabase-backed project storage.
 *
 * This is the cloud counterpart of `projectsStorage.ts`. It is intentionally a
 * separate module rather than another implementation of the synchronous
 * `ProjectsRepository` interface, because network calls cannot be synchronous.
 * The UI picks a source through `useProjectsData`, which keeps components free
 * of that distinction.
 *
 * Every function assumes Supabase is configured and the user is signed in; the
 * caller checks both first. Errors are returned, not thrown, except where the
 * caller genuinely cannot continue.
 */

export class CloudProjectsError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "CloudProjectsError";
  }
}

const NOT_CONFIGURED = "Supabase is not configured.";
const NOT_SIGNED_IN = "You need to sign in to access cloud projects.";

/** All projects for the signed-in user, newest first. */
export async function listCloudProjects(): Promise<RoomProject[]> {
  const supabase = getSupabaseBrowserClient();

  if (supabase === null) throw new CloudProjectsError(NOT_CONFIGURED);

  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) throw new CloudProjectsError(NOT_SIGNED_IN);

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userData.user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new CloudProjectsError("Projects could not be loaded from the cloud.", error);
  }

  return (data as ProjectRow[]).map(mapRowToProject);
}

/** Create or update a cloud project, uploading the photo when present. */
export async function saveCloudProject(
  content: RoomProjectContent,
  options: { id?: string; generatedRenders?: unknown[] } = {},
): Promise<RoomProject> {
  const supabase = getSupabaseBrowserClient();

  if (supabase === null) throw new CloudProjectsError(NOT_CONFIGURED);

  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) throw new CloudProjectsError(NOT_SIGNED_IN);

  const userId = userData.user.id;
  const photoPath = options.id && content.photo ? null : null;

  // Insert first so a generated id exists for the storage path.
  if (!options.id) {
    const insert = mapContentToInsert(content, userId, {
      preparedPrompt: buildPromptPayload(content),
      generatedRenders: options.generatedRenders ?? [],
    });

    const { data, error } = await supabase
      .from("projects")
      .insert(insert)
      .select("*")
      .single();

    if (error) {
      throw new CloudProjectsError("The project could not be saved to the cloud.", error);
    }

    const project = mapRowToProject(data as ProjectRow);

    if (content.photo) {
      return uploadPhotoAndAttach(supabase, project, content, userId);
    }

    return project;
  }

  // Update path: keep the existing row, replace the parameters.
  const update = mapContentToInsert(content, userId, {
    preparedPrompt: buildPromptPayload(content),
    photoPath,
    generatedRenders: options.generatedRenders ?? [],
  });

  const { data, error } = await supabase
    .from("projects")
    .update({
      name: update.name,
      room_type: update.room_type,
      style: update.style,
      room_parameters: update.room_parameters,
      prepared_prompt: update.prepared_prompt,
      generated_renders: update.generated_renders,
    })
    .eq("id", options.id)
    .select("*")
    .single();

  if (error) {
    throw new CloudProjectsError("The project could not be updated.", error);
  }

  const project = mapRowToProject(data as ProjectRow);

  if (content.photo) {
    return uploadPhotoAndAttach(supabase, project, content, userId);
  }

  return project;
}

type SupabaseClientLike = NonNullable<ReturnType<typeof getSupabaseBrowserClient>>;

/** Upload the data URL to Storage and store the resulting path on the row. */
async function uploadPhotoAndAttach(
  supabase: SupabaseClientLike,
  project: RoomProject,
  content: RoomProjectContent,
  userId: string,
): Promise<RoomProject> {
  if (!content.photo) return project;

  const path = buildPhotoPath(userId, project.id, content.photo.mimeType);
  const blob = dataUrlToBlob(content.photo.dataUrl);

  const { error: uploadError } = await supabase.storage
    .from(ROOM_PHOTOS_BUCKET)
    .upload(path, blob, { contentType: content.photo.mimeType, upsert: true });

  if (uploadError) {
    // The project itself is saved; only the photo failed. Report it without
    // discarding the user's work.
    throw new CloudProjectsError(
      "The project was saved, but the photo could not be uploaded.",
      uploadError,
    );
  }

  const { data, error } = await supabase
    .from("projects")
    .update({ original_photo_path: path })
    .eq("id", project.id)
    .select("*")
    .single();

  if (error) {
    throw new CloudProjectsError("The photo path could not be saved.", error);
  }

  return mapRowToProject(data as ProjectRow);
}

/** Delete a project row and its photo, if any. */
export async function deleteCloudProject(projectId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  if (supabase === null) throw new CloudProjectsError(NOT_CONFIGURED);

  // Read the photo path first: after the row is gone the path is lost.
  const { data: row } = await supabase
    .from("projects")
    .select("original_photo_path")
    .eq("id", projectId)
    .maybeSingle();

  const photoPath = (row as { original_photo_path: string | null } | null)
    ?.original_photo_path;

  if (photoPath) {
    // A failed storage delete must not block removing the row: an orphaned file
    // is recoverable, a phantom project is not.
    await supabase.storage.from(ROOM_PHOTOS_BUCKET).remove([photoPath]);
  }

  const { error } = await supabase.from("projects").delete().eq("id", projectId);

  if (error) {
    throw new CloudProjectsError("The project could not be deleted.", error);
  }
}

/** Short-lived signed URL for a private photo, or `null` when there is none. */
export async function getSignedPhotoUrl(
  photoPath: string | null,
): Promise<string | null> {
  if (!photoPath) return null;

  const supabase = getSupabaseBrowserClient();
  if (supabase === null) return null;

  const { data, error } = await supabase.storage
    .from(ROOM_PHOTOS_BUCKET)
    .createSignedUrl(photoPath, SIGNED_URL_TTL_SECONDS);

  if (error) return null;

  return data.signedUrl;
}

/** Fetch the storage path for one project (not part of the domain model). */
export async function getProjectPhotoPath(projectId: string): Promise<string | null> {
  const supabase = getSupabaseBrowserClient();
  if (supabase === null) return null;

  const { data } = await supabase
    .from("projects")
    .select("original_photo_path")
    .eq("id", projectId)
    .maybeSingle();

  return (data as { original_photo_path: string | null } | null)?.original_photo_path ?? null;
}
