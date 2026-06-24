import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AppHeader from "../../components/AppHeader";
import DashboardAlertCard, {
  DashboardAlert,
} from "../../components/DashboardAlertCard";
import { useNotificationsContext } from "../../contexts/NotificationsContext";
import { getEvents, syncTimetable } from "../../services/api";
import {
  scheduleAllExamReminders,
  scheduleAllTimeToLeaveReminders,
} from "../../services/notificationService";
import { useColors } from "../../styles/colors";
import { radius } from "../../styles/radius";
import { EventItem } from "../../types/event";
import { formatTime } from "../../utils/time";
import { rescheduleIfEnabled } from "./settings";

function getCourseName(event?: EventItem) {
  return event?.course || "No class found";
}

function getRoom(event?: EventItem) {
  return event?.room || "Room not specified";
}

function getProfessor(event?: EventItem) {
  return event?.professor || "Professor not specified";
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getRemainingText(event?: EventItem) {
  if (!event) return "No class";

  const now = new Date();
  const start = new Date(event.startTime);
  const end = new Date(event.endTime);

  if (now < start) {
    const mins = Math.max(
      Math.round((start.getTime() - now.getTime()) / 60000),
      0
    );
    if (mins < 60) return `Starts in ${mins} mins`;
    return `Starts in ${Math.round(mins / 60)} hrs`;
  }

  if (now >= start && now <= end) {
    const mins = Math.max(
      Math.round((end.getTime() - now.getTime()) / 60000),
      0
    );
    if (mins < 60) return `${mins} mins`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }

  return "Finished";
}

function getProgress(event?: EventItem): `${number}%` {
  if (!event) return "0%";

  const now = new Date().getTime();
  const start = new Date(event.startTime).getTime();
  const end = new Date(event.endTime).getTime();

  if (now <= start) return "0%";
  if (now >= end) return "100%";

  return `${Math.round(((now - start) / (end - start)) * 100)}%`;
}

function isExamEvent(event: EventItem) {
  const color = event.color?.toLowerCase() || "";
  const eventText = `${event.course || ""} ${event.room || ""}`.toLowerCase();

  return (
    color.includes("red") ||
    color.includes("#ff0000") ||
    color.includes("rgb(255, 0, 0)") ||
    color.includes("rgba(255, 0, 0") ||
    eventText.includes("exam") ||
    eventText.includes("examen") ||
    eventText.includes("partiel")
  );
}

function getDashboardAlert(params: {
  currentClass?: EventItem;
  nextUp?: EventItem;
  upcomingExam?: EventItem;
  unreadCount: number;
  blueColor: string;
}): DashboardAlert | null {
  const { currentClass, nextUp, upcomingExam, unreadCount, blueColor } = params;
  const now = new Date();

  if (upcomingExam) {
    const examDate = new Date(upcomingExam.startTime);
    const diffHours = (examDate.getTime() - now.getTime()) / 36e5;

    if (diffHours <= 48) {
      return {
        icon: "document-text-outline",
        title: "Upcoming exam",
        message: `${getCourseName(upcomingExam)} · ${formatTime(
          upcomingExam.startTime
        )} · ${getRoom(upcomingExam)}`,
        color: "#EF4444",
      };
    }
  }

  if (nextUp) {
    const start = new Date(nextUp.startTime);
    const diffMinutes = Math.round((start.getTime() - now.getTime()) / 60000);

    if (diffMinutes > 0 && diffMinutes <= 30) {
      return {
        icon: "walk-outline",
        title: "Time to head out!",
        message: `${getCourseName(nextUp)} starts in ${diffMinutes} min · ${getRoom(
          nextUp
        )}`,
        color: blueColor,
      };
    }
  }

  if (currentClass) {
    return {
      icon: "radio-outline",
      title: "Class in progress",
      message: `${getCourseName(currentClass)} · ${getRoom(currentClass)}`,
      color: blueColor,
    };
  }

  if (unreadCount > 0) {
    return {
      icon: "notifications-outline",
      title: "New timetable updates",
      message: `You have ${unreadCount} unread notification${
        unreadCount > 1 ? "s" : ""
      }.`,
      color: blueColor,
    };
  }

  return null;
}

export default function HomeScreen() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const { unreadCount } = useNotificationsContext();

  function openSchedule(event?: EventItem) {
    router.push({
      pathname: "/(tabs)/schedule",
      params: {
        selectedStartTime: event?.startTime || "",
      },
    });
  }

  async function load() {
    try {
      setError("");
      const data = await getEvents();

      const sorted = [...data].sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      );

      setEvents(sorted);
      rescheduleIfEnabled(sorted);
      scheduleAllTimeToLeaveReminders(sorted);
      scheduleAllExamReminders(sorted);
    } catch {
      setError("Please log in and check backend connection.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSync() {
    try {
      setSyncing(true);
      setError("");

      await syncTimetable({
        fromDate: "2026-03-01",
        toDate: "2026-07-31",
      });

      setTimeout(load, 5000);
    } catch {
      setError("Sync failed. Please check your login or backend.");
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const todayEvents = useMemo(() => {
    const today = new Date();
    return events.filter((event) => {
      const start = new Date(event.startTime);
      return !Number.isNaN(start.getTime()) && isSameDay(start, today);
    });
  }, [events]);

  const upcomingExam = useMemo(() => {
    const now = new Date();
    return events.find((event) => {
      const start = new Date(event.startTime);
      return isExamEvent(event) && start > now;
    });
  }, [events]);

  const currentClass = useMemo(() => {
    const now = new Date();
    return events.find((event) => {
      const start = new Date(event.startTime);
      const end = new Date(event.endTime);
      return now >= start && now <= end;
    });
  }, [events]);

  const nextUp = useMemo(() => {
    const now = new Date();
    return events.find((event) => new Date(event.startTime) > now);
  }, [events]);

  const displayCurrent = currentClass || nextUp;

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  const dashboardAlert = getDashboardAlert({
    currentClass,
    nextUp,
    upcomingExam,
    unreadCount,
    blueColor: colors.blue,
  });

  return (
    <SafeAreaView style={styles.screen}>
      <AppHeader />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {dashboardAlert && <DashboardAlertCard alert={dashboardAlert} />}

        <Text style={styles.sectionLabel}>CURRENT CLASS</Text>

        <TouchableOpacity
          activeOpacity={0.9}
          style={styles.currentCard}
          onPress={() => openSchedule(displayCurrent)}
        >
          <View style={styles.currentTop}>
            <Text numberOfLines={2} style={styles.currentTitle}>
              {getCourseName(displayCurrent)}
            </Text>

            {currentClass && (
              <View style={styles.livePill}>
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            )}
          </View>

          <Text style={styles.currentMeta}>
            {displayCurrent
              ? `${getRoom(displayCurrent)} · ${getProfessor(displayCurrent)}`
              : "Sync ADE timetable first"}
          </Text>

          <Text style={styles.remainingLabel}>REMAINING</Text>

          <View style={styles.timeRow}>
            <Text style={styles.bigTime}>{getRemainingText(displayCurrent)}</Text>
            <Ionicons name="hourglass-outline" size={42} color="#475569" />
          </View>

          <View style={styles.progressBar}>
            <View
              style={[styles.progressFill, { width: getProgress(displayCurrent) }]}
            />
          </View>

          <TouchableOpacity style={styles.syncButton} onPress={handleSync}>
            <Text style={styles.syncText}>
              {syncing ? "Syncing..." : "Sync ADE"}
            </Text>
          </TouchableOpacity>
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>NEXT UP</Text>
        </View>

        {nextUp ? (
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.nextCard}
            onPress={() => openSchedule(nextUp)}
          >
            <View style={styles.nextIcon}>
              <Ionicons name="school-outline" size={22} color={colors.text} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.nextTitle}>{getCourseName(nextUp)}</Text>
              <Text style={styles.nextMeta}>
                {formatTime(nextUp.startTime)} · {getRoom(nextUp)}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </TouchableOpacity>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No upcoming class found.</Text>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>TODAY'S AGENDA</Text>
          <TouchableOpacity onPress={() => router.push("/(tabs)/schedule")}>
            <Text style={styles.seeAll}>SEE FULL WEEK</Text>
          </TouchableOpacity>
        </View>

        {todayEvents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No classes today.</Text>
          </View>
        ) : (
          todayEvents.map((item, index) => (
            <TouchableOpacity
              key={`${item.startTime}-${index}`}
              style={[
                styles.agendaCard,
                currentClass === item && styles.agendaCardActive,
              ]}
              activeOpacity={0.85}
              onPress={() => openSchedule(item)}
            >
              <View
                style={[
                  styles.agendaStripe,
                  currentClass === item && styles.agendaStripeActive,
                ]}
              />

              <View style={{ flex: 1 }}>
                <View style={styles.agendaTop}>
                  <Text numberOfLines={1} style={styles.agendaTitle}>
                    {getCourseName(item)}
                  </Text>

                  {currentClass === item && <Text style={styles.nowPill}>NOW</Text>}
                </View>

                <Text style={styles.agendaMeta}>
                  {formatTime(item.startTime)} - {formatTime(item.endTime)} ·{" "}
                  {getRoom(item)}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>UPCOMING EXAM</Text>
        </View>

        {upcomingExam ? (
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.examCard}
            onPress={() => openSchedule(upcomingExam)}
          >
            <View style={styles.examIcon}>
              <Text style={styles.examMark}>!</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.examTitle}>{getCourseName(upcomingExam)}</Text>
              <Text style={styles.examMeta}>
                {formatTime(upcomingExam.startTime)} · {getRoom(upcomingExam)}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </TouchableOpacity>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No upcoming exam found.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 18 },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    content: { paddingBottom: 130 },
    error: { color: colors.red, fontWeight: "800", marginTop: 10 },
    sectionLabel: {
      fontSize: 12,
      fontWeight: "900",
      color: colors.muted,
      marginTop: 22,
      marginBottom: 10,
      letterSpacing: 0.5,
    },
    currentCard: {
      backgroundColor: colors.primary,
      borderRadius: radius.lg,
      padding: 16,
      shadowColor: "#000",
      shadowOpacity: 0.18,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
    },
    currentTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 10,
    },
    currentTitle: {
      flex: 1,
      color: "#FFFFFF",
      fontSize: 24,
      fontWeight: "900",
      lineHeight: 30,
    },
    livePill: {
      backgroundColor: "#1D4ED8",
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.full,
      height: 30,
    },
    liveText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
    currentMeta: { color: "#94A3B8", marginTop: 10, fontSize: 15, lineHeight: 22 },
    remainingLabel: {
      color: "#94A3B8",
      fontSize: 11,
      fontWeight: "900",
      marginTop: 16,
    },
    timeRow: {
      marginTop: 6,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    bigTime: { color: "#BFD3FF", fontSize: 30, fontWeight: "900" },
    progressBar: {
      height: 5,
      borderRadius: radius.full,
      backgroundColor: "#334155",
      overflow: "hidden",
      marginTop: 12,
    },
    progressFill: { height: "100%", backgroundColor: colors.blue },
    syncButton: {
      backgroundColor: colors.blue,
      borderRadius: radius.md,
      paddingVertical: 13,
      alignItems: "center",
      marginTop: 12,
    },
    syncText: { color: "#FFFFFF", fontWeight: "900", fontSize: 15 },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    seeAll: {
      color: colors.blue,
      fontWeight: "900",
      fontSize: 12,
      marginTop: 22,
    },
    nextCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    nextIcon: {
      width: 48,
      height: 48,
      borderRadius: radius.md,
      backgroundColor: colors.bg,
      alignItems: "center",
      justifyContent: "center",
    },
    nextTitle: { color: colors.text, fontSize: 17, fontWeight: "900" },
    nextMeta: { color: colors.muted, marginTop: 4, fontSize: 14 },
    agendaCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      gap: 14,
      marginBottom: 12,
    },
    agendaCardActive: { borderColor: colors.blue },
    agendaStripe: {
      width: 4,
      borderRadius: radius.full,
      backgroundColor: colors.border,
    },
    agendaStripeActive: { backgroundColor: colors.blue },
    agendaTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
    },
    agendaTitle: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "900" },
    agendaMeta: { color: colors.muted, marginTop: 5, fontSize: 13 },
    nowPill: {
      backgroundColor: "#DBEAFE",
      color: colors.blue,
      fontSize: 11,
      fontWeight: "900",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      overflow: "hidden",
    },
    emptyCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyText: { color: colors.muted, fontWeight: "700" },
    examCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.redSoft,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginBottom: 12,
    },
    examIcon: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.redSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    examMark: { color: "#EF4444", fontSize: 24, fontWeight: "900" },
    examTitle: { color: colors.text, fontSize: 16, fontWeight: "900" },
    examMeta: { color: colors.muted, marginTop: 4, fontSize: 13 },
  });
}