import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppDialog } from '../src/components/AppDialog';
import { ExercisePickerModal } from '../src/components/ExercisePickerModal';
import {
  getProgressTone,
  localizeExerciseName,
  localizeNextSetPlan,
  localizeProgressLines,
  localizeSubCategory,
  type ProgressTone,
} from '../src/constants/exerciseTranslations';
import { RADIUS, SPACING } from '../src/constants/theme';
import { useApp } from '../src/context/AppContext';
import {
  addSetLog,
  deleteSetLog,
  deleteWorkout,
  getExerciseLastLog,
  updateSetLog,
  type ExerciseItem,
  type OverloadPlanStatus,
} from '../src/services/api';
import type {
  PersistedDraftSet,
  PersistedExerciseBlock,
} from '../src/services/storage';
import {
  isoDateToDisplay,
  mapApiErrorToMessage,
  parseBoundedInt,
  parseExerciseWeight,
} from '../src/utils/validation';

let keySeq = 0;
function makeKey(prefix: string): string {
  keySeq += 1;
  return `${prefix}-${Date.now()}-${keySeq}`;
}

function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

/**
 * Isolated timer derived from persisted startedAt timestamp so closing/reopening
 * the app keeps accurate elapsed time and ticking never re-renders the workout cards.
 */
const WorkoutTimer = React.memo(function WorkoutTimer({
  startedAt,
  color,
}: {
  startedAt: number;
  color: string;
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
  );

  useEffect(() => {
    setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    const interval = setInterval(() => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  return (
    <Text style={[styles.timerText, { color }]}>
      {formatElapsed(elapsedSeconds)}
    </Text>
  );
});

export default function ActiveWorkoutScreen() {
  const router = useRouter();
  const {
    colors,
    t,
    language,
    isHydrated,
    userId,
    activeWorkoutState,
    updateActiveWorkoutBlocks,
    clearActiveWorkout,
  } = useApp();

  const [savingKeys, setSavingKeys] = useState<Set<string>>(() => new Set());
  const [deletingKeys, setDeletingKeys] = useState<Set<string>>(() => new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [dialogType, setDialogType] = useState<'none' | 'finish' | 'discard'>('none');
  const navigatingHomeRef = useRef(false);

  const blocks = activeWorkoutState?.blocks ?? [];

  const minimizeWorkout = useCallback(() => {
    router.replace('/(tabs)/workout');
  }, [router]);

  // Android back on Active Workout returns to Workout tab without ending the workout
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (dialogType !== 'none') {
          setDialogType('none');
          return true;
        }
        if (pickerVisible) {
          setPickerVisible(false);
          return true;
        }
        minimizeWorkout();
        return true;
      });

      return () => {
        sub.remove();
      };
    }, [pickerVisible, dialogType, minimizeWorkout])
  );

  const totalLoggedSets = useMemo(
    () =>
      blocks.reduce(
        (sum, block) => sum + block.sets.filter((s) => s.logId !== null).length,
        0
      ),
    [blocks]
  );

  const pendingSavableSets = useMemo(() => {
    const list: {
      block: PersistedExerciseBlock;
      row: PersistedDraftSet;
      weight: number;
      rep: number;
      rir: number;
    }[] = [];

    for (const block of blocks) {
      for (const row of block.sets) {
        const needsSave = row.logId === null || row.isDirty;
        if (!needsSave) {
          continue;
        }
        const weight = parseExerciseWeight(row.weight);
        const rep = parseBoundedInt(row.rep, 0, 500);
        const rir = parseBoundedInt(row.rir, 0, 20);
        if (weight !== null && rep !== null && rir !== null) {
          list.push({ block, row, weight, rep, rir });
        }
      }
    }
    return list;
  }, [blocks]);

  const selectedExerciseIds = useMemo(
    () => blocks.map((b) => b.exerciseId),
    [blocks]
  );

  if (isHydrated && userId === null) {
    return <Redirect href="/" />;
  }

  if (!activeWorkoutState) {
    if (navigatingHomeRef.current) {
      return <View style={[styles.flex, { backgroundColor: colors.background }]} />;
    }
    return <Redirect href="/(tabs)/workout" />;
  }

  const workoutId = activeWorkoutState.session.workout.id;
  const workoutName = activeWorkoutState.session.workout.workoutname;
  const startedAt = activeWorkoutState.startedAt;

  const setKeyFlag = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    key: string,
    active: boolean
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (active) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
  };

  const resolveTonePalette = (tone: ProgressTone) => {
    if (tone === 'danger') {
      return { bg: colors.dangerSoft, fg: colors.danger, border: colors.danger };
    }
    if (tone === 'success') {
      return { bg: colors.successSoft, fg: colors.success, border: colors.success };
    }
    return { bg: colors.accentSoft, fg: colors.accentText, border: colors.accent };
  };

  const getStatusMeta = (status: OverloadPlanStatus, message?: string | null) => {
    const tone = getProgressTone(status, message);
    const palette = resolveTonePalette(tone);
    switch (status) {
      case 'super_progress':
        return { label: t.activeWorkout.statusSuperProgress, ...palette };
      case 'progress':
        return { label: t.activeWorkout.statusProgress, ...palette };
      case 'rep_progress':
        return { label: t.activeWorkout.statusRepProgress, ...palette };
      case 'consolidate':
        return { label: t.activeWorkout.statusConsolidate, ...palette };
      case 'maintain':
        return { label: t.activeWorkout.statusMaintain, ...palette };
      case 'deload':
      default:
        return { label: t.activeWorkout.statusDeload, ...palette };
    }
  };

  const updateSetField = (
    blockKey: string,
    setKey: string,
    field: 'weight' | 'rep' | 'rir',
    value: string
  ) => {
    const cleaned =
      field === 'weight'
        ? value.replace(/[^0-9.,]/g, '').slice(0, 6)
        : value.replace(/\D/g, '').slice(0, 2);

    updateActiveWorkoutBlocks((prev) =>
      prev.map((block) => {
        if (block.key !== blockKey) {
          return block;
        }
        return {
          ...block,
          sets: block.sets.map((row) =>
            row.key === setKey
              ? {
                  ...row,
                  [field]: cleaned,
                  isDirty: row.logId !== null ? true : row.isDirty,
                }
              : row
          ),
        };
      })
    );
  };

  const handleSaveSet = async (
    block: PersistedExerciseBlock,
    row: PersistedDraftSet
  ) => {
    if (savingKeys.has(row.key) || deletingKeys.has(row.key) || isFinishing) {
      return;
    }
    setErrorMessage(null);

    const parsedWeight = parseExerciseWeight(row.weight);
    const parsedRep = parseBoundedInt(row.rep, 0, 500);
    const parsedRir = parseBoundedInt(row.rir, 0, 20);

    if (parsedWeight === null || parsedRep === null || parsedRir === null) {
      setErrorMessage(t.activeWorkout.invalidSetInput);
      return;
    }

    setKeyFlag(setSavingKeys, row.key, true);

    try {
      const response =
        row.logId === null
          ? await addSetLog({
              workout_id: workoutId,
              exercise_id: block.exerciseId,
              set_no: row.setNo,
              weight: parsedWeight,
              rep: parsedRep,
              rep_range_min: block.minRep,
              rep_range_max: block.maxRep,
              rir: parsedRir,
            })
          : await updateSetLog(row.logId, {
              set_no: row.setNo,
              weight: parsedWeight,
              rep: parsedRep,
              rep_range_min: block.minRep,
              rep_range_max: block.maxRep,
              rir: parsedRir,
            });

      updateActiveWorkoutBlocks((prev) =>
        prev.map((b) => {
          if (b.key !== block.key) {
            return b;
          }
          const rowIndex = b.sets.findIndex((s) => s.key === row.key);
          const nextSets = b.sets.map((s, idx) => {
            if (s.key === row.key) {
              return {
                ...s,
                logId: response.log.id,
                weight: String(response.log.weight),
                rep: String(response.log.rep),
                rir: String(response.log.rir),
                isDirty: false,
                plan: response.next_set_plan,
              };
            }
            if (idx === rowIndex + 1 && s.logId === null && !s.weight.trim()) {
              return {
                ...s,
                weight: String(response.log.weight),
              };
            }
            return s;
          });

          return {
            ...b,
            sets: nextSets,
          };
        })
      );
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setKeyFlag(setSavingKeys, row.key, false);
    }
  };

  const handleDeleteSet = async (
    block: PersistedExerciseBlock,
    row: PersistedDraftSet
  ) => {
    if (savingKeys.has(row.key) || deletingKeys.has(row.key) || isFinishing) {
      return;
    }
    setErrorMessage(null);

    if (row.logId === null) {
      updateActiveWorkoutBlocks((prev) =>
        prev.map((b) => {
          if (b.key !== block.key) {
            return b;
          }
          const remaining = b.sets
            .filter((s) => s.key !== row.key)
            .map((s, idx) => ({ ...s, setNo: idx + 1 }));
          return { ...b, sets: remaining };
        })
      );
      return;
    }

    setKeyFlag(setDeletingKeys, row.key, true);
    try {
      await deleteSetLog(row.logId);
      updateActiveWorkoutBlocks((prev) =>
        prev.map((b) => {
          if (b.key !== block.key) {
            return b;
          }
          const remaining = b.sets
            .filter((s) => s.key !== row.key)
            .map((s, idx) => ({ ...s, setNo: idx + 1 }));
          return { ...b, sets: remaining };
        })
      );
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setKeyFlag(setDeletingKeys, row.key, false);
    }
  };

  const handleAddSetRow = (blockKey: string) => {
    updateActiveWorkoutBlocks((prev) =>
      prev.map((b) => {
        if (b.key !== blockKey) {
          return b;
        }
        const prevWeight = b.sets[b.sets.length - 1]?.weight ?? '';
        return {
          ...b,
          sets: [
            ...b.sets,
            {
              key: makeKey('set'),
              logId: null,
              setNo: b.sets.length + 1,
              weight: prevWeight,
              rep: '',
              rir: '',
              isDirty: false,
              plan: null,
            },
          ],
        };
      })
    );
  };

  const handleAddExtraExercise = (exercise: ExerciseItem) => {
    const newBlockKey = makeKey('ex');
    const newBlock: PersistedExerciseBlock = {
      key: newBlockKey,
      exerciseId: exercise.id,
      exerciseName: exercise.exercisesname,
      subCategoryName: exercise.subcategoryname,
      isCustom: exercise.is_custom,
      minRep: 8,
      maxRep: 12,
      lastLog: null,
      sets: Array.from({ length: 3 }, (_, idx) => ({
        key: makeKey('set'),
        logId: null,
        setNo: idx + 1,
        weight: '',
        rep: '',
        rir: '',
        isDirty: false,
        plan: null,
      })),
    };

    updateActiveWorkoutBlocks((prev) => [...prev, newBlock]);

    if (userId !== null) {
      void getExerciseLastLog(exercise.id, userId)
        .then((lastLog) => {
          if (!lastLog) {
            return;
          }
          updateActiveWorkoutBlocks((prev) =>
            prev.map((b) => {
              if (b.key !== newBlockKey) {
                return b;
              }
              return {
                ...b,
                lastLog,
                sets: b.sets.map((s, idx) =>
                  idx === 0 && !s.weight.trim() && s.logId === null
                    ? { ...s, weight: String(lastLog.weight) }
                    : s
                ),
              };
            })
          );
        })
        .catch(() => {
          // Non-blocking
        });
    }
  };

  const savePendingAndFinish = async () => {
    if (isFinishing || isDiscarding) {
      return;
    }
    setErrorMessage(null);
    setIsFinishing(true);
    try {
      for (const item of pendingSavableSets) {
        if (item.row.logId === null) {
          await addSetLog({
            workout_id: workoutId,
            exercise_id: item.block.exerciseId,
            set_no: item.row.setNo,
            weight: item.weight,
            rep: item.rep,
            rep_range_min: item.block.minRep,
            rep_range_max: item.block.maxRep,
            rir: item.rir,
          });
        } else {
          await updateSetLog(item.row.logId, {
            set_no: item.row.setNo,
            weight: item.weight,
            rep: item.rep,
            rep_range_min: item.block.minRep,
            rep_range_max: item.block.maxRep,
            rir: item.rir,
          });
        }
      }
      navigatingHomeRef.current = true;
      await clearActiveWorkout();
      router.replace('/(tabs)/workout');
    } catch (error) {
      navigatingHomeRef.current = false;
      setErrorMessage(mapApiErrorToMessage(error, t));
      setIsFinishing(false);
    }
  };

  const performDiscard = async () => {
    if (isDiscarding || isFinishing) {
      return;
    }
    setIsDiscarding(true);
    setErrorMessage(null);
    try {
      await deleteWorkout(workoutId);
      navigatingHomeRef.current = true;
      await clearActiveWorkout();
      router.replace('/(tabs)/workout');
    } catch (error) {
      navigatingHomeRef.current = false;
      setErrorMessage(mapApiErrorToMessage(error, t));
      setIsDiscarding(false);
    }
  };

  const handleDiscardPress = () => {
    setDialogType('discard');
  };

  const handleFinishPress = () => {
    setDialogType('finish');
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Top Bar: Left minimizes WITHOUT ending workout; Right explicitly Finishes */}
        <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
          <Pressable
            onPress={minimizeWorkout}
            disabled={isDiscarding || isFinishing}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.circleButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed || isDiscarding || isFinishing ? 0.7 : 1,
              },
            ]}
          >
            <Ionicons name="chevron-down" size={20} color={colors.textPrimary} />
          </Pressable>

          <View style={styles.headerCenter}>
            <Text
              style={[styles.workoutTitle, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {workoutName}
            </Text>
            <View style={styles.headerMetaRow}>
              <WorkoutTimer startedAt={startedAt} color={colors.accentText} />
              <Text style={[styles.metaDot, { color: colors.textMuted }]}>•</Text>
              <Text style={[styles.setsMetaText, { color: colors.textSecondary }]}>
                {totalLoggedSets} {t.activeWorkout.setsCompletedSuffix}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleFinishPress}
            disabled={isDiscarding || isFinishing}
            style={({ pressed }) => [
              styles.finishPill,
              {
                backgroundColor: colors.accent,
                opacity: pressed || isFinishing ? 0.8 : 1,
              },
            ]}
          >
            {isFinishing ? (
              <ActivityIndicator size="small" color={colors.accentOnPrimary} />
            ) : (
              <Text style={[styles.finishPillText, { color: colors.accentOnPrimary }]}>
                {t.activeWorkout.finishButton}
              </Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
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

          {blocks.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="barbell-outline" size={28} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {t.activeWorkout.emptyWorkoutNotice}
              </Text>
            </View>
          ) : (
            blocks.map((block, blockIndex) => {
              const latestPlan =
                [...block.sets].reverse().find((s) => s.plan !== null)?.plan ?? null;
              const planMeta = latestPlan
                ? getStatusMeta(latestPlan.status, latestPlan.primary_plan.message)
                : null;
              const localizedPlan = latestPlan
                ? localizeNextSetPlan(latestPlan, language)
                : null;
              const previousLines = block.lastLog
                ? localizeProgressLines(block.lastLog.progress, language)
                : [];
              const previousPalette = block.lastLog
                ? resolveTonePalette(getProgressTone(null, block.lastLog.progress))
                : null;

              return (
                <View
                  key={block.key}
                  style={[
                    styles.exerciseCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  {/* Exercise Header */}
                  <View style={styles.exerciseHeader}>
                    <View
                      style={[styles.orderBadge, { backgroundColor: colors.accentSoft }]}
                    >
                      <Text style={[styles.orderBadgeText, { color: colors.accentText }]}>
                        {blockIndex + 1}
                      </Text>
                    </View>

                    <View style={styles.exerciseTitleBlock}>
                      <Text
                        style={[styles.exerciseName, { color: colors.textPrimary }]}
                        numberOfLines={1}
                      >
                        {localizeExerciseName(
                          block.exerciseName,
                          language,
                          block.isCustom
                        )}
                      </Text>
                      <Text style={[styles.exerciseSub, { color: colors.textSecondary }]}>
                        {localizeSubCategory(block.subCategoryName, language)}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.targetPill,
                        { backgroundColor: colors.surfaceElevated },
                      ]}
                    >
                      <Text style={[styles.targetPillText, { color: colors.textPrimary }]}>
                        {block.minRep}–{block.maxRep}
                      </Text>
                    </View>
                  </View>

                  {/* TOP FEEDBACK: Previous Session Performance & Today's Target */}
                  {block.lastLog && previousPalette ? (
                    <View
                      style={[
                        styles.previousFeedbackCard,
                        {
                          backgroundColor: colors.inputBackground,
                          borderColor: previousPalette.border,
                        },
                      ]}
                    >
                      <View style={styles.previousHeaderRow}>
                        <View style={styles.previousTitleRow}>
                          <Ionicons
                            name="time-outline"
                            size={15}
                            color={previousPalette.fg}
                          />
                          <Text
                            style={[
                              styles.previousFeedbackTitle,
                              { color: previousPalette.fg },
                            ]}
                          >
                            {t.activeWorkout.previousFeedbackTitle}
                          </Text>
                        </View>
                        <Text style={[styles.previousDate, { color: colors.textMuted }]}>
                          {isoDateToDisplay(block.lastLog.workoutdate)}
                        </Text>
                      </View>

                      <Text style={[styles.previousLine, { color: colors.textSecondary }]}>
                        <Text style={{ fontWeight: '700', color: colors.textPrimary }}>
                          {t.activeWorkout.previousLabel}:{' '}
                        </Text>
                        {block.lastLog.weight} kg × {block.lastLog.rep} · RIR{' '}
                        {block.lastLog.rir}
                      </Text>

                      {previousLines.length > 0 ? (
                        <View style={styles.previousTargetWrap}>
                          <Text
                            style={[
                              styles.previousTargetPrimary,
                              { color: previousPalette.fg },
                            ]}
                          >
                            {t.activeWorkout.targetLabel}: {previousLines[0]}
                          </Text>
                          {previousLines.slice(1).map((altLine, idx) => (
                            <Text
                              key={`${block.key}-prev-alt-${idx}`}
                              style={[
                                styles.previousTargetAlt,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {altLine}
                            </Text>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  {/* Column Headers */}
                  <View style={styles.tableHeader}>
                    <Text style={[styles.colHeaderSet, { color: colors.textMuted }]}>
                      {t.activeWorkout.colSet}
                    </Text>
                    <Text style={[styles.colHeaderInput, { color: colors.textMuted }]}>
                      {t.activeWorkout.colWeight}
                    </Text>
                    <Text style={[styles.colHeaderInput, { color: colors.textMuted }]}>
                      {t.activeWorkout.colReps}
                    </Text>
                    <Text style={[styles.colHeaderInput, { color: colors.textMuted }]}>
                      {t.activeWorkout.colRir}
                    </Text>
                    <View style={styles.colHeaderActions} />
                  </View>

                  {/* Set Rows */}
                  <View style={styles.setsContainer}>
                    {block.sets.map((row) => {
                      const isSavedClean = row.logId !== null && !row.isDirty;
                      const isRowSaving = savingKeys.has(row.key);
                      const isRowDeleting = deletingKeys.has(row.key);

                      return (
                        <View key={row.key} style={styles.setRow}>
                          <View
                            style={[
                              styles.setNumberBadge,
                              {
                                backgroundColor: isSavedClean
                                  ? colors.successSoft
                                  : colors.surfaceElevated,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.setNumberText,
                                {
                                  color: isSavedClean
                                    ? colors.success
                                    : colors.textPrimary,
                                },
                              ]}
                            >
                              {row.setNo}
                            </Text>
                          </View>

                          <TextInput
                            value={row.weight}
                            onChangeText={(v) =>
                              updateSetField(block.key, row.key, 'weight', v)
                            }
                            placeholder={block.lastLog ? String(block.lastLog.weight) : '0'}
                            placeholderTextColor={colors.textMuted}
                            keyboardType="decimal-pad"
                            style={[
                              styles.setInput,
                              {
                                backgroundColor: colors.inputBackground,
                                borderColor: isSavedClean
                                  ? colors.success
                                  : colors.border,
                                color: colors.textPrimary,
                              },
                            ]}
                          />

                          <TextInput
                            value={row.rep}
                            onChangeText={(v) =>
                              updateSetField(block.key, row.key, 'rep', v)
                            }
                            placeholder={`${block.minRep}-${block.maxRep}`}
                            placeholderTextColor={colors.textMuted}
                            keyboardType="number-pad"
                            style={[
                              styles.setInput,
                              {
                                backgroundColor: colors.inputBackground,
                                borderColor: isSavedClean
                                  ? colors.success
                                  : colors.border,
                                color: colors.textPrimary,
                              },
                            ]}
                          />

                          <TextInput
                            value={row.rir}
                            onChangeText={(v) =>
                              updateSetField(block.key, row.key, 'rir', v)
                            }
                            placeholder="1"
                            placeholderTextColor={colors.textMuted}
                            keyboardType="number-pad"
                            style={[
                              styles.setInput,
                              {
                                backgroundColor: colors.inputBackground,
                                borderColor: isSavedClean
                                  ? colors.success
                                  : colors.border,
                                color: colors.textPrimary,
                              },
                            ]}
                          />

                          <View style={styles.setRowActions}>
                            <Pressable
                              onPress={() => void handleSaveSet(block, row)}
                              disabled={isRowSaving || isRowDeleting || isFinishing}
                              style={({ pressed }) => [
                                styles.saveSetBtn,
                                {
                                  backgroundColor: isSavedClean
                                    ? colors.successSoft
                                    : colors.accent,
                                  opacity: pressed || isRowSaving ? 0.75 : 1,
                                },
                              ]}
                            >
                              {isRowSaving ? (
                                <ActivityIndicator
                                  size="small"
                                  color={
                                    isSavedClean
                                      ? colors.success
                                      : colors.accentOnPrimary
                                  }
                                />
                              ) : (
                                <Ionicons
                                  name={
                                    row.logId !== null && row.isDirty
                                      ? 'refresh'
                                      : 'checkmark'
                                  }
                                  size={17}
                                  color={
                                    isSavedClean
                                      ? colors.success
                                      : colors.accentOnPrimary
                                  }
                                />
                              )}
                            </Pressable>

                            {block.sets.length > 1 || row.logId !== null ? (
                              <Pressable
                                onPress={() => void handleDeleteSet(block, row)}
                                disabled={isRowSaving || isRowDeleting || isFinishing}
                                hitSlop={6}
                                style={[
                                  styles.deleteSetBtn,
                                  { backgroundColor: colors.dangerSoft },
                                ]}
                              >
                                {isRowDeleting ? (
                                  <ActivityIndicator size="small" color={colors.danger} />
                                ) : (
                                  <Ionicons
                                    name="close"
                                    size={14}
                                    color={colors.danger}
                                  />
                                )}
                              </Pressable>
                            ) : (
                              <View style={styles.deleteSetSpacer} />
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  {/* Add Set Button */}
                  <Pressable
                    onPress={() => handleAddSetRow(block.key)}
                    disabled={isFinishing}
                    style={({ pressed }) => [
                      styles.addSetButton,
                      {
                        backgroundColor: colors.surfaceElevated,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="add" size={16} color={colors.textPrimary} />
                    <Text style={[styles.addSetText, { color: colors.textPrimary }]}>
                      {t.activeWorkout.addSetButton}
                    </Text>
                  </Pressable>

                  {/* BOTTOM PLAN: Next Week Plan */}
                  {localizedPlan && planMeta ? (
                    <View
                      style={[
                        styles.planCard,
                        {
                          backgroundColor: colors.inputBackground,
                          borderColor: planMeta.border,
                        },
                      ]}
                    >
                      <View style={styles.planTopRow}>
                        <View style={styles.planTitleWrap}>
                          <Ionicons
                            name="trending-up"
                            size={16}
                            color={planMeta.fg}
                          />
                          <Text style={[styles.planTitle, { color: colors.textPrimary }]}>
                            {t.activeWorkout.nextPlanTitle}
                          </Text>
                        </View>
                        <View
                          style={[styles.statusBadge, { backgroundColor: planMeta.bg }]}
                        >
                          <Text style={[styles.statusBadgeText, { color: planMeta.fg }]}>
                            {planMeta.label}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.planMessage, { color: planMeta.fg }]}>
                        {localizedPlan.primary}
                      </Text>

                      {localizedPlan.alternative ? (
                        <Text
                          style={[
                            styles.planAlternative,
                            { color: colors.textSecondary },
                          ]}
                        >
                          {t.activeWorkout.alternativeLabel}:{' '}
                          {localizedPlan.alternative}
                        </Text>
                      ) : null}
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.planHintRow,
                        {
                          backgroundColor: colors.inputBackground,
                          borderColor: colors.borderSubtle,
                        },
                      ]}
                    >
                      <Ionicons
                        name="trending-up-outline"
                        size={14}
                        color={colors.textMuted}
                      />
                      <Text style={[styles.planHintText, { color: colors.textMuted }]}>
                        {t.activeWorkout.nextPlanEmptyHint}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })
          )}

          {/* Add Extra Exercise Button */}
          <Pressable
            onPress={() => setPickerVisible(true)}
            disabled={isFinishing || isDiscarding}
            style={({ pressed }) => [
              styles.addExerciseButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.accent,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="add-circle-outline" size={20} color={colors.accentText} />
            <Text style={[styles.addExerciseText, { color: colors.accentText }]}>
              {t.activeWorkout.addExerciseButton}
            </Text>
          </Pressable>

          {/* Explicit Cancel / Discard Workout Button at bottom so it can never be hit by accident */}
          <Pressable
            onPress={handleDiscardPress}
            disabled={isFinishing || isDiscarding}
            style={({ pressed }) => [
              styles.discardButton,
              {
                backgroundColor: colors.dangerSoft,
                borderColor: colors.danger,
                opacity: pressed || isDiscarding ? 0.75 : 1,
              },
            ]}
          >
            {isDiscarding ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={16} color={colors.danger} />
                <Text style={[styles.discardButtonText, { color: colors.danger }]}>
                  {t.activeWorkout.discardTitle}
                </Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <ExercisePickerModal
        visible={pickerVisible}
        selectedExerciseIds={selectedExerciseIds}
        onClose={() => setPickerVisible(false)}
        onSelect={handleAddExtraExercise}
      />

      <AppDialog
        visible={dialogType === 'finish'}
        title={
          totalLoggedSets > 0 || pendingSavableSets.length > 0
            ? t.activeWorkout.finishConfirmTitle
            : t.activeWorkout.finishEmptyTitle
        }
        message={
          totalLoggedSets > 0 || pendingSavableSets.length > 0
            ? t.activeWorkout.finishConfirmMessage
            : t.activeWorkout.finishEmptyMessage
        }
        tone="accent"
        icon="checkmark-circle-outline"
        onDismiss={() => setDialogType('none')}
        actions={[
          {
            label: t.activeWorkout.keepWorking,
            variant: 'secondary',
            onPress: () => setDialogType('none'),
          },
          {
            label: t.activeWorkout.finishAnyway,
            variant: 'primary',
            onPress: () => {
              setDialogType('none');
              void savePendingAndFinish();
            },
          },
          {
            label: t.activeWorkout.discardConfirm,
            variant: 'destructive',
            onPress: () => {
              setDialogType('none');
              void performDiscard();
            },
          },
        ]}
      />

      <AppDialog
        visible={dialogType === 'discard'}
        title={t.activeWorkout.discardTitle}
        message={t.activeWorkout.discardMessage}
        tone="danger"
        icon="trash-outline"
        onDismiss={() => setDialogType('none')}
        actions={[
          {
            label: t.activeWorkout.discardConfirm,
            variant: 'destructive',
            onPress: () => {
              setDialogType('none');
              void performDiscard();
            },
          },
          {
            label: t.activeWorkout.keepWorking,
            variant: 'secondary',
            onPress: () => setDialogType('none'),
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
  flex: {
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
  workoutTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  headerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  metaDot: {
    fontSize: 12,
  },
  setsMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  finishPill: {
    minWidth: 66,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  finishPillText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
    gap: 16,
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
  emptyCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  exerciseCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  orderBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  exerciseTitleBlock: {
    flex: 1,
    gap: 2,
  },
  exerciseName: {
    fontSize: 16,
    fontWeight: '800',
  },
  exerciseSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  targetPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  targetPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  previousFeedbackCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  previousHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previousTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  previousFeedbackTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  previousDate: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  previousLine: {
    fontSize: 12.5,
  },
  previousTargetWrap: {
    gap: 3,
    paddingTop: 2,
  },
  previousTargetPrimary: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  previousTargetAlt: {
    fontSize: 12,
    lineHeight: 17,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  colHeaderSet: {
    width: 28,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  colHeaderInput: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  colHeaderActions: {
    width: 68,
  },
  setsContainer: {
    gap: 8,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setNumberBadge: {
    width: 28,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setNumberText: {
    fontSize: 13,
    fontWeight: '800',
  },
  setInput: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 14.5,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  setRowActions: {
    width: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  saveSetBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  deleteSetBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  deleteSetSpacer: {
    width: 28,
  },
  addSetButton: {
    height: 36,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 2,
  },
  addSetText: {
    fontSize: 13,
    fontWeight: '700',
  },
  planCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  planTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  planTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  planMessage: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  planAlternative: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  planHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  planHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  addExerciseButton: {
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addExerciseText: {
    fontSize: 15,
    fontWeight: '700',
  },
  discardButton: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  discardButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
