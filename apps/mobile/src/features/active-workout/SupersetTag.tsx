import { Link2 } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { Colors } from "@/constants/theme";

/** "Superset A": the letter tells the groups apart, so no colour is needed. */
export function SupersetTag({ letter }: { letter: string }) {
  return (
    <View style={styles.badge}>
      <Link2 color={Colors.muted} size={13} strokeWidth={2.2} />
      <AppText variant="label" color={Colors.muted}>
        Superset {letter}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
});
