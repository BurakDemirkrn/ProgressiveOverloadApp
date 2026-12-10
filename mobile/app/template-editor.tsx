import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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
import { ExercisePickerModal } from '../src/components/ExercisePickerModal';
import { RADIUS, SPACING } from '../src/constants/theme';
import {
  localizeExerciseName,
  localizeSubCategory,
} from '../src/constants/exerciseTranslations';
import { useApp } from '../src/context/AppContext';
import {
  addExerciseToTemplate,
  createTemplate,
  deleteTemplate,
  deleteTemplateExercise,
  getTemplateDetail,
  reorderTemplateExercises,
  updateTemplateExercise,
  updateTemplateName,
  type ExerciseItem,
  type WorkoutTemplate,
} from '../src/services/api';
import { mapApiErrorToMessage, sanitizeTextInput } from '../src/utils/validation';

interface DraftExercise {
  key: string;
  templateExerciseId: number | null;
  exerciseId: number;
  exerciseName: string;
  subCategoryName: string;
  isCustom: boolean;
  defaultSets: string;
  defaultMinRep: string;
  defaultMaxRep: string;
}

let draftKeyCounter = 0;
function nextDraftKey(): string {
  draftKeyCounter += 1;
  return `draft-${Date.now()}-${draftKeyCounter}`;
}

function parseClampedInt(raw: string, fallback: number, max: number): number {
  const num = Number.parseInt(raw.replace(/\D/g, ''), 10);
  if (!Number.isFinite(num) || num < 1) {
    return fallback;
  }
  return Math.min(max, num);
}

