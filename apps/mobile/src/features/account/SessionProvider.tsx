import { createContext, use, type ReactNode } from "react";

import { readableError } from "@/lib/api";

import { authClient } from "./auth-client";

type SessionUser = { id: string; name: string; email: string };

type Session = {
  user: SessionUser | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (name: string, email: string, password: string) => Promise<string | null>;
  /** Opens the shared, read-only demo account. Only a server set up for the demo has one. */
  signInDemo: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { data, isPending, refetch } = authClient.useSession();

  const value: Session = {
    user: data?.user ? { id: data.user.id, name: data.user.name, email: data.user.email } : null,
    isLoading: isPending,
    // Both return an error message, or null on success.
    signIn: async (email, password) => {
      const { error } = await authClient.signIn.email({ email, password });
      return error ? readableError(error.message, "Could not sign in") : null;
    },
    signUp: async (name, email, password) => {
      const { error } = await authClient.signUp.email({ name, email, password });
      return error ? readableError(error.message, "Could not create the account") : null;
    },
    signInDemo: async () => {
      // The empty object makes it a JSON request; the server takes no other kind.
      const { error } = await authClient.$fetch("/sign-in/demo", { method: "POST", body: {} });
      if (error) return readableError(error.message, "Could not open the demo account");
      // The client refreshes the session after its own sign-in calls only.
      await refetch();
      return null;
    },
    signOut: async () => {
      await authClient.signOut();
    },
  };

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error("useSession must be used inside <SessionProvider>");
  return session;
}
