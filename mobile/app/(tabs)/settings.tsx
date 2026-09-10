import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AppHeader from "../../components/AppHeader";
import {
  cancelAllReminders,
  getReminderMinutes,
  REMINDER_OPTIONS,
  REMINDER_TIMING_KEY,
  requestNotificationPermissions,
  scheduleAllReminders,
} from "../../services/notificationService";
import {
  TIME_TO_LEAVE_KEY,
  HOME_ROOM_KEY,
  getHomeRoom,
  scheduleAllTimeToLeaveReminders,
  EXAM_REMINDER_KEY,
  EXAM_REMINDER_TIMING_KEY,
  EXAM_REMINDER_OPTIONS,
  getExamReminderDays,
  scheduleAllExamReminders,
} from "../../services/notificationService";
import { useColors } from "../../styles/colors";
import { radius } from "../../styles/radius";
import { useTheme } from "../../contexts/ThemeContext";

import { router } from "expo-router";
import { logout } from "../../services/auth";
import { EventItem } from "../../types/event";

const PREF_KEY = "pref_push_notifications";

export default function SettingsScreen() {
  const colors = useColors();
  const { isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [pushEnabled, setPushEnabled] = useState(true);
  const [adeSync, setAdeSync] = useState(true);
  const [offlineCache, setOfflineCache] = useState(true);
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [timeToLeaveEnabled, setTimeToLeaveEnabled] = useState(true);
  const [homeRoom, setHomeRoom] = useState("");
  const [examReminderEnabled, setExamReminderEnabled] = useState(true);
  const [examReminderDays, setExamReminderDays] = useState(1);

  useEffect(() => {
    AsyncStorage.getItem(PREF_KEY).then((val: string | null) => {
      if (val !== null) setPushEnabled(val === "true");
    });
    getReminderMinutes().then(setReminderMinutes);
    AsyncStorage.getItem(TIME_TO_LEAVE_KEY).then((val) => {
      if (val !== null) setTimeToLeaveEnabled(val !== "false");
    });
    getHomeRoom().then(setHomeRoom);
    AsyncStorage.getItem(EXAM_REMINDER_KEY).then((val) => {
      if (val !== null) setExamReminderEnabled(val !== "false");
    });
    getExamReminderDays().then(setExamReminderDays);
  }, []);

  async function handleTimingChange(minutes: number) {
    setReminderMinutes(minutes);
    await AsyncStorage.setItem(REMINDER_TIMING_KEY, String(minutes));
  }

  async function handlePushToggle(value: boolean) {
    setPushEnabled(value);
    await AsyncStorage.setItem(PREF_KEY, String(value));
    if (value) {
      const granted = await requestNotificationPermissions();
      if (!granted) {
        setPushEnabled(false);
        await AsyncStorage.setItem(PREF_KEY, "false");
        return;
      }
    } else {
      await cancelAllReminders();
    }
  }

  async function handleTimeToLeaveToggle(value: boolean) {
    setTimeToLeaveEnabled(value);
    await AsyncStorage.setItem(TIME_TO_LEAVE_KEY, String(value));
  }

  async function handleHomeRoomChange(value: string) {
    setHomeRoom(value);
    await AsyncStorage.setItem(HOME_ROOM_KEY, value.trim().toUpperCase());
  }

  async function handleExamReminderToggle(value: boolean) {
    setExamReminderEnabled(value);
    await AsyncStorage.setItem(EXAM_REMINDER_KEY, String(value));
  }

  async function handleExamReminderDaysChange(days: number) {
    setExamReminderDays(days);
    await AsyncStorage.setItem(EXAM_REMINDER_TIMING_KEY, String(days));
  }

  return (
    <SafeAreaView style={styles.screen}>
      <AppHeader />

      <View style={styles.pageTitle}>
        <Text style={styles.title}>Settings</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <View style={styles.largeAvatar}>
            <Text style={styles.largeAvatarText}>J</Text>
          </View>
          <View>
            <Text style={styles.profileName}>Jeeyun Song</Text>
            <Text style={styles.profileMeta}>IMMAA1GC01 · UT Capitole</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>App preferences</Text>

        <SettingRow
          icon={isDark ? "moon-outline" : "sunny-outline"}
          title="Dark theme"
          subtitle="Switch to a darker colour scheme"
          value={isDark}
          onToggle={toggleTheme}
          colors={colors}
          styles={styles}
        />

        <SettingRow
          icon="notifications-outline"
          title="Push notifications"
          subtitle="Get reminded before each class"
          value={pushEnabled}
          onToggle={handlePushToggle}
          colors={colors}
          styles={styles}
        />

        {pushEnabled && (
          <ReminderTimingRow
            selected={reminderMinutes}
            onSelect={handleTimingChange}
            styles={styles}
            colors={colors}
          />
        )}

        <SettingRow
          icon="walk-outline"
          title="Time to leave"
          subtitle="Notify when it's time to head to your next class"
          value={timeToLeaveEnabled}
          onToggle={handleTimeToLeaveToggle}
          colors={colors}
          styles={styles}
        />


        <SettingRow
          icon="school-outline"
          title="Exam reminders"
          subtitle="Get notified before upcoming exams"
          value={examReminderEnabled}
          onToggle={handleExamReminderToggle}
          colors={colors}
          styles={styles}
        />

        {examReminderEnabled && (
          <ExamReminderTimingRow
            selected={examReminderDays}
            onSelect={handleExamReminderDaysChange}
            styles={styles}
            colors={colors}
          />
        )}

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={async () => {
            await logout();
            router.replace("/login");
          }}
        >
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

type Colors = ReturnType<typeof useColors>;
type Styles = ReturnType<typeof makeStyles>;

function SettingRow({
  icon, title, subtitle, value, onToggle, colors, styles,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  value: boolean;
  onToggle: (v: boolean) => void;
  colors: Colors;
  styles: Styles;
}) {
  return (
    <View style={styles.settingCard}>
      <View style={styles.settingIcon}>
        <Ionicons name={icon} size={22} color={colors.blue} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>
      <Switch value={value} onValueChange={onToggle} trackColor={{ true: colors.blue }} />
    </View>
  );
}

function ExamReminderTimingRow({
  selected, onSelect, styles, colors,
}: {
  selected: number;
  onSelect: (days: number) => void;
  styles: Styles;
  colors: Colors;
}) {
  const labels: Record<number, string> = { 1: "1 day", 3: "3 days", 7: "1 week" };
  return (
    <View style={styles.timingCard}>
      <View style={styles.settingIcon}>
        <Ionicons name="calendar-outline" size={22} color={colors.blue} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.settingTitle}>Remind me before exam</Text>
        <View style={styles.timingOptions}>
          {EXAM_REMINDER_OPTIONS.map((days) => (
            <TouchableOpacity
              key={days}
              style={[styles.timingChip, selected === days && styles.timingChipActive]}
              onPress={() => onSelect(days)}
            >
              <Text style={[styles.timingChipText, selected === days && styles.timingChipTextActive]}>
                {labels[days]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

function ReminderTimingRow({
  selected, onSelect, styles, colors,
}: {
  selected: number;
  onSelect: (minutes: number) => void;
  styles: Styles;
  colors: Colors;
}) {
  return (
    <View style={styles.timingCard}>
      <View style={styles.settingIcon}>
        <Ionicons name="alarm-outline" size={22} color={colors.blue} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.settingTitle}>Remind me before class</Text>
        <View style={styles.timingOptions}>
          {REMINDER_OPTIONS.map((mins) => (
            <TouchableOpacity
              key={mins}
              style={[styles.timingChip, selected === mins && styles.timingChipActive]}
              onPress={() => onSelect(mins)}
            >
              <Text style={[styles.timingChipText, selected === mins && styles.timingChipTextActive]}>
                {mins} min
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

export async function rescheduleIfEnabled(events: EventItem[]) {
  const val = await AsyncStorage.getItem(PREF_KEY);
  if (val !== "false") {
    await scheduleAllReminders(events);
    scheduleAllTimeToLeaveReminders(events);
    scheduleAllExamReminders(events);
  }
}

function makeStyles(colors: Colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 18 },
    pageTitle: { marginTop: 14 },
    title: { color: colors.text, fontSize: 30, fontWeight: "900", marginTop: 2 },
    content: { paddingBottom: 130 },
    profileCard: {
      backgroundColor: colors.card,
      borderRadius: radius.xl,
      padding: 20,
      marginTop: 22,
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    largeAvatar: {
      width: 58, height: 58, borderRadius: radius.full,
      backgroundColor: "#D9E8D8", alignItems: "center", justifyContent: "center",
    },
    largeAvatarText: { fontSize: 22, fontWeight: "900", color: "#111827" },
    profileName: { color: colors.text, fontSize: 18, fontWeight: "900" },
    profileMeta: { color: colors.muted, marginTop: 4 },
    sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "900", marginTop: 24, marginBottom: 12 },
    settingCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    settingIcon: {
      width: 44, height: 44, borderRadius: radius.md,
      backgroundColor: "#E0ECFF", alignItems: "center", justifyContent: "center",
    },
    settingTitle: { color: colors.text, fontSize: 16, fontWeight: "900" },
    settingSubtitle: { color: colors.muted, marginTop: 4, fontSize: 13 },
    linkCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    linkText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "900" },
    logoutButton: {
      backgroundColor: colors.redSoft,
      borderRadius: radius.lg,
      padding: 16,
      alignItems: "center",
      marginTop: 16,
    },
    logoutText: { color: colors.red, fontWeight: "900" },
    timingCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: 16,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    timingOptions: { flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap" },
    timingChip: {
      paddingHorizontal: 14, paddingVertical: 7,
      borderRadius: radius.full, backgroundColor: colors.bg,
      borderWidth: 1, borderColor: colors.border,
    },
    timingChipActive: { backgroundColor: colors.blue, borderColor: colors.blue },
    timingChipText: { fontSize: 13, fontWeight: "700", color: colors.muted },
    timingChipTextActive: { color: "#FFFFFF" },
    roomInput: {
      marginTop: 10, borderWidth: 1, borderColor: colors.border,
      borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
      fontSize: 14, color: colors.text,
    },
  });
}