export default function TemplateEditorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ templateId?: string }>();
  const { colors, t, language, isHydrated, userId } = useApp();

  const parsedTemplateId = useMemo(() => {
    const raw = Array.isArray(params.templateId) ? params.templateId[0] : params.templateId;
    if (!raw) {
      return null;
    }
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
  }, [params.templateId]);

  const isEditMode = parsedTemplateId !== null;

  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [initialTemplate, setInitialTemplate] = useState<WorkoutTemplate | null>(null);
  const [templateName, setTemplateName] = useState('');
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);

  const loadTemplate = useCallback(async () => {
    if (parsedTemplateId === null) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const detail = await getTemplateDetail(parsedTemplateId);
      setInitialTemplate(detail);
      setTemplateName(detail.templatename);
      setDraftExercises(
        detail.exercises.map((ex) => ({
          key: `te-${ex.id}`,
          templateExerciseId: ex.id,
          exerciseId: ex.exercisesid,
          exerciseName: ex.exercisesname,
          subCategoryName: ex.subcategoryname,
          isCustom: ex.is_custom,
          defaultSets: String(ex.defaultsets),
          defaultMinRep: String(ex.defaultminrep),
          defaultMaxRep: String(ex.defaultmaxrep),
        }))
      );
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsLoading(false);
    }
  }, [parsedTemplateId, t]);

  useEffect(() => {
    if (isEditMode) {
      void loadTemplate();
    }
  }, [isEditMode, loadTemplate]);

  const selectedExerciseIds = useMemo(
    () => draftExercises.map((ex) => ex.exerciseId),
    [draftExercises]
  );

  const handleAddExercise = (exercise: ExerciseItem) => {
    setDraftExercises((prev) => [
      ...prev,
      {
        key: nextDraftKey(),
        templateExerciseId: null,
        exerciseId: exercise.id,
        exerciseName: exercise.exercisesname,
        subCategoryName: exercise.subcategoryname,
        isCustom: exercise.is_custom,
        defaultSets: '3',
        defaultMinRep: '8',
        defaultMaxRep: '12',
      },
    ]);
  };

  const handleExerciseMutated = (
    action: 'updated' | 'deleted',
    exercise: ExerciseItem
  ) => {
    if (action === 'updated') {
      setDraftExercises((prev) =>
        prev.map((item) =>
          item.exerciseId === exercise.id
            ? {
                ...item,
                exerciseName: exercise.exercisesname,
                subCategoryName: exercise.subcategoryname,
              }
            : item
        )
      );
    } else {
      setDraftExercises((prev) => prev.filter((item) => item.exerciseId !== exercise.id));
      setInitialTemplate((prev) =>
        prev
          ? {
              ...prev,
              exercises: prev.exercises.filter((ex) => ex.exercisesid !== exercise.id),
            }
          : null
      );
    }
  };

  const updateDraftField = (
    key: string,
    field: 'defaultSets' | 'defaultMinRep' | 'defaultMaxRep',
    value: string
  ) => {
    const cleaned = value.replace(/\D/g, '').slice(0, 2);
    setDraftExercises((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: cleaned } : item))
    );
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= draftExercises.length) {
      return;
    }
    setDraftExercises((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const removeExercise = (key: string) => {
    setDraftExercises((prev) => prev.filter((item) => item.key !== key));
  };

  const confirmDeleteTemplate = async () => {
    if (parsedTemplateId === null) {
      return;
    }
    setDeleteDialogVisible(false);
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await deleteTemplate(parsedTemplateId);
      router.back();
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
      setIsDeleting(false);
    }
  };

  const handleDeleteTemplate = () => {
    if (parsedTemplateId === null) {
      return;
    }
    setDeleteDialogVisible(true);
  };

  const handleSave = async () => {
    if (userId === null || isSaving || isDeleting) {
      return;
    }
    setErrorMessage(null);

    const trimmedName = sanitizeTextInput(templateName, 100);
    if (!trimmedName) {
      setErrorMessage(t.templateEditor.nameRequired);
      return;
    }

    const normalizedExercises = draftExercises.map((ex) => ({
      ...ex,
      setsNum: parseClampedInt(ex.defaultSets, 3, 30),
      minRepNum: parseClampedInt(ex.defaultMinRep, 8, 200),
      maxRepNum: parseClampedInt(ex.defaultMaxRep, 12, 200),
    }));

    for (const ex of normalizedExercises) {
      if (ex.minRepNum > ex.maxRepNum) {
        const displayName = localizeExerciseName(
          ex.exerciseName,
          language,
          ex.isCustom
        );
        setErrorMessage(`${displayName}: ${t.templateEditor.repRangeInvalid}`);
        return;
      }
    }

    setIsSaving(true);
    try {
      if (!isEditMode || parsedTemplateId === null || !initialTemplate) {
        await createTemplate({
          user_id: userId,
          template_name: trimmedName,
          exercises: normalizedExercises.map((ex, index) => ({
            exercise_id: ex.exerciseId,
            exercises_order: index + 1,
            default_sets: ex.setsNum,
            default_min_rep: ex.minRepNum,
            default_max_rep: ex.maxRepNum,
          })),
        });
      } else {
        // 1. Update template name if changed
        if (trimmedName !== initialTemplate.templatename) {
          await updateTemplateName(parsedTemplateId, trimmedName);
        }

        const initialById = new Map(initialTemplate.exercises.map((ex) => [ex.id, ex]));
        const keptExistingIds = new Set(
          normalizedExercises
            .map((ex) => ex.templateExerciseId)
            .filter((id): id is number => id !== null)
        );

        // 2. Delete removed exercises in parallel
        const removedIds = initialTemplate.exercises
          .filter((ex) => !keptExistingIds.has(ex.id))
          .map((ex) => ex.id);

        if (removedIds.length > 0) {
          await Promise.all(
            removedIds.map((teId) => deleteTemplateExercise(parsedTemplateId, teId))
          );
        }

        // 3. Update existing exercises whose set/rep settings changed in parallel
        const updateCalls: Promise<unknown>[] = [];
        for (const ex of normalizedExercises) {
          if (ex.templateExerciseId === null) {
            continue;
          }
          const orig = initialById.get(ex.templateExerciseId);
          if (
            orig &&
            (orig.defaultsets !== ex.setsNum ||
              orig.defaultminrep !== ex.minRepNum ||
              orig.defaultmaxrep !== ex.maxRepNum)
          ) {
            updateCalls.push(
              updateTemplateExercise(parsedTemplateId, ex.templateExerciseId, {
                default_sets: ex.setsNum,
                default_min_rep: ex.minRepNum,
                default_max_rep: ex.maxRepNum,
              })
            );
          }
        }
        if (updateCalls.length > 0) {
          await Promise.all(updateCalls);
        }

        // 4. Add newly added exercises using non-colliding temporary orders
        let tempOrder =
          Math.max(1000, ...initialTemplate.exercises.map((e) => e.exercisesorder)) + 1;

        const finalOrderedIds: number[] = [];
        let hasNewExercise = false;

        for (const ex of normalizedExercises) {
          if (ex.templateExerciseId !== null) {
            finalOrderedIds.push(ex.templateExerciseId);
          } else {
            hasNewExercise = true;
            const added = await addExerciseToTemplate(parsedTemplateId, {
              exercise_id: ex.exerciseId,
              exercises_order: tempOrder,
              default_sets: ex.setsNum,
              default_min_rep: ex.minRepNum,
              default_max_rep: ex.maxRepNum,
            });
            tempOrder += 1;
            finalOrderedIds.push(added.id);
          }
        }

        // 5. Reorder cleanly to 1..N if order, additions, or removals changed
        const initialOrderIds = initialTemplate.exercises.map((e) => e.id);
        const orderChanged =
          hasNewExercise ||
          removedIds.length > 0 ||
          finalOrderedIds.length !== initialOrderIds.length ||
          finalOrderedIds.some((id, idx) => id !== initialOrderIds[idx]);

        if (orderChanged && finalOrderedIds.length > 0) {
          await reorderTemplateExercises(parsedTemplateId, finalOrderedIds);
        }
      }

      router.back();
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsSaving(false);
    }
  };

  if (isHydrated && userId === null) {
    return <Redirect href="/" />;
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.circleButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
          </Pressable>

          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            {isEditMode ? t.templateEditor.editTitle : t.templateEditor.createTitle}
          </Text>

          {isEditMode ? (
            <Pressable
              onPress={handleDeleteTemplate}
              disabled={isDeleting || isSaving}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.circleButton,
                {
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.danger,
                  opacity: pressed || isDeleting ? 0.7 : 1,
                },
              ]}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color={colors.danger} />
              ) : (
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              )}
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color={colors.accentText} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
              {t.templateEditor.loadingTemplate}
            </Text>
          </View>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Template Name Card */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  {t.templateEditor.nameLabel}
                </Text>
                <TextInput
                  value={templateName}
                  onChangeText={setTemplateName}
                  placeholder={t.templateEditor.namePlaceholder}
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                  maxLength={100}
                  style={[
                    styles.nameInput,
                    {
                      backgroundColor: colors.inputBackground,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                />
              </View>

              {/* Exercises Section Header */}
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  {t.templateEditor.exercisesTitle}
                </Text>
                <View style={[styles.countPill, { backgroundColor: colors.accentSoft }]}>
                  <Text style={[styles.countPillText, { color: colors.accentText }]}>
                    {draftExercises.length}
                  </Text>
                </View>
              </View>

              {/* Exercise Draft Cards */}
              {draftExercises.length === 0 ? (
                <View
                  style={[
                    styles.emptyCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="barbell-outline" size={26} color={colors.textMuted} />
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    {t.templateEditor.emptyExercisesText}
                  </Text>
                </View>
              ) : (
                <View style={styles.exerciseList}>
                  {draftExercises.map((item, index) => (
                    <View
                      key={item.key}
                      style={[
                        styles.exerciseCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <View style={styles.exerciseTopRow}>
                        <View
                          style={[styles.orderBadge, { backgroundColor: colors.accentSoft }]}
                        >
                          <Text style={[styles.orderBadgeText, { color: colors.accentText }]}>
                            {index + 1}
                          </Text>
                        </View>

                        <View style={styles.exerciseMeta}>
                          <View style={styles.exerciseNameRow}>
                            <Text
                              style={[styles.exerciseName, { color: colors.textPrimary }]}
                              numberOfLines={1}
                            >
                              {localizeExerciseName(
                                item.exerciseName,
                                language,
                                item.isCustom
                              )}
                            </Text>
                            {item.isCustom ? (
                              <View
                                style={[
                                  styles.customTag,
                                  { backgroundColor: colors.accentSoft },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.customTagText,
                                    { color: colors.accentText },
                                  ]}
                                >
                                  {t.templateEditor.customBadge}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={[styles.exerciseSub, { color: colors.textSecondary }]}>
                            {localizeSubCategory(item.subCategoryName, language)}
                          </Text>
                        </View>

                        <View style={styles.exerciseControls}>
                          <Pressable
                            onPress={() => moveExercise(index, -1)}
                            disabled={index === 0}
                            hitSlop={6}
                            style={[
                              styles.miniBtn,
                              {
                                backgroundColor: colors.surfaceElevated,
                                opacity: index === 0 ? 0.35 : 1,
                              },
                            ]}
                          >
                            <Ionicons
                              name="chevron-up"
                              size={15}
                              color={colors.textPrimary}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => moveExercise(index, 1)}
                            disabled={index === draftExercises.length - 1}
                            hitSlop={6}
                            style={[
                              styles.miniBtn,
                              {
                                backgroundColor: colors.surfaceElevated,
                                opacity: index === draftExercises.length - 1 ? 0.35 : 1,
                              },
                            ]}
                          >
                            <Ionicons
                              name="chevron-down"
                              size={15}
                              color={colors.textPrimary}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => removeExercise(item.key)}
                            hitSlop={6}
                            style={[
                              styles.miniBtn,
                              { backgroundColor: colors.dangerSoft },
                            ]}
                          >
                            <Ionicons name="close" size={15} color={colors.danger} />
                          </Pressable>
                        </View>
                      </View>

                      {/* Sets / Min Rep / Max Rep row */}
                      <View style={styles.metricsRow}>
                        <View style={styles.metricBox}>
                          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                            {t.templateEditor.setsLabel}
                          </Text>
                          <TextInput
                            value={item.defaultSets}
                            onChangeText={(v) =>
                              updateDraftField(item.key, 'defaultSets', v)
                            }
                            keyboardType="number-pad"
                            maxLength={2}
                            style={[
                              styles.metricInput,
                              {
                                backgroundColor: colors.inputBackground,
                                borderColor: colors.border,
                                color: colors.textPrimary,
                              },
                            ]}
                          />
                        </View>

                        <View style={styles.metricBox}>
                          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                            {t.templateEditor.minRepLabel}
                          </Text>
                          <TextInput
                            value={item.defaultMinRep}
                            onChangeText={(v) =>
                              updateDraftField(item.key, 'defaultMinRep', v)
                            }
                            keyboardType="number-pad"
                            maxLength={2}
                            style={[
                              styles.metricInput,
                              {
                                backgroundColor: colors.inputBackground,
                                borderColor: colors.border,
                                color: colors.textPrimary,
                              },
                            ]}
                          />
                        </View>

                        <View style={styles.metricBox}>
                          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                            {t.templateEditor.maxRepLabel}
                          </Text>
                          <TextInput
                            value={item.defaultMaxRep}
                            onChangeText={(v) =>
                              updateDraftField(item.key, 'defaultMaxRep', v)
                            }
                            keyboardType="number-pad"
                            maxLength={2}
                            style={[
                              styles.metricInput,
                              {
                                backgroundColor: colors.inputBackground,
                                borderColor: colors.border,
                                color: colors.textPrimary,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* Add Exercise Trigger */}
              <Pressable
                onPress={() => setPickerVisible(true)}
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
                  {t.templateEditor.addExerciseButton}
                </Text>
              </Pressable>

              {/* Error Banner */}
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
            </ScrollView>

            {/* Bottom Save Action */}
            <View
              style={[
                styles.bottomFooter,
                {
                  backgroundColor: colors.background,
                  borderTopColor: colors.borderSubtle,
                },
              ]}
            >
              <Pressable
                onPress={() => void handleSave()}
                disabled={isSaving || isDeleting}
                style={({ pressed }) => [
                  styles.saveButton,
                  {
                    backgroundColor: colors.accent,
                    opacity: isSaving ? 0.7 : pressed ? 0.9 : 1,
                  },
                ]}
              >
                {isSaving ? (
                  <View style={styles.savingRow}>
                    <ActivityIndicator size="small" color={colors.accentOnPrimary} />
                    <Text style={[styles.saveButtonText, { color: colors.accentOnPrimary }]}>
                      {t.templateEditor.savingButton}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.saveButtonText, { color: colors.accentOnPrimary }]}>
                    {isEditMode
                      ? t.templateEditor.saveEditButton
                      : t.templateEditor.saveCreateButton}
                  </Text>
                )}
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoidingView>

      <ExercisePickerModal
        visible={pickerVisible}
        selectedExerciseIds={selectedExerciseIds}
        onClose={() => setPickerVisible(false)}
        onSelect={handleAddExercise}
        onExerciseMutated={handleExerciseMutated}
      />

      <AppDialog
        visible={deleteDialogVisible}
        title={t.templateEditor.deleteTitle}
        message={t.templateEditor.deleteMessage}
        tone="danger"
        icon="trash-outline"
        onDismiss={() => setDeleteDialogVisible(false)}
        actions={[
          {
            label: t.templateEditor.deleteConfirm,
            variant: 'destructive',
            onPress: () => void confirmDeleteTemplate(),
          },
          {
            label: t.templateEditor.cancel,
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
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 40,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
    gap: 16,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  nameInput: {
    height: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  countPill: {
    minWidth: 26,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
  exerciseList: {
    gap: 12,
  },
  exerciseCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  exerciseTopRow: {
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
  exerciseMeta: {
    flex: 1,
    gap: 2,
  },
  exerciseNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  customTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  customTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  exerciseSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  exerciseControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricBox: {
    flex: 1,
    gap: 4,
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  metricInput: {
    height: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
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
  bottomFooter: {
    paddingHorizontal: SPACING.lg,
    paddingTop: 12,
    paddingBottom: SPACING.md,
    borderTopWidth: 1,
  },
  saveButton: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  savingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '800',
  },
});
