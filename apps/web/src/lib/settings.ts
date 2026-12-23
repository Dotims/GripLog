import { publicProfileSettingsSchema, type PublicProfileSettings } from "@griplog/core";

export type SettingsState =
  | { status: "idle" }
  | { status: "saved"; handle: string | null; isPublic: boolean }
  | { status: "error"; message: string; field: "handle" | null; values: SettingsValues };

/** What the form held when it was sent, so a failed save does not wipe it. */
export type SettingsValues = { handle: string; isPublic: boolean };

export function readSettingsForm(formData: FormData): SettingsValues {
  return {
    handle: String(formData.get("handle") ?? ""),
    isPublic: formData.get("isPublic") === "on",
  };
}

/** The same rules run in the browser before sending and on the server before saving. */
export function validateSettings(
  values: SettingsValues,
): { ok: true; settings: PublicProfileSettings } | { ok: false; message: string } {
  const handle = values.handle.trim();
  const parsed = publicProfileSettingsSchema.safeParse({
    handle: handle === "" ? null : handle,
    isPublic: values.isPublic,
  });
  return parsed.success
    ? { ok: true, settings: parsed.data }
    : { ok: false, message: parsed.error.issues[0]?.message ?? "Check the handle." };
}
