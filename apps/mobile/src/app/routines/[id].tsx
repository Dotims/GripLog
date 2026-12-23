import { formatClock } from "@griplog/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pencil, Play, Trash2 } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { AppText, Button, Screen } from "@/components/ui";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { useDatabase } from "@/db/DatabaseProvider";
import { ExerciseImage } from "@/features/exercises/ExerciseImage";
import { SupersetTag } from "@/features/active-workout/SupersetTag";
import { restsAfter, supersetLetters } from "@/features/active-workout/supersets";
import { useStartWorkout } from "@/features/active-workout/use-start-workout";
import { usePreferences } from "@/features/profile/PreferencesProvider";
import { useRoutine } from "@/features/routines/hooks";
import { deleteRoutine } from "@/features/routines/repository";
import { planLine } from "@/features/routines/plan-line";
import { useRoutineDraft } from "@/features/routines/routine-draft";
import { confirm } from "@/lib/dialog";

export default function RoutineDetailScreen() {
  const router = useRouter();
  const db = useDatabase();
  const { unit, defaultRestSeconds } = usePreferences();
  const { id } = useLocalSearchParams<{ id: string }>();
  const routine = useRoutine(id);
  const { startRoutine } = useStartWorkout();

  if (!routine || routine.deletedAt) {
    return (
      <Screen edges={[]}>
        <AppText color={Colors.muted} style={styles.missing}>
          This routine was deleted.
        </AppText>
      </Screen>
    );
  }

  const letters = supersetLetters(routine.exercises);

  const edit = () => {
    useRoutineDraft.getState().open({
      id: routine.id,
      name: routine.name,
      notes: routine.notes,
      isNew: false,
      exercises: routine.exercises.map((e) => ({
        id: e.id,
        exerciseId: e.exerciseId,
        name: e.exercise.name,
        trackingType: e.exercise.trackingType,
        restSeconds: e.restSeconds,
        notes: e.notes,
        supersetId: e.supersetId,
        sets: e.sets.map(
          ({ id: setId, type, weightKg, reps, repsMax, durationSeconds, distanceMeters }) => ({
            id: setId,
            type,
            weightKg,
            reps,
            repsMax,
            durationSeconds,
            distanceMeters,
          }),
        ),
      })),
    });
    router.push("/routines/edit");
  };

  const remove = () =>
    confirm({
      title: `Delete ${routine.name}?`,
      message: "Workouts you already did from it stay in your history.",
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () => {
        deleteRoutine(db, routine.id);
        router.back();
      },
    });

  return (
    <Screen scroll edges={[]} contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <AppText variant="display" accessibilityRole="header">
          {routine.name}
        </AppText>
        <AppText color={Colors.muted}>
          {routine.exercises.length} {routine.exercises.length === 1 ? "exercise" : "exercises"}
        </AppText>
        {routine.notes ? <AppText color={Colors.muted}>{routine.notes}</AppText> : null}
      </View>

      <Button
        label="Start routine"
        icon={Play}
        size="lg"
        onPress={() => startRoutine(routine.id)}
        disabled={routine.exercises.length === 0}
      />

      <View>
        {routine.exercises.map((exercise, index) => (
          <View key={exercise.id} style={[styles.exercise, index > 0 && styles.divider]}>
            <ExerciseImage
              exerciseId={exercise.exerciseId}
              trackingType={exercise.exercise.trackingType}
              name={exercise.exercise.name}
              style={styles.thumb}
            />
            <View style={styles.flex}>
              <AppText variant="bold">{exercise.exercise.name}</AppText>
              <AppText variant="label" color={Colors.muted}>
                {planLine(exercise.sets, exercise.exercise.trackingType, unit) || "No sets yet"}
                {" · "}
                {restsAfter(routine.exercises, exercise.id)
                  ? `rest ${formatClock(exercise.restSeconds ?? defaultRestSeconds)}`
                  : "no rest"}
              </AppText>
              {exercise.supersetId !== null && letters.has(exercise.supersetId) ? (
                <SupersetTag letter={letters.get(exercise.supersetId)!} />
              ) : null}
            </View>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <Button label="Edit routine" icon={Pencil} variant="secondary" onPress={edit} />
        <Button label="Delete routine" icon={Trash2} variant="danger" onPress={remove} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  missing: {
    padding: Spacing.gutter,
  },
  content: {
    gap: Spacing.xl,
  },
  heading: {
    gap: Spacing.xs,
  },
  exercise: {
    flexDirection: "row",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    alignItems: "center",
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: Radii.sm,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  actions: {
    gap: Spacing.sm,
  },
});
