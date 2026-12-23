import { Search, X } from "lucide-react-native";
import { useDeferredValue, useState, type ReactElement } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";

import { Appear, AppText, Chip } from "@/components/ui";
import { Colors, Fonts, Radii, Spacing } from "@/constants/theme";

import { COMMON_EXERCISE_IDS } from "@/features/import/hevy-exercise-map";

import { animationUrl, MUSCLE_GROUPS } from "./catalogue";
import { ExerciseRow } from "./ExerciseRow";
import { filterExercises, libraryExercises, sortByUsage } from "./filter";
import { useExercises, useExerciseTrends, useExerciseUsage } from "./hooks";
import type { ExerciseListItem } from "./repository";

type ExerciseBrowserProps = {
  onSelect: (exercise: ExerciseListItem) => void;
  selectedIds?: ReadonlySet<string>;
  header?: ReactElement;
  bottomInset?: number;
};

export function ExerciseBrowser({
  onSelect,
  selectedIds,
  header,
  bottomInset = 0,
}: ExerciseBrowserProps) {
  const usage = useExerciseUsage();
  const trends = useExerciseTrends();
  const exercises = libraryExercises(
    useExercises(),
    usage,
    (id) => animationUrl(id) !== undefined,
    COMMON_EXERCISE_IDS,
  );
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);

  const visible = sortByUsage(filterExercises(exercises, deferredQuery, muscle), usage);

  return (
    <FlatList
      data={visible}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[styles.content, { paddingBottom: Spacing.xxl + bottomInset }]}
      initialNumToRender={12}
      windowSize={7}
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          <View style={styles.search}>
            <Search color={Colors.muted} size={18} strokeWidth={2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={`Search ${exercises.length} exercises`}
              placeholderTextColor={Colors.muted}
              selectionColor={Colors.accent}
              keyboardAppearance="dark"
              style={styles.searchInput}
              autoCorrect={false}
              accessibilityLabel="Search exercises"
              testID="exercise-search"
            />
            {query ? (
              <Pressable
                onPress={() => setQuery("")}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={14}
              >
                <X color={Colors.muted} size={18} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chips}
            keyboardShouldPersistTaps="handled"
          >
            <Chip label="All" selected={muscle === null} onPress={() => setMuscle(null)} />
            {MUSCLE_GROUPS.map((group) => (
              <Chip
                key={group}
                label={group}
                selected={muscle === group}
                onPress={() => setMuscle(muscle === group ? null : group)}
              />
            ))}
          </ScrollView>
          <AppText variant="label" color={Colors.muted}>
            {visible.length} {visible.length === 1 ? "exercise" : "exercises"}
          </AppText>
        </View>
      }
      renderItem={({ item, index }) => (
        <Appear index={index}>
          <ExerciseRow
            exercise={item}
            onPress={() => onSelect(item)}
            selected={selectedIds?.has(item.id)}
            uses={usage.get(item.id)}
            // The picker ticks rows; the trend belongs to the library list.
            trend={selectedIds ? undefined : trends.get(item.id)}
          />
        </Appear>
      )}
      ListEmptyComponent={
        <AppText color={Colors.muted} style={styles.empty}>
          Nothing matches. Try fewer words or another muscle.
        </AppText>
      }
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
  },
  header: {
    gap: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 14,
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radii.md,
    borderCurve: "continuous",
  },
  searchInput: {
    flex: 1,
    alignSelf: "stretch",
    paddingVertical: 0,
    color: Colors.text,
    fontFamily: Fonts.regular,
    fontSize: 16,
  },
  // The filters scroll off the right edge of the screen, not off the margin.
  chipScroll: {
    marginRight: -Spacing.gutter,
  },
  chips: {
    gap: 6,
    paddingRight: Spacing.gutter,
  },
  empty: {
    paddingVertical: Spacing.xl,
  },
});
