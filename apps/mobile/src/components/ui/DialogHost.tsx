import { useIsFocused } from "expo-router";
import { useId } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, Radii, Spacing } from "@/constants/theme";
import { closeDialog, DIALOG_CLOSE_MS, useDialogs } from "@/lib/dialog";

import { AppText } from "./AppText";
import { Button } from "./Button";

/**
 * Draws the dialogs asked for with confirm() and notify().
 * Every screen of the root stack has one and only the screen on top shows it,
 * because iOS presents a modal from the screen it sits in.
 */
export function DialogHost() {
  const focused = useIsFocused();
  const request = useDialogs((state) => (state.holds === 0 ? state.queue[0] : undefined));
  const closing = useDialogs((state) => state.closing);
  const insets = useSafeAreaInsets();
  const titleId = useId();
  const shown = focused && request !== undefined;
  const cancel = () => closeDialog(false);

  return (
    // Back on Android and Escape in the browser cancel; they never confirm.
    <Modal visible={shown} transparent animationType="none" onRequestClose={cancel}>
      {shown && !closing ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(DIALOG_CLOSE_MS)}
          style={styles.backdrop}
        >
          {/* Tapping outside cancels. Screen readers use the buttons instead. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={cancel}
            accessible={false}
            focusable={false}
            importantForAccessibility="no"
            testID="dialog-scrim"
          />
        </Animated.View>
      ) : null}
      {shown && !closing ? (
        <Animated.View
          key={request.id}
          entering={SlideInDown.springify().damping(24).stiffness(240)}
          exiting={SlideOutDown.duration(DIALOG_CLOSE_MS)}
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]}
          role="alertdialog"
          aria-modal
          aria-labelledby={titleId}
          accessibilityViewIsModal
          testID="dialog"
        >
          <View style={styles.text}>
            <AppText variant="title" nativeID={titleId} accessibilityRole="header">
              {request.title}
            </AppText>
            {request.message ? <AppText color={Colors.muted}>{request.message}</AppText> : null}
          </View>
          <View style={styles.actions}>
            <Button
              label={request.confirmLabel}
              variant={
                request.destructive ? "destructive" : request.cancelLabel ? "primary" : "secondary"
              }
              onPress={() => closeDialog(true)}
              testID="dialog-confirm"
            />
            {request.cancelLabel ? (
              <Button
                label={request.cancelLabel}
                variant="ghost"
                onPress={cancel}
                testID="dialog-cancel"
              />
            ) : null}
          </View>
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
    gap: Spacing.xl,
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.xl,
    backgroundColor: Colors.surfaceRaised,
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    borderCurve: "continuous",
  },
  text: {
    gap: Spacing.sm,
  },
  actions: {
    gap: Spacing.sm,
  },
});
