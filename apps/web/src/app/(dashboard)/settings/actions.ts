"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { serverGraphql } from "@/lib/api";
import { athleteTag, MISSING_WORKOUT_TAG, profileTag } from "@/lib/public-data";
import { READ_ONLY, READ_ONLY_MESSAGE } from "@/lib/read-only";
import { requestCookie } from "@/lib/session";
import { readSettingsForm, validateSettings, type SettingsState } from "@/lib/settings";

type Saved = { handle: string | null; isPublic: boolean };

const FIELD_ERRORS = new Set(["BAD_USER_INPUT", "CONFLICT"]);

export async function savePublicProfile(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const values = readSettingsForm(formData);
  const failure = (message: string, field: "handle" | null = null): SettingsState => ({
    status: "error",
    message,
    field,
    values,
  });

  const cookie = await requestCookie();
  if (!cookie) redirect("/login");

  const validation = validateSettings(values);
  if (!validation.ok) return failure(validation.message, "handle");

  const before = await serverGraphql<{ me: Saved | null }>(cookie, `{ me { handle isPublic } }`);
  if (!before.ok) {
    if (before.status === 401) redirect("/login");
    return failure("The settings could not be saved. Try again.");
  }

  const result = await serverGraphql<{ updatePublicProfile: Saved }>(
    cookie,
    `mutation ($handle: String, $isPublic: Boolean!) {
      updatePublicProfile(handle: $handle, isPublic: $isPublic) { handle isPublic }
    }`,
    validation.settings,
  );
  if (!result.ok) {
    if (result.status === 401) redirect("/login");
    if (result.code === READ_ONLY) return failure(READ_ONLY_MESSAGE);
    return result.code && FIELD_ERRORS.has(result.code)
      ? failure(result.message, "handle")
      : failure("The settings could not be saved. Try again.");
  }

  const saved = result.data.updatePublicProfile;
  // Both the old and the new address change meaning, and so does every cached workout of theirs.
  for (const handle of new Set([before.data.me?.handle, saved.handle])) {
    if (!handle) continue;
    updateTag(profileTag(handle));
    updateTag(athleteTag(handle));
  }
  if (saved.isPublic) updateTag(MISSING_WORKOUT_TAG);

  return { status: "saved", handle: saved.handle, isPublic: saved.isPublic };
}
