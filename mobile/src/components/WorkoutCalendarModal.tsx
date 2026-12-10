import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADIUS, SPACING } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { getUserWorkouts } from '../services/api';
import { mapApiErrorToMessage, parseWorkoutLocalDate } from '../utils/validation';

interface WorkoutCalendarPopoverProps {
  visible: boolean;
  topOffset: number;
}

export function WorkoutCalendarModal({
  visible,
  topOffset,
}: WorkoutCalendarPopoverProps) {
  const { colors, t, userId, activeWorkoutState } = useApp();
  const { width: windowWidth } = useWindowDimensions();

  const [trainedDays, setTrainedDays] = useState<Set<number>>(() => new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const now = useMemo(() => new Date(), [visible]);
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const todayDay = now.getDate();
  const daysInMonth = useMemo(
    () => new Date(year, monthIndex + 1, 0).getDate(),
    [year, monthIndex]
  );

  const loadMonthWorkouts = useCallback(async () => {
    if (userId === null) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const workouts = await getUserWorkouts(userId);
      const activeId = activeWorkoutState?.session.workout.id ?? null;
      const daySet = new Set<number>();

      for (const w of workouts) {
        if (activeId !== null && w.id === activeId) {
          continue;
        }
        const localDate = parseWorkoutLocalDate(w.workoutdate);
        if (
          localDate &&
          localDate.getFullYear() === year &&
          localDate.getMonth() === monthIndex
        ) {
          const dayNum = localDate.getDate();
          if (dayNum >= 1 && dayNum <= daysInMonth) {
            daySet.add(dayNum);
          }
        }
      }
      setTrainedDays(daySet);
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsLoading(false);
    }
  }, [userId, activeWorkoutState, year, monthIndex, daysInMonth, t]);

  useEffect(() => {
    if (visible) {
      void loadMonthWorkouts();
    }
  }, [visible, loadMonthWorkouts]);

  const calendarRows = useMemo(() => {
    const firstWeekdayMondayZero = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstWeekdayMondayZero; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [year, monthIndex, daysInMonth]);

  if (!visible) {
    return null;
  }

  const cardWidth = Math.min(windowWidth - SPACING.lg * 2, 316);
  const monthTitle = `${t.workout.calendarMonths[monthIndex] ?? ''} ${year}`;

  return (
    <Pressable
      onPress={(e) => e.stopPropagation()}
      style={[
        styles.popoverCard,
        {
          top: topOffset,
          width: cardWidth,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.background,
        },
      ]}
    >
      {/* Header: Month Title on Left, Trained/Total Ratio Pill in Top-Right Corner */}
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <Text style={[styles.eyebrow, { color: colors.textMuted }]}>
            {t.workout.calendarTitle}
          </Text>
          <Text style={[styles.monthTitle, { color: colors.textPrimary }]}>
            {monthTitle}
          </Text>
        </View>

        <View style={[styles.ratioPill, { backgroundColor: colors.accentSoft }]}>
          <Text style={[styles.ratioText, { color: colors.accentText }]}>
            {trainedDays.size} / {daysInMonth}
          </Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="small" color={colors.accentText} />
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            {t.workout.calendarLoading}
          </Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.stateBox}>
          <Ionicons name="alert-circle-outline" size={22} color={colors.danger} />
          <Text style={[styles.stateText, { color: colors.danger }]}>
            {errorMessage}
          </Text>
          <Pressable
            onPress={() => void loadMonthWorkouts()}
            style={[styles.retryBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={[styles.retryText, { color: colors.accentOnPrimary }]}>
              {t.workout.retryButton}
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Weekday Headers */}
          <View style={styles.weekRow}>
            {t.workout.calendarWeekdays.map((dayLabel, idx) => (
              <View key={`${dayLabel}-${idx}`} style={styles.dayCell}>
                <Text style={[styles.weekdayText, { color: colors.textMuted }]}>
                  {dayLabel}
                </Text>
              </View>
            ))}
          </View>

          {/* Compact 1-Month Grid */}
          <View style={styles.grid}>
            {calendarRows.map((row, rowIdx) => (
              <View key={`row-${rowIdx}`} style={styles.weekRow}>
                {row.map((day, colIdx) => {
                  if (day === null) {
                    return <View key={`empty-${rowIdx}-${colIdx}`} style={styles.dayCell} />;
                  }
                  const isTrained = trainedDays.has(day);
                  const isToday = day === todayDay;

                  return (
                    <View key={`day-${day}`} style={styles.dayCell}>
                      <View
                        style={[
                          styles.dayBadge,
                          isTrained && {
                            backgroundColor: colors.successSoft,
                            borderColor: colors.success,
                            borderWidth: 1,
                          },
                          !isTrained &&
                            isToday && {
                              borderColor: colors.accent,
                              borderWidth: 1,
                              backgroundColor: colors.inputBackground,
                            },
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayNumber,
                            {
                              color: isTrained
                                ? colors.success
                                : isToday
                                  ? colors.accentText
                                  : colors.textSecondary,
                              fontWeight: isTrained || isToday ? '800' : '600',
                            },
                          ]}
                        >
                          {day}
                        </Text>
                        {isTrained ? (
                          <Ionicons
                            name="checkmark"
                            size={10}
                            color={colors.success}
                          />
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Footer Legend */}
          <View style={[styles.footerRow, { borderTopColor: colors.borderSubtle }]}>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: colors.successSoft, borderColor: colors.success },
                ]}
              >
                <Ionicons name="checkmark" size={10} color={colors.success} />
              </View>
              <Text style={[styles.legendText, { color: colors.textSecondary }]}>
                {t.workout.calendarTrainedDaysLabel}
              </Text>
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  popoverCard: {
    position: 'absolute',
    right: SPACING.lg,
    zIndex: 40,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 15,
    gap: 10,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  ratioPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  ratioText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stateBox: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 8,
  },
  stateText: {
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '800',
  },
  grid: {
    gap: 5,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 2,
  },
  dayBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: {
    fontSize: 12,
    lineHeight: 13,
  },
  footerRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  legendDot: {
    width: 18,
    height: 18,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
