import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RADIUS, SPACING } from '../constants/theme';
import {
  getProgressTone,
  localizeProgressLines,
} from '../constants/exerciseTranslations';
import { useApp } from '../context/AppContext';
import { getExerciseHistory, type ExerciseHistoryItem } from '../services/api';
import { isoDateToDisplay, mapApiErrorToMessage } from '../utils/validation';

interface ExerciseHistoryModalProps {
  visible: boolean;
  exerciseId: number | null;
  exerciseName: string;
  onClose: () => void;
}

interface SessionGroup {
  workoutId: number;
  workoutName: string;
  workoutDate: string;
  sets: ExerciseHistoryItem[];
  latestProgress: string | null;
}

export function ExerciseHistoryModal({
  visible,
  exerciseId,
  exerciseName,
  onClose,
}: ExerciseHistoryModalProps) {
  const { colors, t, language, userId } = useApp();

  const [items, setItems] = useState<ExerciseHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    if (userId === null || exerciseId === null) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const list = await getExerciseHistory(exerciseId, userId, 100);
      setItems(list);
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsLoading(false);
    }
  }, [userId, exerciseId, t]);

  useEffect(() => {
    if (visible && exerciseId !== null) {
      void loadHistory();
    }
  }, [visible, exerciseId, loadHistory]);

  const bestWeight = useMemo(() => {
    if (items.length === 0) {
      return 0;
    }
    return Math.max(...items.map((item) => item.weight));
  }, [items]);

  const sessions = useMemo<SessionGroup[]>(() => {
    const map = new Map<number, SessionGroup>();
    for (const row of items) {
      let group = map.get(row.workoutid);
      if (!group) {
        group = {
          workoutId: row.workoutid,
          workoutName: row.workoutname,
          workoutDate: row.workoutdate,
          sets: [],
          latestProgress: row.progress,
        };
        map.set(row.workoutid, group);
      }
      group.sets.push(row);
    }
    return Array.from(map.values()).map((group) => ({
      ...group,
      sets: [...group.sets].sort((a, b) => a.setno - b.setno || a.id - b.id),
    }));
  }, [items]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            style={[
              styles.circleButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="close" size={20} color={colors.textPrimary} />
          </Pressable>

          <View style={styles.headerCenter}>
            <Text
              style={[styles.headerTitle, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {exerciseName}
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {t.history.exerciseHistoryTitle}
            </Text>
          </View>

          <View style={styles.headerSpacer} />
        </View>

        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.accentText} />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>
              {t.history.exerciseHistoryLoading}
            </Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.centerState}>
            <Ionicons name="alert-circle-outline" size={30} color={colors.danger} />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>
              {errorMessage}
            </Text>
            <Pressable
              onPress={() => void loadHistory()}
              style={[styles.retryButton, { backgroundColor: colors.accent }]}
            >
              <Text style={[styles.retryText, { color: colors.accentOnPrimary }]}>
                {t.history.retryButton}
              </Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={sessions}
            keyExtractor={(item) => String(item.workoutId)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              items.length > 0 ? (
                <View style={styles.statsRow}>
                  <View
                    style={[
                      styles.statCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.statValue, { color: colors.accentText }]}>
                      {bestWeight} kg
                    </Text>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                      {t.history.bestWeightLabel}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                      {items.length}
                    </Text>
                    <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                      {t.history.totalSetsLabel}
                    </Text>
                  </View>
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              <View style={styles.centerState}>
                <Ionicons name="stats-chart-outline" size={32} color={colors.textMuted} />
                <Text style={[styles.stateText, { color: colors.textSecondary }]}>
                  {t.history.exerciseHistoryEmpty}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <View
                style={[
                  styles.sessionCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.sessionHeader}>
                  <Text
                    style={[styles.sessionName, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {item.workoutName}
                  </Text>
                  <View style={[styles.datePill, { backgroundColor: colors.accentSoft }]}>
                    <Text style={[styles.datePillText, { color: colors.accentText }]}>
                      {isoDateToDisplay(item.workoutDate)}
                    </Text>
                  </View>
                </View>

                <View style={styles.setsList}>
                  {item.sets.map((s) => (
                    <View
                      key={s.id}
                      style={[
                        styles.setLine,
                        { backgroundColor: colors.inputBackground },
                      ]}
                    >
                      <Text style={[styles.setBadge, { color: colors.textMuted }]}>
                        #{s.setno}
                      </Text>
                      <Text style={[styles.setMetric, { color: colors.textPrimary }]}>
                        {s.weight} kg × {s.rep}
                      </Text>
                      <Text style={[styles.setRir, { color: colors.textSecondary }]}>
                        RIR {s.rir}
                      </Text>
                      <Text style={[styles.setRange, { color: colors.textMuted }]}>
                        ({s.reprangemin}–{s.reprangemax})
                      </Text>
                    </View>
                  ))}
                </View>

                {item.latestProgress ? (() => {
                  const tone = getProgressTone(null, item.latestProgress);
                  const toneFg =
                    tone === 'danger'
                      ? colors.danger
                      : tone === 'success'
                        ? colors.success
                        : colors.accentText;
                  const toneBorder =
                    tone === 'danger'
                      ? colors.danger
                      : tone === 'success'
                        ? colors.success
                        : colors.accent;

                  return (
                    <View
                      style={[
                        styles.progressNote,
                        {
                          backgroundColor: colors.inputBackground,
                          borderColor: toneBorder,
                        },
                      ]}
                    >
                      <Ionicons
                        name="trending-up"
                        size={14}
                        color={toneFg}
                      />
                      <View style={styles.progressLinesWrap}>
                        {localizeProgressLines(item.latestProgress, language).map(
                          (line, idx) => (
                            <Text
                              key={`${item.workoutId}-prog-${idx}`}
                              style={[
                                styles.progressNoteText,
                                {
                                  color: idx === 0 ? toneFg : colors.textSecondary,
                                  fontWeight: idx === 0 ? '700' : '500',
                                },
                              ]}
                            >
                              {line}
                            </Text>
                          )
                        )}
                      </View>
                    </View>
                  );
                })() : null}
              </View>
            )}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    gap: 10,
  },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 40,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
    gap: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 4,
  },
  statCard: {
    flex: 1,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sessionCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sessionName: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
  },
  datePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  datePillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  setsList: {
    gap: 6,
  },
  setLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  setBadge: {
    width: 24,
    fontSize: 12,
    fontWeight: '700',
  },
  setMetric: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  setRir: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  setRange: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  progressNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 10,
  },
  progressLinesWrap: {
    flex: 1,
    gap: 2,
  },
  progressNoteText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingTop: 60,
    gap: 12,
  },
  stateText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 22,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
