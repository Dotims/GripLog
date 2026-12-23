import { Check } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, Radii, Spacing } from "@/constants/theme";
import { holdDialogs } from "@/lib/dialog";

import { AppText } from "./AppText";

export type SheetOption = {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  selected?: boolean;
};

type OptionsSheetProps = {
  visible: boolean;
  title?: string;
  options: SheetOption[];
  onClose: () => void;
};

const CLOSE_MS = 200;

export function OptionsSheet({ visible, title, options, onClose }: OptionsSheetProps) {
  const insets = useSafeAreaInsets();
  // The modal stays up a moment after closing, so the sheet can slide away.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    if (visible || !mounted) return;
    const timer = setTimeout(() => setMounted(false), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [visible, mounted]);
  // An option may ask for a dialog; it waits until this sheet has left the screen.
  useEffect(() => (mounted ? holdDialogs() : undefined), [mounted]);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      {visible ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(CLOSE_MS)}
          style={styles.backdrop}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
          />
        </Animated.View>
      ) : null}
      {visible ? (
        <Animated.View
          entering={SlideInDown.springify().damping(24).stiffness(240)}
          exiting={SlideOutDown.duration(CLOSE_MS)}
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}
          accessibilityViewIsModal
        >
          <View style={styles.grabber} />
          {title ? (
            <AppText
              variant="label"
              color={Colors.muted}
              accessibilityRole="header"
              style={styles.title}
            >
              {title}
            </AppText>
          ) : null}
          {options.map((option) => (
            <Pressable
              key={option.label}
              // One of several choices is a radio button; an action is a button.
              accessibilityRole={option.selected === undefined ? "button" : "radio"}
              aria-checked={option.selected}
              onPress={() => {
                onClose();
                option.onPress();
              }}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            >
              <AppText
                variant="heading"
                color={option.destructive ? Colors.error : Colors.text}
                style={styles.flex}
              >
                {option.label}
              </AppText>
              {option.selected ? <Check color={Colors.text} size={20} strokeWidth={2.4} /> : null}
            </Pressable>
          ))}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [styles.option, styles.cancel, pressed && styles.pressed]}
          >
            <AppText variant="heading" color={Colors.muted}>
              Cancel
            </AppText>
          </Pressable>
        </Animated.View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.overlay,
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    backgroundColor: Colors.surfaceRaised,
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.faint,
    marginBottom: Spacing.md,
  },
  title: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    minHeight: 50,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.sm,
  },
  pressed: {
    backgroundColor: Colors.surfaceAlt,
  },
  flex: {
    flex: 1,
  },
  cancel: {
    justifyContent: "center",
    marginTop: Spacing.xs,
  },
});
