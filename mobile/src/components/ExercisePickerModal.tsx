import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppDialog } from './AppDialog';
import { RADIUS, SPACING } from '../constants/theme';
import {
  localizeExerciseName,
  localizeMainCategory,
  localizeSubCategory,
} from '../constants/exerciseTranslations';
import { useApp } from '../context/AppContext';
import {
  createCustomExercise,
  deleteCustomExercise,
  getCategories,
  getExercises,
  updateCustomExercise,
  type CategoryItem,
  type ExerciseItem,
} from '../services/api';
import { mapApiErrorToMessage, sanitizeTextInput } from '../utils/validation';

interface ExercisePickerModalProps {
  visible: boolean;
  selectedExerciseIds?: number[];
  onClose: () => void;
  onSelect: (exercise: ExerciseItem) => void;
  onExerciseMutated?: (action: 'updated' | 'deleted', exercise: ExerciseItem) => void;
}

interface MainCategoryGroup {
  mainId: number;
  mainName: string;
  subs: { subId: number; subName: string }[];
}

export function ExercisePickerModal({
  visible,
  selectedExerciseIds = [],
  onClose,
  onSelect,
  onExerciseMutated,
}: ExercisePickerModalProps) {
  const { colors, t, language, userId } = useApp();

  const [mode, setMode] = useState<'list' | 'custom_form'>('list');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMainId, setSelectedMainId] = useState<number | null>(null);
  const [selectedSubId, setSelectedSubId] = useState<number | null>(null);

  // Custom exercise form state
  const [editingExercise, setEditingExercise] = useState<ExerciseItem | null>(null);
  const [customName, setCustomName] = useState('');
  const [customMainId, setCustomMainId] = useState<number | null>(null);
  const [customSubId, setCustomSubId] = useState<number | null>(null);
  const [isSavingCustom, setIsSavingCustom] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [exerciseToDelete, setExerciseToDelete] = useState<ExerciseItem | null>(null);

  const loadCatalog = useCallback(async () => {
    if (userId === null) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [cats, exs] = await Promise.all([
        getCategories(),
        getExercises({ userId }),
      ]);
      setCategories(cats);
      setExercises(exs);
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsLoading(false);
    }
  }, [userId, t]);

  useEffect(() => {
    if (visible) {
      setMode('list');
      setErrorMessage(null);
      void loadCatalog();
    }
  }, [visible, loadCatalog]);

  const categoryGroups = useMemo<MainCategoryGroup[]>(() => {
    const map = new Map<number, MainCategoryGroup>();
    for (const item of categories) {
      let group = map.get(item.main_id);
      if (!group) {
        group = {
          mainId: item.main_id,
          mainName: item.maincategoryname,
          subs: [],
        };
        map.set(item.main_id, group);
      }
      group.subs.push({ subId: item.sub_id, subName: item.subcategoryname });
    }
    return Array.from(map.values());
  }, [categories]);

  const activeSubCategories = useMemo(() => {
    if (selectedMainId === null) {
      return [];
    }
    return categoryGroups.find((g) => g.mainId === selectedMainId)?.subs ?? [];
  }, [categoryGroups, selectedMainId]);

  const customFormSubs = useMemo(() => {
    if (customMainId === null) {
      return [];
    }
    return categoryGroups.find((g) => g.mainId === customMainId)?.subs ?? [];
  }, [categoryGroups, customMainId]);

  const indexedExercises = useMemo(() => {
    const locale = language === 'tr' ? 'tr-TR' : 'en-US';
    return exercises
      .map((ex) => {
        const displayName = localizeExerciseName(
          ex.exercisesname,
          language,
          ex.is_custom
        );
        const displaySub = localizeSubCategory(ex.subcategoryname, language);
        return {
          ex,
          displayName,
          displaySub,
          searchHaystack: `${displayName.toLocaleLowerCase(locale)} ${ex.exercisesname.toLocaleLowerCase()} ${displaySub.toLocaleLowerCase(locale)} ${ex.subcategoryname.toLocaleLowerCase()}`,
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName, locale));
  }, [exercises, language]);

  const filteredExercises = useMemo(() => {
    const locale = language === 'tr' ? 'tr-TR' : 'en-US';
    const q = searchQuery.trim().toLocaleLowerCase(locale);
    return indexedExercises
      .filter(({ ex, searchHaystack }) => {
        if (selectedMainId !== null && ex.maincategoryid !== selectedMainId) {
          return false;
        }
        if (selectedSubId !== null && ex.categoryid !== selectedSubId) {
          return false;
        }
        if (q && !searchHaystack.includes(q)) {
          return false;
        }
        return true;
      })
      .map((entry) => entry.ex);
  }, [indexedExercises, selectedMainId, selectedSubId, searchQuery, language]);

  const selectedSet = useMemo(() => new Set(selectedExerciseIds), [selectedExerciseIds]);

  const handleSelectMain = (mainId: number | null) => {
    setSelectedMainId(mainId);
    setSelectedSubId(null);
  };

  const openCreateCustomForm = () => {
    setErrorMessage(null);
    setEditingExercise(null);
    setCustomName('');
    const defaultMain = selectedMainId ?? categoryGroups[0]?.mainId ?? null;
    setCustomMainId(defaultMain);
    const subs = categoryGroups.find((g) => g.mainId === defaultMain)?.subs ?? [];
    setCustomSubId(selectedSubId ?? subs[0]?.subId ?? null);
    setMode('custom_form');
  };

  const openEditCustomForm = (exercise: ExerciseItem) => {
    setErrorMessage(null);
    setEditingExercise(exercise);
    setCustomName(exercise.exercisesname);
    setCustomMainId(exercise.maincategoryid || categoryGroups[0]?.mainId || null);
    setCustomSubId(exercise.categoryid);
    setMode('custom_form');
  };

  const handleSelectCustomMain = (mainId: number) => {
    setCustomMainId(mainId);
    const firstSub = categoryGroups.find((g) => g.mainId === mainId)?.subs[0]?.subId ?? null;
    setCustomSubId(firstSub);
  };

  const handleSaveCustom = async () => {
    if (userId === null || isSavingCustom) {
      return;
    }
    setErrorMessage(null);
    const trimmedName = sanitizeTextInput(customName, 100);
    if (!trimmedName) {
      setErrorMessage(t.exercisePicker.nameRequired);
      return;
    }
    if (customSubId === null) {
      setErrorMessage(t.exercisePicker.categoryRequired);
      return;
    }

    setIsSavingCustom(true);
    try {
      const matchedCat = categories.find((c) => c.sub_id === customSubId);

      if (editingExercise) {
        const updated = await updateCustomExercise(editingExercise.id, {
          user_id: userId,
          exercise_name: trimmedName,
          category_id: customSubId,
        });
        const enriched: ExerciseItem = {
          ...updated,
          subcategoryname: matchedCat?.subcategoryname ?? editingExercise.subcategoryname,
          maincategoryid: matchedCat?.main_id ?? editingExercise.maincategoryid,
        };
        setExercises((prev) =>
          prev
            .map((item) => (item.id === enriched.id ? enriched : item))
            .sort((a, b) => a.exercisesname.localeCompare(b.exercisesname))
        );
        onExerciseMutated?.('updated', enriched);
      } else {
        const created = await createCustomExercise({
          user_id: userId,
          category_id: customSubId,
          exercise_name: trimmedName,
        });
        const enriched: ExerciseItem = {
          ...created,
          subcategoryname: matchedCat?.subcategoryname ?? '',
          maincategoryid: matchedCat?.main_id ?? customMainId ?? 0,
        };
        setExercises((prev) =>
          [...prev, enriched].sort((a, b) => a.exercisesname.localeCompare(b.exercisesname))
        );
      }
      setMode('list');
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsSavingCustom(false);
    }
  };

  const confirmDeleteCustom = async (exercise: ExerciseItem) => {
    if (userId === null) {
      return;
    }
    setExerciseToDelete(null);
    setDeletingId(exercise.id);
    setErrorMessage(null);
    try {
      await deleteCustomExercise(exercise.id, userId);
      setExercises((prev) => prev.filter((item) => item.id !== exercise.id));
      onExerciseMutated?.('deleted', exercise);
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteCustom = (exercise: ExerciseItem) => {
    if (userId === null) {
      return;
    }
    setExerciseToDelete(exercise);
  };

  const renderExerciseItem = ({ item }: { item: ExerciseItem }) => {
    const isAdded = selectedSet.has(item.id);
    const isDeleting = deletingId === item.id;

    return (
      <Pressable
        onPress={() => {
          onSelect(item);
          onClose();
        }}
        style={({ pressed }) => [
          styles.exerciseRow,
          {
            backgroundColor: colors.surface,
            borderColor: isAdded ? colors.accent : colors.border,
            opacity: pressed ? 0.82 : 1,
          },
        ]}
      >
        <View style={styles.exerciseInfo}>
          <View style={styles.exerciseTitleRow}>
            <Text
              style={[styles.exerciseName, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {localizeExerciseName(item.exercisesname, language, item.is_custom)}
            </Text>
            {item.is_custom ? (
              <View style={[styles.smallBadge, { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.smallBadgeText, { color: colors.accentText }]}>
                  {t.exercisePicker.customBadge}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.exerciseSub, { color: colors.textSecondary }]}>
            {localizeSubCategory(item.subcategoryname, language)}
          </Text>
        </View>

        <View style={styles.rowActions}>
          {item.is_custom ? (
            <>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  openEditCustomForm(item);
                }}
                hitSlop={8}
                style={[styles.iconButton, { backgroundColor: colors.surfaceElevated }]}
              >
                <Ionicons name="create-outline" size={16} color={colors.textPrimary} />
              </Pressable>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  handleDeleteCustom(item);
                }}
                disabled={isDeleting}
                hitSlop={8}
                style={[styles.iconButton, { backgroundColor: colors.dangerSoft }]}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={colors.danger} />
                ) : (
                  <Ionicons name="trash-outline" size={16} color={colors.danger} />
                )}
              </Pressable>
            </>
          ) : null}

          {isAdded ? (
            <View style={[styles.addedChip, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="checkmark" size={14} color={colors.accentText} />
            </View>
          ) : (
            <Ionicons name="add-circle-outline" size={22} color={colors.accentText} />
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => {
        if (mode === 'custom_form') {
          setMode('list');
        } else {
          onClose();
        }
      }}
    >
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        {mode === 'list' ? (
          <View style={styles.flex}>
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

              <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                {t.exercisePicker.title}
              </Text>

              <Pressable
                onPress={openCreateCustomForm}
                style={({ pressed }) => [
                  styles.customPillButton,
                  {
                    backgroundColor: colors.accentSoft,
                    borderColor: colors.accent,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons name="add" size={16} color={colors.accentText} />
                <Text style={[styles.customPillText, { color: colors.accentText }]}>
                  {t.exercisePicker.addCustomButton}
                </Text>
              </Pressable>
            </View>

            {/* Search Input */}
            <View
              style={[
                styles.searchWrap,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t.exercisePicker.searchPlaceholder}
                placeholderTextColor={colors.textMuted}
                autoCorrect={false}
                maxLength={80}
                style={[styles.searchInput, { color: colors.textPrimary }]}
              />
              {searchQuery.length > 0 ? (
                <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {/* Main Category Filter Chips */}
            {categoryGroups.length > 0 ? (
              <View style={styles.chipSection}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  <Pressable
                    onPress={() => handleSelectMain(null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          selectedMainId === null ? colors.accent : colors.surface,
                        borderColor:
                          selectedMainId === null ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            selectedMainId === null
                              ? colors.accentOnPrimary
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      {t.exercisePicker.allCategories}
                    </Text>
                  </Pressable>

                  {categoryGroups.map((group) => {
                    const active = selectedMainId === group.mainId;
                    return (
                      <Pressable
                        key={group.mainId}
                        onPress={() => handleSelectMain(group.mainId)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.accent : colors.surface,
                            borderColor: active ? colors.accent : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: active
                                ? colors.accentOnPrimary
                                : colors.textSecondary,
                            },
                          ]}
                        >
                          {localizeMainCategory(group.mainName, language)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Sub Category Chips when a Main Category is active */}
                {activeSubCategories.length > 1 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                  >
                    <Pressable
                      onPress={() => setSelectedSubId(null)}
                      style={[
                        styles.subChip,
                        {
                          backgroundColor:
                            selectedSubId === null ? colors.accentSoft : colors.surfaceElevated,
                          borderColor:
                            selectedSubId === null ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subChipText,
                          {
                            color:
                              selectedSubId === null
                                ? colors.accentText
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        {t.exercisePicker.allCategories}
                      </Text>
                    </Pressable>

                    {activeSubCategories.map((sub) => {
                      const active = selectedSubId === sub.subId;
                      return (
                        <Pressable
                          key={sub.subId}
                          onPress={() => setSelectedSubId(sub.subId)}
                          style={[
                            styles.subChip,
                            {
                              backgroundColor: active
                                ? colors.accentSoft
                                : colors.surfaceElevated,
                              borderColor: active ? colors.accent : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.subChipText,
                              {
                                color: active ? colors.accentText : colors.textSecondary,
                              },
                            ]}
                          >
                            {localizeSubCategory(sub.subName, language)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}
              </View>
            ) : null}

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

            {/* Exercise List */}
            {isLoading ? (
              <View style={styles.centerState}>
                <ActivityIndicator size="large" color={colors.accentText} />
                <Text style={[styles.centerStateText, { color: colors.textSecondary }]}>
                  {t.exercisePicker.loadingExercises}
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredExercises}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderExerciseItem}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                initialNumToRender={18}
                maxToRenderPerBatch={18}
                windowSize={7}
                removeClippedSubviews={Platform.OS === 'android'}
                ListEmptyComponent={
                  <View style={styles.centerState}>
                    <Ionicons name="barbell-outline" size={32} color={colors.textMuted} />
                    <Text style={[styles.centerStateText, { color: colors.textSecondary }]}>
                      {t.exercisePicker.emptyResult}
                    </Text>
                  </View>
                }
              />
            )}
          </View>
        ) : (
          /* Custom Exercise Create / Edit View */
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={styles.header}>
              <Pressable
                onPress={() => {
                  setErrorMessage(null);
                  setMode('list');
                }}
                style={[
                  styles.circleButton,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
              </Pressable>

              <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                {editingExercise
                  ? t.exercisePicker.editCustomTitle
                  : t.exercisePicker.createCustomTitle}
              </Text>

              <View style={styles.headerSpacer} />
            </View>

            <ScrollView
              contentContainerStyle={styles.formScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View
                style={[
                  styles.formCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>
                    {t.exercisePicker.exerciseNameLabel}
                  </Text>
                  <TextInput
                    value={customName}
                    onChangeText={setCustomName}
                    placeholder={t.exercisePicker.exerciseNamePlaceholder}
                    placeholderTextColor={colors.textMuted}
                    maxLength={100}
                    autoFocus
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.border,
                        color: colors.textPrimary,
                      },
                    ]}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>
                    {t.exercisePicker.categoryLabel}
                  </Text>

                  {/* Main category selector */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.formChipRow}
                  >
                    {categoryGroups.map((group) => {
                      const active = customMainId === group.mainId;
                      return (
                        <Pressable
                          key={group.mainId}
                          onPress={() => handleSelectCustomMain(group.mainId)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active
                                ? colors.accent
                                : colors.inputBackground,
                              borderColor: active ? colors.accent : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              {
                                color: active
                                  ? colors.accentOnPrimary
                                  : colors.textSecondary,
                              },
                            ]}
                          >
                            {localizeMainCategory(group.mainName, language)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {/* Sub category selector */}
                  <View style={styles.subGrid}>
                    {customFormSubs.map((sub) => {
                      const active = customSubId === sub.subId;
                      return (
                        <Pressable
                          key={sub.subId}
                          onPress={() => setCustomSubId(sub.subId)}
                          style={[
                            styles.subGridItem,
                            {
                              backgroundColor: active
                                ? colors.accentSoft
                                : colors.inputBackground,
                              borderColor: active ? colors.accent : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.subGridText,
                              {
                                color: active ? colors.accentText : colors.textPrimary,
                              },
                            ]}
                          >
                            {localizeSubCategory(sub.subName, language)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {errorMessage ? (
                  <View
                    style={[
                      styles.errorBoxInline,
                      { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
                    ]}
                  >
                    <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
                    <Text style={[styles.errorText, { color: colors.danger }]}>
                      {errorMessage}
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => void handleSaveCustom()}
                  disabled={isSavingCustom}
                  style={({ pressed }) => [
                    styles.saveCustomButton,
                    {
                      backgroundColor: colors.accent,
                      opacity: isSavingCustom ? 0.7 : pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  {isSavingCustom ? (
                    <ActivityIndicator size="small" color={colors.accentOnPrimary} />
                  ) : (
                    <Text style={[styles.saveCustomText, { color: colors.accentOnPrimary }]}>
                      {t.exercisePicker.saveCustomButton}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        )}

        <AppDialog
          inline
          visible={exerciseToDelete !== null}
          title={t.exercisePicker.deleteCustomTitle}
          message={
            exerciseToDelete
              ? `${exerciseToDelete.exercisesname}\n\n${t.exercisePicker.deleteCustomMessage}`
              : ''
          }
          tone="danger"
          icon="trash-outline"
          onDismiss={() => setExerciseToDelete(null)}
          actions={[
            {
              label: t.exercisePicker.deleteConfirm,
              variant: 'destructive',
              onPress: () => {
                if (exerciseToDelete) {
                  void confirmDeleteCustom(exerciseToDelete);
                }
              },
            },
            {
              label: t.exercisePicker.cancelButton,
              variant: 'secondary',
              onPress: () => setExerciseToDelete(null),
            },
          ]}
        />
      </SafeAreaView>
    </Modal>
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
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  customPillButton: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    overflow: 'hidden',
  },
  customPillText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  searchWrap: {
    marginHorizontal: SPACING.lg,
    height: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  chipSection: {
    marginTop: 12,
    gap: 8,
  },
  chipRow: {
    paddingHorizontal: SPACING.lg,
    gap: 8,
  },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  subChip: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  subChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  errorBox: {
    marginHorizontal: SPACING.lg,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  errorBoxInline: {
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
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: 14,
    paddingBottom: SPACING.xl,
    gap: 10,
  },
  exerciseRow: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  exerciseInfo: {
    flex: 1,
    gap: 3,
  },
  exerciseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  exerciseSub: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  smallBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  smallBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  addedChip: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingTop: 60,
    gap: 12,
  },
  centerStateText: {
    fontSize: 14,
    textAlign: 'center',
  },
  formScroll: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  formCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 18,
    gap: 18,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    height: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '500',
  },
  formChipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  subGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  subGridItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  subGridText: {
    fontSize: 13,
    fontWeight: '600',
  },
  saveCustomButton: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  saveCustomText: {
    fontSize: 15.5,
    fontWeight: '800',
  },
});
