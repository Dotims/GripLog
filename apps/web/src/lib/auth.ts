import { createAuthClient } from "better-auth/client";

/** No base URL: the browser talks to its own origin and Next forwards /api/auth to the API. */
export const authClient = createAuthClient();
