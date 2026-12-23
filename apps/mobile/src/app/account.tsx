import { useMutation } from "@tanstack/react-query";
import { CloudUpload, LogOut, RefreshCw } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import {
  AppText,
  Button,
  Screen,
  SectionLabel,
  SegmentedControl,
  TextField,
} from "@/components/ui";
import { Colors, Spacing, tabular } from "@/constants/theme";
import { useDatabase } from "@/db/DatabaseProvider";
import { useLiveQuery } from "@/db/use-live-query";
import { syncOutbox } from "@/db/schema";
import { useSession } from "@/features/account/SessionProvider";
import { DemoAccountCard } from "@/features/demo/DemoAccountCard";
import { IS_DEMO_BUILD } from "@/features/demo/seed-demo";
import { blockedChanges, pendingChangeCount } from "@/features/sync/outbox";
import { runSync, useSyncState } from "@/features/sync/sync-state";
import { readableError } from "@/lib/api";
import { formatTime } from "@/lib/dates";
import { queryClient } from "@/lib/query-client";
import { IS_STATIC_HOST } from "@/lib/static-host";

const MODES = [
  { value: "signIn", label: "Sign in" },
  { value: "signUp", label: "Create account" },
] as const;

export default function AccountScreen() {
  const { user } = useSession();
  return (
    <Screen scroll edges={[]} contentContainerStyle={styles.content}>
      {user ? <SignedIn /> : IS_STATIC_HOST ? <NoServer /> : <SignInForm />}
    </Screen>
  );
}

/** A build on a file host has no server, so there is nothing to sign in to. */
function NoServer() {
  return (
    <View style={styles.block}>
      <AppText variant="title" accessibilityRole="header">
        This copy runs without a server
      </AppText>
      <AppText color={Colors.muted}>
        Everything here is kept by SQLite inside this browser tab. Accounts, sync between devices
        and the Friends feed need the GripLog server, which the installed app talks to.
      </AppText>
    </View>
  );
}

function SignInForm() {
  const { signIn, signUp } = useSession();
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = useMutation({
    mutationFn: async () => {
      const error =
        mode === "signIn"
          ? await signIn(email.trim(), password)
          : await signUp(name.trim(), email.trim(), password);
      if (error) throw new Error(error);
    },
  });

  return (
    <>
      {IS_DEMO_BUILD ? <DemoAccountCard /> : null}
      <View style={styles.block}>
        <AppText variant="title" accessibilityRole="header">
          Your data stays on this phone
        </AppText>
        <AppText color={Colors.muted}>
          An account is optional. It backs your workouts up, keeps them in sync across devices and
          lets friends follow your training.
        </AppText>
      </View>
      <View style={styles.form}>
        <SegmentedControl options={MODES} value={mode} onChange={setMode} />
        {mode === "signUp" ? (
          <TextField
            label="Name"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            autoComplete="name"
          />
        ) : null}
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === "signUp" ? "new-password" : "password"}
        />
        {mode === "signUp" ? (
          <AppText variant="label" color={Colors.muted}>
            At least 8 characters.
          </AppText>
        ) : null}
        {submit.error ? (
          <AppText color={Colors.error} accessibilityRole="alert">
            {readableError(submit.error)}
          </AppText>
        ) : null}
      </View>
      <Button
        label={mode === "signIn" ? "Sign in" : "Create account"}
        size="lg"
        loading={submit.isPending}
        disabled={!email || password.length < 8 || (mode === "signUp" && !name)}
        onPress={() => submit.mutate()}
      />
    </>
  );
}

function SignedIn() {
  const db = useDatabase();
  const { user, signOut } = useSession();
  const { status, lastSyncedAt, lastError, readOnly } = useSyncState();
  const pending = useLiveQuery(() => pendingChangeCount(db), [syncOutbox]);
  const blocked = useLiveQuery(() => blockedChanges(db).length, [syncOutbox]);

  const syncNow = useMutation({
    mutationFn: () => runSync(db),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["feed"] }),
  });

  const lastSync =
    status === "syncing"
      ? "Now"
      : lastSyncedAt
        ? formatTime(new Date(lastSyncedAt).toISOString())
        : "Not yet";

  return (
    <>
      <View style={styles.block}>
        <AppText variant="label" color={Colors.muted}>
          Signed in as
        </AppText>
        <AppText variant="title" accessibilityRole="header">
          {user?.name}
        </AppText>
        <AppText color={Colors.muted}>{user?.email}</AppText>
      </View>

      <View style={styles.form}>
        <SectionLabel>Sync</SectionLabel>
        <View>
          <View style={styles.fact}>
            <AppText color={Colors.muted} style={styles.flex}>
              Waiting to go out
            </AppText>
            <AppText variant="bold" style={tabular}>
              {pending} {pending === 1 ? "change" : "changes"}
            </AppText>
          </View>
          <View style={[styles.fact, styles.divider]}>
            <AppText color={Colors.muted} style={styles.flex}>
              Last sync
            </AppText>
            <AppText variant="bold" style={tabular}>
              {lastSync}
            </AppText>
          </View>
        </View>
        {blocked > 0 ? (
          <AppText color={Colors.muted}>
            {blocked} {blocked === 1 ? "change has" : "changes have"} values the server does not
            accept and {blocked === 1 ? "waits" : "wait"} until you edit{" "}
            {blocked === 1 ? "it" : "them"}.
          </AppText>
        ) : null}
        {readOnly ? (
          <AppText color={Colors.muted}>
            This is the shared demo account. It can be read by everyone and changed by no one, so
            what you log stays on this device.
          </AppText>
        ) : null}
        {status === "error" && lastError ? (
          <View style={styles.error} accessibilityRole="alert">
            <CloudUpload color={Colors.error} size={18} strokeWidth={2} />
            <AppText color={Colors.error} style={styles.flex}>
              {lastError}. Changes stay queued and go out next time.
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          label="Sync now"
          icon={RefreshCw}
          size="lg"
          loading={syncNow.isPending || status === "syncing"}
          onPress={() => syncNow.mutate()}
        />
        <Button label="Sign out" icon={LogOut} variant="danger" onPress={signOut} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.xl,
  },
  block: {
    gap: Spacing.xs,
  },
  form: {
    gap: Spacing.md,
  },
  fact: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  actions: {
    gap: Spacing.sm,
  },
  error: {
    flexDirection: "row",
    gap: Spacing.sm,
    alignItems: "flex-start",
  },
  flex: {
    flex: 1,
  },
});
