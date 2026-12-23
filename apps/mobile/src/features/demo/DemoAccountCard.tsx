import { useMutation } from "@tanstack/react-query";
import { Users } from "lucide-react-native";
import { StyleSheet } from "react-native";

import { AppText, Button, Card } from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";
import { useSession } from "@/features/account/SessionProvider";
import { readableError } from "@/lib/api";

/** One tap into the shared demo account, for a visitor who should not have to sign up. */
export function DemoAccountCard() {
  const { signInDemo } = useSession();
  const open = useMutation({
    mutationFn: async () => {
      const error = await signInDemo();
      if (error) throw new Error(error);
    },
  });

  return (
    <Card style={styles.card}>
      <AppText variant="heading">Just looking?</AppText>
      <AppText color={Colors.muted}>
        The demo account follows three other athletes, so the Friends feed has something in it. It
        is shared and read-only: what you log stays in this browser.
      </AppText>
      {open.error ? <AppText color={Colors.error}>{readableError(open.error)}</AppText> : null}
      <Button
        label="Use the demo account"
        icon={Users}
        variant="secondary"
        loading={open.isPending}
        onPress={() => open.mutate()}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
});
