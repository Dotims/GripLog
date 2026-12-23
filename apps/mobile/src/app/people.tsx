import { useRouter } from "expo-router";
import { LogIn, UserCheck, UserPlus } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { AppText, Button, EmptyState, Screen, SectionLabel, TextField } from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";
import { useSession } from "@/features/account/SessionProvider";
import { Avatar } from "@/features/profile/Avatar";
import { nameInitials } from "@/features/profile/avatar";
import {
  useSearchPeople,
  useSuggestedPeople,
  useToggleFollow,
  type PersonResult,
} from "@/features/social/api";
import { readableError } from "@/lib/api";

function PersonRow({ person, isFirst }: { person: PersonResult; isFirst: boolean }) {
  const toggle = useToggleFollow();
  const workouts = person.workoutCount === 1 ? "1 workout" : `${person.workoutCount} workouts`;
  return (
    <View style={[styles.row, !isFirst && styles.divider]}>
      <Avatar uri={null} initials={nameInitials(person.name)} size={44} />
      <View style={styles.flex}>
        <AppText variant="bold" numberOfLines={1}>
          {person.name}
        </AppText>
        <AppText variant="label" color={Colors.muted}>
          {workouts}
        </AppText>
      </View>
      {/* Grey: a list of red buttons would leave the screen without one main action. */}
      <Button
        label={person.followedByMe ? "Following" : "Follow"}
        icon={person.followedByMe ? UserCheck : UserPlus}
        size="sm"
        variant={person.followedByMe ? "ghost" : "secondary"}
        onPress={() => toggle.mutate({ id: person.id, following: person.followedByMe })}
      />
    </View>
  );
}

function PeopleList({ people }: { people: PersonResult[] }) {
  return (
    <Animated.View entering={FadeIn.duration(200)}>
      {people.map((person, index) => (
        <PersonRow key={person.id} person={person} isFirst={index === 0} />
      ))}
    </Animated.View>
  );
}

export default function PeopleScreen() {
  const router = useRouter();
  const { user } = useSession();
  const [query, setQuery] = useState("");
  const searching = query.trim().length >= 2;
  const results = useSearchPeople(query);
  const suggested = useSuggestedPeople();
  const shown = searching ? results : suggested;

  if (!user) {
    return (
      <Screen scroll edges={[]}>
        <EmptyState
          title="Sign in to find friends"
          message="Follow friends and see their workouts in your feed."
          action={
            <Button label="Sign in" icon={LogIn} onPress={() => router.replace("/account")} />
          }
        />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={[]}>
      <TextField
        label="Search"
        value={query}
        onChangeText={setQuery}
        placeholder="A friend's name"
        autoCapitalize="words"
        returnKeyType="search"
      />

      <SectionLabel>{searching ? "Results" : "Suggested for you"}</SectionLabel>

      {shown.isLoading ? <ActivityIndicator color={Colors.muted} /> : null}
      {shown.error ? (
        <AppText color={Colors.error} accessibilityRole="alert">
          {readableError(shown.error)}
        </AppText>
      ) : null}
      {shown.data?.length === 0 ? (
        <AppText color={Colors.muted}>
          {searching ? "Nobody by that name yet." : "You already follow everyone here."}
        </AppText>
      ) : null}
      {shown.data && shown.data.length > 0 ? <PeopleList people={shown.data} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  flex: {
    flex: 1,
  },
});
