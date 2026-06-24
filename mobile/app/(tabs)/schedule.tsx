import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AppHeader from "../../components/AppHeader";
import SelectedCourseCard from "../../components/SelectedCourseCard";
import { getEvents } from "../../services/api";
import { useColors } from "../../styles/colors";
import { radius } from "../../styles/radius";
import { EventItem } from "../../types/event";
import { formatTime, getRoundedDecimal } from "../../utils/time";
import { useLocalSearchParams } from "expo-router";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const DAY_SHORT = ["MON", "TUE", "WED", "THU", "FRI"];

const START_HOUR = 8;
const END_HOUR = 20;
const GRID_BODY_HEIGHT = 390;
const HOUR_HEIGHT = GRID_BODY_HEIGHT / (END_HOUR - START_HOUR);

const TIME_LABELS = [
  "08:00",
  "10:00",
  "12:00",
  "14:00",
  "16:00",
  "18:00",
  "20:00",
];

const COURSE_COLORS = [
  { bg: "#DDF3E8", border: "#22C55E" },
  { bg: "#DBEAFE", border: "#2563EB" },
  { bg: "#FEF3C7", border: "#F59E0B" },
  { bg: "#FDE2E2", border: "#EF4444" },
  { bg: "#EDE9FE", border: "#8B5CF6" },
  { bg: "#ECFEFF", border: "#06B6D4" },
  { bg: "#FCE7F3", border: "#EC4899" },
  { bg: "#F0FDFA", border: "#14B8A6" },
  { bg: "#FFF7ED", border: "#F97316" },
  { bg: "#EEF2FF", border: "#6366F1" },
];

function getTodayName() {
  const today = new Date().getDay();
  if (today === 0) return "Monday";
  if (today === 6) return "Friday";
  return DAYS[today - 1];
}

function startOfWeek(date: Date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;

  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);

  return d;
}

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function getWeekDays(weekOffset: number) {
  const monday = startOfWeek(new Date());
  const targetMonday = addDays(monday, weekOffset * 7);

  return DAYS.map((fullDay, index) => {
    const date = addDays(targetMonday, index);

    return {
      fullDay,
      short: DAY_SHORT[index],
      date: date.getDate(),
      month: date.toLocaleDateString("en-GB", { month: "long" }),
      year: date.getFullYear(),
    };
  });
}

function formatMonthTitle(weekDays: ReturnType<typeof getWeekDays>) {
  return `${weekDays[0].month} ${weekDays[0].year}`;
}

function getEventDay(event: EventItem) {
  const date = new Date(event.startTime);

  if (!Number.isNaN(date.getTime())) {
    const dayIndex = date.getDay();
    if (dayIndex === 0) return "Sunday";
    return DAYS[dayIndex - 1] || "";
  }

  return event.startTime.split(" ")[0];
}

function getSafeCourseName(event: EventItem) {
  return event.course || "Untitled course";
}

function getSafeRoom(event: EventItem) {
  return event.room || "Room not specified";
}

function buildCourseColorMap(events: EventItem[]) {
  const uniqueCourses = Array.from(
    new Set(events.map((event) => getSafeCourseName(event).trim()).filter(Boolean))
  ).sort();

  const map: Record<string, { bg: string; border: string }> = {};

  uniqueCourses.forEach((course, index) => {
    map[course] = COURSE_COLORS[index % COURSE_COLORS.length];
  });

  return map;
}

function isEventInWeek(event: EventItem, weekOffset: number) {
  const eventDate = new Date(event.startTime);

  if (Number.isNaN(eventDate.getTime())) return false;

  const currentMonday = startOfWeek(new Date());
  const weekStart = addDays(currentMonday, weekOffset * 7);
  const weekEnd = addDays(weekStart, 7);

  return eventDate >= weekStart && eventDate < weekEnd;
}

