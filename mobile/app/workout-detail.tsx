import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppDialog } from '../src/components/AppDialog';
import { ExerciseHistoryModal } from '../src/components/ExerciseHistoryModal';
import { RADIUS, SPACING } from '../src/constants/theme';
import {
  getProgressTone,
  localizeExerciseName,
  localizeProgressLines,
} from '../src/constants/exerciseTranslations';
import { useApp } from '../src/context/AppContext';
import {
  deleteWorkout,
  getWorkoutLogs,
  updateWorkoutName,
  type WorkoutLogDetail,
} from '../src/services/api';
import {
  isoDateToDisplay,
  mapApiErrorToMessage,
  sanitizeTextInput,
} from '../src/utils/validation';

interface GroupedExerciseLogs {
  exerciseId: number;
  exerciseName: string;
  sets: WorkoutLogDetail[];
  latestProgress: string | null;
}

export default function WorkoutDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    workoutId?: string;
    workoutName?: string;
    workoutDate?: string;
  }>();
  const { colors, t, language, isHydrated, userId } = useApp();

  const workoutId = useMemo(() => {
    const raw = Array.isArray(params.workoutId) ? params.workoutId[0] : params.workoutId;
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
  }, [params.workoutId]);

  const initialName = Array.isArray(params.workoutName)
    ? params.workoutName[0]
    : params.workoutName ?? '';
  const workoutDate = Array.isArray(params.workoutDate)
    ? params.workoutDate[0]
    : params.workoutDate ?? '';

  const [workoutName, setWorkoutName] = useState(initialName);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState(initialName);
  const [isSavingRename, setIsSavingRename] = useState(false);

  const [logs, setLogs] = useState<WorkoutLogDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [historyTarget, setHistoryTarget] = useState<{
    exerciseId: number;
    exerciseName: string;
  } | null>(null);

  const loadLogs = useCallback(async () => {
    if (workoutId === null) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await getWorkoutLogs(workoutId);
      setLogs(result);
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsLoading(false);
    }
  }, [workoutId, t]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const groupedExercises = useMemo<GroupedExerciseLogs[]>(() => {
    const map = new Map<number, GroupedExerciseLogs>();
    for (const row of logs) {
      let group = map.get(row.exercisesid);
      if (!group) {
        group = {
          exerciseId: row.exercisesid,
          exerciseName: row.exercisesname,
          sets: [],
          latestProgress: null,
        };
        map.set(row.exercisesid, group);
      }
      group.sets.push(row);
      if (row.progress) {
        group.latestProgress = row.progress;
      }
    }
    return Array.from(map.values()).map((g) => ({
      ...g,
      sets: [...g.sets].sort((a, b) => a.setno - b.setno || a.id - b.id),
    }));
  }, [logs]);

  const totalVolume = useMemo(() => {
    const sum = logs.reduce((acc, row) => acc + row.weight * row.rep, 0);
    return Math.round(sum);
  }, [logs]);

  const handleSaveRename = async () => {
    if (workoutId === null || isSavingRename) {
      return;
    }
    const trimmed = sanitizeTextInput(renameDraft, 100);
    if (!trimmed) {
      return;
    }
    setIsSavingRename(true);
    setErrorMessage(null);
    try {
      const updated = await updateWorkoutName(workoutId, trimmed);
      setWorkoutName(updated.workoutname);
      setIsRenaming(false);
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsSavingRename(false);
    }
  };

  const confirmDelete = async () => {
    if (workoutId === null) {
      return;
    }
    setDeleteDialogVisible(false);
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await deleteWorkout(workoutId);
      router.back();
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
      setIsDeleting(false);
    }
  };

  const handleDelete = () => {
    if (workoutId === null) {
      return;
    }
    setDeleteDialogVisible(true);
  };

  if (isHydrated && userId === null) {
    return <Redirect href="/" />;
  }

  if (workoutId === null) {
    return <Redirect href="/(tabs)/history" />;
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
        <Pressable
          onPress={() => router.back()}
          style={[
            styles.circleButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text
            style={[styles.headerTitle, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {workoutName}
          </Text>
          {workoutDate ? (
            <Text style={[styles.headerDate, { color: colors.textSecondary }]}>
              {isoDateToDisplay(workoutDate)}
            </Text>
          ) : null}
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              setRenameDraft(workoutName);
              setIsRenaming((prev) => !prev);
            }}
            style={[
              styles.smallCircleBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="create-outline" size={16} color={colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={handleDelete}
            disabled={isDeleting}
            style={[
              styles.smallCircleBtn,
              { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
            ]}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Inline Rename Panel */}
        {isRenaming ? (
          <View
            style={[
              styles.renameCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.renameLabel, { color: colors.textSecondary }]}>
              {t.history.renameTitle}
            </Text>
            <View style={styles.renameRow}>
              <TextInput
                value={renameDraft}
                onChangeText={setRenameDraft}
                placeholder={t.history.renamePlaceholder}
                placeholderTextColor={colors.textMuted}
                maxLength={100}
                style={[
                  styles.renameInput,
                  {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />
              <Pressable
                onPress={() => void handleSaveRename()}
                disabled={isSavingRename}
                style={[styles.renameSaveBtn, { backgroundColor: colors.accent }]}
              >
                {isSavingRename ? (
                  <ActivityIndicator size="small" color={colors.accentOnPrimary} />
                ) : (
                  <Text
                    style={[styles.renameSaveText, { color: colors.accentOnPrimary }]}
                  >
                    {t.history.renameSave}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}

        {errorMessage ? (
          <View
            style={[
              styles.errorBox,
              { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
            ]}
          >
            <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {errorMessage}
            </Text>
          </View>
        ) : null}

        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.accentText} />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>
              {t.history.detailLoading}
            </Text>
          </View>
        ) : groupedExercises.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="barbell-outline" size={28} color={colors.textMuted} />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>
              {t.history.detailEmptySets}
            </Text>
          </View>
        ) : (
          <>
            {/* Summary Stats */}
            <View style={styles.statsRow}>
              <View
                style={[
                  styles.statCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                  {groupedExercises.length}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                  {t.history.statExercises}
                </Text>
              </View>

              <View
                style={[
                  styles.statCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                  {logs.length}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                  {t.history.statSets}
                </Text>
              </View>

              <View
                style={[
                  styles.statCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.statValue, { color: colors.accentText }]}>
                  {totalVolume} kg
                </Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                  {t.history.statVolume}
                </Text>
              </View>
            </View>

            {/* Exercise Log Cards */}
            {groupedExercises.map((group) => {
              const progressLines = localizeProgressLines(group.latestProgress, language);
              const tone = getProgressTone(null, group.latestProgress);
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
                  key={group.exerciseId}
                  style={[
                    styles.exerciseCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.exerciseHeader}>
                    <Text
                      style={[styles.exerciseName, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {localizeExerciseName(group.exerciseName, language)}
                    </Text>
                    <Pressable
                      onPress={() =>
                        setHistoryTarget({
                          exerciseId: group.exerciseId,
                          exerciseName: localizeExerciseName(
                            group.exerciseName,
                            language
                          ),
                        })
                      }
                      style={({ pressed }) => [
                        styles.progressBtn,
                        {
                          backgroundColor: colors.accentSoft,
                          opacity: pressed ? 0.78 : 1,
                        },
                      ]}
                    >
                      <Ionicons
                        name="trending-up"
                        size={14}
                        color={colors.accentText}
                      />
                      <Text style={[styles.progressBtnText, { color: colors.accentText }]}>
                        {t.history.progressButton}
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.setsList}>
                    {group.sets.map((s) => (
                      <View
                        key={s.id}
                        style={[
                          styles.setRow,
                          { backgroundColor: colors.inputBackground },
                        ]}
                      >
                        <Text style={[styles.setNum, { color: colors.textMuted }]}>
                          #{s.setno}
                        </Text>
                        <Text style={[styles.setWeightRep, { color: colors.textPrimary }]}>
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

                  {progressLines.length > 0 ? (
                    <View
                      style={[
                        styles.nextWeekBox,
                        {
                          backgroundColor: colors.inputBackground,
                          borderColor: toneBorder,
                        },
                      ]}
                    >
                      <View style={styles.nextWeekHeader}>
                        <Ionicons
                          name="trending-up"
                          size={14}
                          color={toneFg}
                        />
                        <Text style={[styles.nextWeekTitle, { color: toneFg }]}>
                          {t.history.nextWeekNoteTitle}
                        </Text>
                      </View>
                      {progressLines.map((line, idx) => (
                        <Text
                          key={`${group.exerciseId}-p-${idx}`}
                          style={[
                            idx === 0 ? styles.nextWeekPrimary : styles.nextWeekAlt,
                            {
                              color: idx === 0 ? toneFg : colors.textSecondary,
                            },
                          ]}
                        >
                          {line}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      <ExerciseHistoryModal
        visible={historyTarget !== null}
        exerciseId={historyTarget?.exerciseId ?? null}
        exerciseName={historyTarget?.exerciseName ?? ''}
        onClose={() => setHistoryTarget(null)}
      />

      <AppDialog
        visible={deleteDialogVisible}
        title={t.history.deleteWorkoutTitle}
        message={t.history.deleteWorkoutMessage}
        tone="danger"
        icon="trash-outline"
        onDismiss={() => setDeleteDialogVisible(false)}
        actions={[
          {
            label: t.history.deleteConfirm,
            variant: 'destructive',
            onPress: () => void confirmDelete(),
          },
          {
            label: t.history.cancel,
            variant: 'secondary',
            onPress: () => setDeleteDialogVisible(false),
          },
        ]}
      />
    </SafeAreaView>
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
    paddingBottom: 12,
    borderBottomWidth: 1,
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
  headerDate: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
    gap: 14,
  },
  renameCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  renameLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  renameInput: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  renameSaveBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  renameSaveText: {
    fontSize: 14,
    fontWeight: '800',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  centerState: {
    paddingTop: 60,
    alignItems: 'center',
    gap: 12,
  },
  emptyCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  stateText: {
    fontSize: 14,
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  exerciseCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  exerciseName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
  },
  progressBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    overflow: 'hidden',
  },
  progressBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  setsList: {
    gap: 6,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  setNum: {
    width: 24,
    fontSize: 12,
    fontWeight: '700',
  },
  setWeightRep: {
    flex: 1,
    fontSize: 14.5,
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
  nextWeekBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  nextWeekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  nextWeekTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  nextWeekPrimary: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  nextWeekAlt: {
    fontSize: 12,
    lineHeight: 17,
  },
});
