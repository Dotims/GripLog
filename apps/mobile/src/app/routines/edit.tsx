import { useRouter } from "expo-router";
import { ChevronLeft, Plus } from "lucide-react-native";
import { useEffect } from "react";
import { BackHandler, Platform, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useShallow } from "zustand/react/shallow";

import {
  AppText,
  Button,
  EmptyState,
  IconButton,
  KeyboardToolbar,
  Screen,
  useScreenInsets,
} from "@/components/ui";
import { Colors, Fonts, Spacing } from "@/constants/theme";
import { useDatabase } from "@/db/DatabaseProvider";
import { usePreferences } from "@/features/profile/PreferencesProvider";
import { saveRoutine } from "@/features/routines/repository";
import { RoutineExerciseBlock } from "@/features/routines/RoutineExerciseBlock";
import { toRoutineInputFromDraft, useRoutineDraft } from "@/features/routines/routine-draft";
import { confirm } from "@/lib/dialog";

export default function RoutineEditorScreen() {
  const router = useRouter();
  const db = useDatabase();
  const { top } = useScreenInsets();
  const { unit, defaultRestSeconds } = usePreferences();
  // Ids only; each card subscribes to its own targets.
  const exerciseIds = useRoutineDraft(
    useShallow((state) => state.draft?.exercises.map((e) => e.id) ?? []),
  );
  const name = useRoutineDraft((state) => state.draft?.name);
  const isNew = useRoutineDraft((state) => state.draft?.isNew ?? true);
  const actions = useRoutineDraft.getState();

  const close = () => {
    actions.close();
    router.back();
  };

  const leave = () => {
    const draft = useRoutineDraft.getState().draft;
    const touched = draft && (draft.name.trim() !== "" || draft.exercises.length > 0);
    if (!touched) {
      close();
      return;
    }
    confirm({
      title: isNew ? "Discard this routine?" : "Discard your changes?",
      message: "What you set up here will be lost.",
      confirmLabel: "Discard",
      destructive: true,
      onConfirm: close,
    });
  };

  useEffect(() => {
    // The browser has no hardware back button, and react-native-web logs an error for asking.
    if (Platform.OS === "web") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  });

  if (name === undefined) {
    return (
      <Screen>
        <Button label="Close" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const canSave = name.trim().length > 0 && exerciseIds.length > 0;
  const save = () => {
    const draft = useRoutineDraft.getState().draft;
    if (!draft) return;
    saveRoutine(db, toRoutineInputFromDraft(draft));
    close();
  };
  const addExercises = () =>
    router.push({ pathname: "/workout/pick-exercise", params: { target: "routine" } });

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: top + Spacing.sm }]}>
        <IconButton icon={ChevronLeft} label="Back" onPress={leave} />
        <AppText variant="bold">{isNew ? "New routine" : "Edit routine"}</AppText>
        <Button label="Save" size="sm" disabled={!canSave} onPress={save} testID="save-routine" />
      </View>

      <Screen scroll edges={[]} contentContainerStyle={styles.content}>
        <View style={styles.intro}>
          <TextInput
            value={name}
            onChangeText={actions.rename}
            placeholder="Routine name"
            placeholderTextColor={Colors.muted}
            selectionColor={Colors.accent}
            keyboardAppearance="dark"
            returnKeyType="done"
            autoFocus={isNew}
            style={styles.name}
            accessibilityLabel="Routine name"
            testID="routine-name"
          />

          {exerciseIds.length === 0 ? (
            <EmptyState
              title="No exercises yet"
              message="Add the lifts you do on this day. Set targets per set, rep ranges and supersets after."
            />
          ) : (
            <AppText variant="label" color={Colors.muted}>
              Type a range like 8-12 for reps. Link exercises into a superset from the ••• menu.
            </AppText>
          )}
        </View>

        {exerciseIds.map((id, index) => (
          <Animated.View key={id} entering={FadeInDown.duration(260)}>
            <RoutineExerciseBlock
              exerciseId={id}
              unit={unit}
              defaultRestSeconds={defaultRestSeconds}
              isFirst={index === 0}
              isLast={index === exerciseIds.length - 1}
            />
          </Animated.View>
        ))}

        <View style={styles.footer}>
          <Button
            label="Add exercises"
            icon={Plus}
            size="lg"
            variant={exerciseIds.length === 0 ? "primary" : "secondary"}
            onPress={addExercises}
          />
        </View>
        <KeyboardToolbar />
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: Spacing.gutter - 10,
    paddingRight: Spacing.gutter,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
  },
  // Exercise blocks run edge to edge; the rest keeps the screen margin.
  content: {
    paddingHorizontal: 0,
    gap: 0,
  },
  intro: {
    paddingHorizontal: Spacing.gutter,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  footer: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
  },
  name: {
    color: Colors.text,
    fontFamily: Fonts.bold,
    fontSize: 30,
    letterSpacing: -0.6,
    paddingVertical: 0,
  },
});
