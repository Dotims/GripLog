import type { Auth } from "../auth";
import type { Database } from "../db/client";

export type SessionUser = Auth["$Infer"]["Session"]["user"];

/** Typed context for every Hono route: c.var.user is set by the session middleware. */
export type AppEnv = {
  Variables: {
    db: Database;
    user: SessionUser | null;
    /** May this caller write rows with ids from the demo range? Only the demo account, where one is set. */
    ownsDemoIds: boolean;
  };
};
