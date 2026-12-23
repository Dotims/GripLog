import { createContext, use, type ReactNode } from "react";

import { readableError } from "@/lib/api";
import { IS_STATIC_HOST } from "@/lib/static-host";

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

const NO_SERVER = "This copy of GripLog runs without a server";

/** What a build without a server answers: nobody is signed in, and nothing is asked. */
const SIGNED_OUT: Session = {
  user: null,
  isLoading: false,
  signIn: async () => NO_SERVER,
  signUp: async () => NO_SERVER,
  signInDemo: async () => NO_SERVER,
  signOut: async () => {},
};

export function SessionProvider({ children }: { children: ReactNode }) {
  if (IS_STATIC_HOST) return <SessionContext value={SIGNED_OUT}>{children}</SessionContext>;
  return <ServerSession>{children}</ServerSession>;
}

function ServerSession({ children }: { children: ReactNode }) {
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
