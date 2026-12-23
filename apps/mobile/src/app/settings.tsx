import { formatClock, type WeightUnit } from "@griplog/core";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Cloud, Minus, Plus, Target, Upload } from "lucide-react-native";
import { useState } from "react";
import { Platform, StyleSheet, Switch, View } from "react-native";

import {
  AppText,
  Button,
  IconButton,
  ListRow,
  Screen,
  SectionLabel,
  SegmentedControl,
  TextField,
} from "@/components/ui";
import { Colors, Spacing, tabular } from "@/constants/theme";
import { useDatabase } from "@/db/DatabaseProvider";
import { useProfile } from "@/features/profile/hooks";
import { usePreferences } from "@/features/profile/PreferencesProvider";
import { updateProfile } from "@/features/profile/repository";

const UNITS = [
  { value: "kg", label: "Kilograms" },
  { value: "lb", label: "Pounds" },
] as const;

const REST_STEP = 15;

export default function SettingsScreen() {
  const router = useRouter();
  const db = useDatabase();
  const profile = useProfile();
  const {
    unit,
    setUnit,
    defaultRestSeconds,
    setDefaultRestSeconds,
    soundsEnabled,
    setSoundsEnabled,
  } = usePreferences();
  const [firstName, setFirstName] = useState(profile?.firstName ?? "");
  const [lastName, setLastName] = useState(profile?.lastName ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");

  const dirty =
    firstName !== (profile?.firstName ?? "") ||
    lastName !== (profile?.lastName ?? "") ||
    bio !== (profile?.bio ?? "");

  return (
    <Screen scroll edges={[]} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <SectionLabel>Profile</SectionLabel>
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField
              label="First name"
              value={firstName}
              onChangeText={setFirstName}
              autoCapitalize="words"
            />
          </View>
          <View style={styles.flex}>
            <TextField
              label="Last name"
              value={lastName}
              onChangeText={setLastName}
              autoCapitalize="words"
            />
          </View>
        </View>
        <TextField
          label="Bio"
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={300}
          placeholder="Chasing a 100 kg bench."
        />
        <Button
          label="Save profile"
          disabled={!dirty}
          onPress={() =>
            updateProfile(db, {
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              bio: bio.trim() || null,
            })
          }
        />
      </View>

      <View style={styles.section}>
        <SectionLabel>Training</SectionLabel>
        <View style={styles.field}>
          <AppText variant="label" color={Colors.muted}>
            Units
          </AppText>
          <SegmentedControl<WeightUnit> options={UNITS} value={unit} onChange={setUnit} />
        </View>

        <View style={styles.setting}>
          <View style={styles.flex}>
            <AppText variant="bold">Default rest timer</AppText>
            <AppText variant="label" color={Colors.muted}>
              Starts when you tick a set.
            </AppText>
          </View>
          <IconButton
            icon={Minus}
            label="Shorter rest"
            tone="surface"
            onPress={() => setDefaultRestSeconds(Math.max(0, defaultRestSeconds - REST_STEP))}
          />
          <AppText
            variant="heading"
            align="center"
            style={styles.restValue}
            accessibilityLabel={
              defaultRestSeconds === 0
                ? "Rest timer off"
                : `Rest ${formatClock(defaultRestSeconds)}`
            }
            accessibilityLiveRegion="polite"
          >
            {defaultRestSeconds === 0 ? "Off" : formatClock(defaultRestSeconds)}
          </AppText>
          <IconButton
            icon={Plus}
            label="Longer rest"
            tone="surface"
            onPress={() => setDefaultRestSeconds(Math.min(600, defaultRestSeconds + REST_STEP))}
          />
        </View>

        <View style={[styles.setting, styles.divider]}>
          <View style={styles.flex}>
            <AppText variant="bold">Sound effects</AppText>
            <AppText variant="label" color={Colors.muted}>
              A tick for each set, a chime when rest is over, a fanfare for records. Quiet when the
              phone is on silent.
            </AppText>
          </View>
          <Switch
            value={soundsEnabled}
            onValueChange={setSoundsEnabled}
            trackColor={{ false: Colors.faint, true: Colors.text }}
            thumbColor={soundsEnabled ? Colors.background : Colors.text}
            ios_backgroundColor={Colors.faint}
            // The browser build colours the thumb of a switch that is on with its own prop.
            {...(Platform.OS === "web" ? { activeThumbColor: Colors.background } : null)}
            accessibilityLabel="Sound effects"
          />
        </View>
      </View>

      <View>
        <ListRow
          title="Weekly goal and lift goal"
          left={<Target color={Colors.muted} size={20} strokeWidth={2} />}
          divider={false}
          onPress={() => router.push("/goals")}
        />
        <ListRow
          title="Account and sync"
          left={<Cloud color={Colors.muted} size={20} strokeWidth={2} />}
          onPress={() => router.push("/account")}
        />
        <ListRow
          title="Import from Hevy"
          left={<Upload color={Colors.muted} size={20} strokeWidth={2} />}
          onPress={() => router.push("/import")}
        />
      </View>

      <AppText variant="label" color={Colors.muted}>
        GripLog {Constants.expoConfig?.version ?? ""}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.xxl,
  },
  section: {
    gap: Spacing.md,
  },
  row: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  field: {
    gap: 6,
  },
  setting: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  divider: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  restValue: {
    minWidth: 48,
    ...tabular,
  },
});
