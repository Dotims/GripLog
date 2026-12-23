import "server-only";

import {
  handleSchema,
  publicProfileSchema,
  publicWorkoutSchema,
  type PublicProfile,
  type PublicWorkout,
} from "@griplog/core";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";

import { API_URL } from "./api";

/** Fails handle and id validation, so the build prerenders a 404 without calling the API. */
export const BUILD_PLACEHOLDER = "__build__";

export const profileTag = (handle: string) => `profile:${handle}`;
export const athleteTag = (handle: string) => `athlete:${handle}`;
/** Shared by every cached "no such workout" answer: going public has to clear them. */
export const MISSING_WORKOUT_TAG = "workout:missing";

async function publicJson(path: string): Promise<unknown> {
  const response = await fetch(`${API_URL}${path}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GET ${path} answered ${response.status}`);
  return response.json();
}

/** null when the handle is unknown or the profile is private; the API does not say which. */
async function getPublicProfile(handle: string): Promise<PublicProfile | null> {
  "use cache";
  cacheLife("publicPage");
  cacheTag(profileTag(handle));
  const body = await publicJson(`/public/users/${encodeURIComponent(handle)}`);
  return body === null ? null : publicProfileSchema.parse(body);
}

async function getPublicWorkout(id: string): Promise<PublicWorkout | null> {
  "use cache";
  cacheLife("publicPage");
  const body = await publicJson(`/public/workouts/${encodeURIComponent(id)}`);
  if (body === null) {
    cacheTag(MISSING_WORKOUT_TAG);
    return null;
  }
  const workout = publicWorkoutSchema.parse(body);
  cacheTag(athleteTag(workout.athlete.handle));
  return workout;
}

/** The canonical spelling of a handle from the URL, or null when it cannot be one. */
export function canonicalHandle(raw: string): string | null {
  const parsed = handleSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Only well-formed addresses reach the cache and the API. */
export async function loadPublicProfile(handle: string): Promise<PublicProfile | null> {
  return canonicalHandle(handle) === handle ? getPublicProfile(handle) : null;
}

export async function loadPublicWorkout(id: string): Promise<PublicWorkout | null> {
  return z.uuid().safeParse(id).success ? getPublicWorkout(id.toLowerCase()) : null;
}