function isExamEvent(event: EventItem) {
  const color = event.color?.toLowerCase() || "";
  const eventText = `${getSafeCourseName(event)} ${event.room || ""}`.toLowerCase();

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

type Colors = ReturnType<typeof useColors>;
type Styles = ReturnType<typeof makeStyles>;

export default function ScheduleScreen() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const params = useLocalSearchParams<{
    selectedStartTime?: string;
  }>();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [mode, setMode] = useState<"day" | "week">("day");
  const [selectedDay, setSelectedDay] = useState(getTodayName());
  const [selectedCourse, setSelectedCourse] = useState<EventItem | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);

  useEffect(() => {
    getEvents()
      .then(setEvents)
      .catch(() => setEvents([]));
  }, []);

  const weekDays = getWeekDays(weekOffset);
  const monthTitle = formatMonthTitle(weekDays);

  const courseColorMap = useMemo(() => {
    return buildCourseColorMap(events);
  }, [events]);

  const weekEvents = useMemo(() => {
    return events
      .filter((event) => isEventInWeek(event, weekOffset))
      .sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      );
  }, [events, weekOffset]);

  const dayEvents = useMemo(() => {
    return weekEvents.filter((event) => getEventDay(event) === selectedDay);
  }, [weekEvents, selectedDay]);

  useEffect(() => {
    if (!params.selectedStartTime || events.length === 0) return;

    const selected = events.find(
      (event) => event.startTime === params.selectedStartTime
    );

    if (!selected) return;

    const selectedDate = new Date(selected.startTime);

    if (!Number.isNaN(selectedDate.getTime())) {
      const currentMonday = startOfWeek(new Date());
      const selectedMonday = startOfWeek(selectedDate);

      const diffDays =
        (selectedMonday.getTime() - currentMonday.getTime()) /
        (1000 * 60 * 60 * 24);

      setWeekOffset(Math.round(diffDays / 7));
      setSelectedDay(getEventDay(selected));
    }

    setMode("day");
    setSelectedCourse(selected);
  }, [params.selectedStartTime, events]);

  return (
    <SafeAreaView style={styles.screen}>
      <AppHeader />

      <View style={styles.segment}>
        <TouchableOpacity
          style={[styles.segmentItem, mode === "day" && styles.segmentActive]}
          onPress={() => {
            setMode("day");
            setSelectedCourse(null);
          }}
        >
          <Text
            style={[
              styles.segmentText,
              mode === "day" && styles.segmentTextActive,
            ]}
          >
            Day
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentItem, mode === "week" && styles.segmentActive]}
          onPress={() => {
            setMode("week");
            setSelectedCourse(null);
          }}
        >
          <Text
            style={[
              styles.segmentText,
              mode === "week" && styles.segmentTextActive,
            ]}
          >
            Week
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.monthRow}>
        <TouchableOpacity
          style={styles.arrowButton}
          onPress={() => {
            setWeekOffset((prev) => prev - 1);
            setSelectedCourse(null);
          }}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={{ alignItems: "center" }}>
          <Text style={styles.monthTitle}>{monthTitle}</Text>
          <Text style={styles.weekSub}>
            {weekDays[0].date} - {weekDays[4].date} {weekDays[4].month}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.arrowButton}
          onPress={() => {
            setWeekOffset((prev) => prev + 1);
            setSelectedCourse(null);
          }}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      {mode === "day" && (
        <View style={styles.daysRow}>
          {weekDays.map((day) => (
            <TouchableOpacity
              key={day.fullDay}
              style={[
                styles.dayBox,
                selectedDay === day.fullDay && styles.dayBoxActive,
              ]}
              onPress={() => {
                setSelectedDay(day.fullDay);
                setSelectedCourse(null);
              }}
            >
              <Text
                style={[
                  styles.dayShort,
                  selectedDay === day.fullDay && styles.dayTextActive,
                ]}
              >
                {day.short}
              </Text>

              <Text
                style={[
                  styles.dayDate,
                  selectedDay === day.fullDay && styles.dayTextActive,
                ]}
              >
                {day.date}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {mode === "day" ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.dayTimeline}>
            {dayEvents.length === 0 ? (
              <EmptyState styles={styles} />
            ) : (
              dayEvents.map((event, index) => (
                <TouchableOpacity
                  key={`${event.startTime}-${index}`}
                  style={styles.dayCard}
                  onPress={() => setSelectedCourse(event)}
                >
                  <View style={styles.timeRail}>
                    <Text style={styles.timeText}>
                      {formatTime(event.startTime)}
                    </Text>

                    <View style={styles.verticalLine} />

                    <Text style={styles.timeEnd}>
                      {formatTime(event.endTime)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.dayCourseCard,
                      selectedCourse === event && styles.dayCourseCardSelected,
                    ]}
                  >
                    <View style={styles.cardTitleRow}>
                      <View style={{ flex: 1 }}>
                        {isExamEvent(event) && (
                          <Text style={styles.examText}>EXAM</Text>
                        )}

                        <Text style={styles.dayCardTitle}>
                          {getSafeCourseName(event)}
                        </Text>
                      </View>

                      <Text style={styles.badge}>CLASS</Text>
                    </View>

                    <View style={styles.infoRow}>
                      <Ionicons
                        name="person-outline"
                        size={14}
                        color={colors.muted}
                      />
                      <Text style={styles.cardInfo}>
                        {event.professor || "Professor not specified"}
                      </Text>
                    </View>

                    <View style={styles.infoRow}>
                      <Ionicons
                        name="location-outline"
                        size={14}
                        color={colors.muted}
                      />
                      <Text style={styles.cardInfo}>{getSafeRoom(event)}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>

          {selectedCourse && <SelectedCourseCard event={selectedCourse} />}
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.weekGrid}>
            <View style={styles.gridHeader}>
              <View style={styles.timeHeader} />

              {weekDays.map((day) => (
                <View key={day.fullDay} style={styles.gridDayHeader}>
                  <Text style={styles.gridDayText}>{day.short[0]}</Text>
                  <Text style={styles.gridDateText}>{day.date}</Text>
                </View>
              ))}
            </View>

            <View style={styles.gridBody}>
              <View style={styles.timeLabels}>
                {TIME_LABELS.map((time) => (
                  <Text key={time} style={styles.timeLabel}>
                    {time}
                  </Text>
                ))}
              </View>

              <View style={styles.gridColumns}>
                {DAYS.map((day) => (
                  <View key={day} style={styles.gridColumn}>
                    {weekEvents
                      .filter((event) => getEventDay(event) === day)
                      .map((event, index) => {
                        const start = getRoundedDecimal(event.startTime);
                        const end = getRoundedDecimal(event.endTime);

                        if (end <= START_HOUR || start >= END_HOUR) {
                          return null;
                        }

                        const safeStart = Math.max(start, START_HOUR);
                        const safeEnd = Math.min(end, END_HOUR);

                        const top = (safeStart - START_HOUR) * HOUR_HEIGHT;
                        const height = Math.max(
                          (safeEnd - safeStart) * HOUR_HEIGHT,
                          34
                        );

                        const courseColor =
                          courseColorMap[getSafeCourseName(event)];

                        return (
                          <TouchableOpacity
                            key={`${event.startTime}-${index}`}
                            style={[
                              styles.weekEvent,
                              {
                                top,
                                height,
                                backgroundColor: courseColor?.bg || "#DDF3E8",
                                borderLeftColor:
                                  courseColor?.border || "#22C55E",
                              },
                              selectedCourse === event &&
                              styles.weekEventSelected,
                            ]}
                            onPress={() => setSelectedCourse(event)}
                          >
                            {isExamEvent(event) && (
                              <Text style={styles.weekExamText}>! EXAM</Text>
                            )}

                            <Text
                              numberOfLines={2}
                              style={styles.weekEventTitle}
                            >
                              {getSafeCourseName(event)}
                            </Text>

                            <Text style={styles.weekEventMeta}>
                              {formatTime(event.startTime)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                  </View>
                ))}
              </View>
            </View>
          </View>

          {selectedCourse && <SelectedCourseCard event={selectedCourse} />}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function EmptyState({ styles }: { styles: Styles }) {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>No classes</Text>
      <Text style={styles.emptyText}>No timetable blocks for this day.</Text>
    </View>
  );
}

function makeStyles(colors: Colors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: 18,
    },
    segment: {
      flexDirection: "row",
      backgroundColor: colors.border,
      padding: 4,
      borderRadius: radius.md,
      marginTop: 14,
    },
    segmentItem: {
      flex: 1,
      paddingVertical: 10,
      alignItems: "center",
      borderRadius: 10,
    },
    segmentActive: {
      backgroundColor: colors.card,
    },
    segmentText: {
      color: colors.muted,
      fontWeight: "700",
    },
    segmentTextActive: {
      color: colors.text,
    },
    monthRow: {
      marginTop: 18,
      marginBottom: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    arrowButton: {
      width: 36,
      height: 36,
      borderRadius: radius.full,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    monthTitle: {
      fontSize: 20,
      fontWeight: "900",
      color: colors.text,
    },
    weekSub: {
      color: colors.muted,
      fontSize: 12,
      marginTop: 2,
    },
    daysRow: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 18,
    },
    dayBox: {
      width: 56,
      height: 64,
      borderRadius: 13,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    dayBoxActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    dayShort: {
      fontSize: 11,
      color: colors.muted,
      fontWeight: "700",
    },
    dayDate: {
      fontSize: 20,
      color: colors.text,
      fontWeight: "900",
      marginTop: 4,
    },
    dayTextActive: {
      color: "#FFFFFF",
    },
    scrollContent: {
      paddingBottom: 150,
    },
    dayTimeline: {
      gap: 12,
    },
    dayCard: {
      flexDirection: "row",
      gap: 12,
    },
    timeRail: {
      width: 58,
      alignItems: "flex-end",
    },
    timeText: {
      color: colors.blue,
      fontWeight: "900",
      fontSize: 13,
    },
    verticalLine: {
      width: 1,
      flex: 1,
      backgroundColor: colors.border,
      marginVertical: 6,
    },
    timeEnd: {
      color: colors.softMuted,
      fontWeight: "700",
      fontSize: 11,
    },
    dayCourseCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 18,
      borderWidth: 1,
      borderColor: colors.border,
    },
    dayCourseCardSelected: {
      borderColor: colors.primary,
      borderWidth: 2,
    },
    cardTitleRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
    },
    dayCardTitle: {
      fontSize: 18,
      fontWeight: "900",
      color: colors.text,
    },
    badge: {
      backgroundColor: "#1D67E8",
      color: "#FFFFFF",
      fontSize: 10,
      fontWeight: "900",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 5,
      overflow: "hidden",
      height: 20,
    },
    examText: {
      color: "#EF4444",
      fontSize: 12,
      fontWeight: "900",
      marginBottom: 3,
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 8,
    },
    cardInfo: {
      color: colors.muted,
      fontSize: 14,
    },
    weekGrid: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 8,
      height: GRID_BODY_HEIGHT + 48,
    },
    gridHeader: {
      flexDirection: "row",
      height: 30,
    },
    timeHeader: {
      width: 40,
    },
    gridDayHeader: {
      flex: 1,
      alignItems: "center",
    },
    gridDayText: {
      fontSize: 10,
      color: colors.text,
      fontWeight: "800",
    },
    gridDateText: {
      fontSize: 11,
      color: colors.text,
      fontWeight: "900",
    },
    gridBody: {
      flexDirection: "row",
      height: GRID_BODY_HEIGHT,
    },
    timeLabels: {
      width: 40,
      height: GRID_BODY_HEIGHT,
      justifyContent: "space-between",
    },
    timeLabel: {
      color: colors.muted,
      fontSize: 10,
    },
    gridColumns: {
      flex: 1,
      flexDirection: "row",
      height: GRID_BODY_HEIGHT,
    },
    gridColumn: {
      flex: 1,
      borderLeftWidth: 1,
      borderColor: colors.border,
      position: "relative",
    },
    weekEvent: {
      position: "absolute",
      left: 2,
      right: 2,
      borderLeftWidth: 3,
      borderRadius: 6,
      padding: 4,
      overflow: "hidden",
    },
    weekEventSelected: {
      borderColor: colors.primary,
      borderWidth: 2,
    },
    weekExamText: {
      fontSize: 8,
      fontWeight: "900",
      color: "#EF4444",
      marginBottom: 1,
    },
    weekEventTitle: {
      fontSize: 9,
      fontWeight: "900",
      color: "#0F172A",
    },
    weekEventMeta: {
      fontSize: 9,
      color: "#1D4ED8",
      marginTop: 4,
    },
    emptyCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 24,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: "900",
      color: colors.text,
    },
    emptyText: {
      color: colors.muted,
      marginTop: 8,
    },
  });
}