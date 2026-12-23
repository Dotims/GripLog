import { handleSchema } from "@griplog/core";
import { zValidator } from "@hono/zod-validator";
import type { Context } from "hono";
import { Hono } from "hono";
import { z } from "zod";

import type { AppEnv } from "../http/types";
import { publicProfile } from "./profile";
import { publicWorkout } from "./workout";

// One answer for a private, a missing and a malformed id, so the API never says which it was.
const notFound = (c: Context) => c.json({ error: "Not found" }, 404);

const param = <T extends z.ZodType>(schema: T) =>
  zValidator("param", schema, (result, c) => (result.success ? undefined : notFound(c)));

/** Read-only and without a session: only what users with a public profile chose to show. */
export const publicRoutes = new Hono<AppEnv>()
  .get("/users/:handle", param(z.object({ handle: handleSchema })), async (c) => {
    const profile = await publicProfile(c.var.db, c.req.valid("param").handle);
    return profile ? c.json(profile) : notFound(c);
  })
  .get("/workouts/:id", param(z.object({ id: z.uuid() })), async (c) => {
    const workout = await publicWorkout(c.var.db, c.req.valid("param").id);
    return workout ? c.json(workout) : notFound(c);
  });
