import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppDialog } from '../../src/components/AppDialog';
import { BrandMark } from '../../src/components/BrandMark';
import { WorkoutCalendarModal } from '../../src/components/WorkoutCalendarModal';
import { RADIUS, SPACING } from '../../src/constants/theme';
import { localizeExerciseName } from '../../src/constants/exerciseTranslations';
import { useApp } from '../../src/context/AppContext';
import {
  deleteTemplate,
  getUserTemplates,
  startWorkoutFromTemplate,
  type WorkoutTemplate,
} from '../../src/services/api';
import { mapApiErrorToMessage } from '../../src/utils/validation';

export default function WorkoutTabScreen() {
  const router = useRouter();
  const {
    colors,
    t,
    language,
    userId,
    activeWorkoutState,
    startActiveWorkout,
  } = useApp();

  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [startingTemplateId, setStartingTemplateId] = useState<number | null>(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<WorkoutTemplate | null>(null);
  const [activeRunningDialogVisible, setActiveRunningDialogVisible] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarTopOffset, setCalendarTopOffset] = useState(146);
  const [exitToastVisible, setExitToastVisible] = useState(false);
  const lastBackPressRef = useRef<number>(0);
  const exitToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoadedRef = useRef(false);

  const loadTemplates = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      if (userId === null) {
        return;
      }
      if (mode === 'initial') {
        setIsLoading(true);
      } else if (mode === 'refresh') {
        setIsRefreshing(true);
      }
      setErrorMessage(null);

      try {
        const list = await getUserTemplates(userId);
        setTemplates(list);
        hasLoadedRef.current = true;
      } catch (error) {
        setErrorMessage(mapApiErrorToMessage(error, t));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [userId, t]
  );

  useFocusEffect(
    useCallback(() => {
      void loadTemplates(hasLoadedRef.current ? 'silent' : 'initial');
      return () => {
        setCalendarVisible(false);
      };
    }, [loadTemplates])
  );

  // Android hardware back on Workout tab: double-press within 2s exits the app
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (calendarVisible) {
          setCalendarVisible(false);
          return true;
        }
        if (templateToDelete !== null) {
          setTemplateToDelete(null);
          return true;
        }
        if (activeRunningDialogVisible) {
          setActiveRunningDialogVisible(false);
          return true;
        }

        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          lastBackPressRef.current = 0;
          if (exitToastTimerRef.current) {
            clearTimeout(exitToastTimerRef.current);
            exitToastTimerRef.current = null;
          }
          setExitToastVisible(false);
          BackHandler.exitApp();
          return true;
        }

        lastBackPressRef.current = now;
        setExitToastVisible(true);
        if (exitToastTimerRef.current) {
          clearTimeout(exitToastTimerRef.current);
        }
        exitToastTimerRef.current = setTimeout(() => {
          setExitToastVisible(false);
          exitToastTimerRef.current = null;
        }, 2000);
        return true;
      });

      return () => {
        sub.remove();
        lastBackPressRef.current = 0;
        if (exitToastTimerRef.current) {
          clearTimeout(exitToastTimerRef.current);
          exitToastTimerRef.current = null;
        }
        setExitToastVisible(false);
      };
    }, [calendarVisible, templateToDelete, activeRunningDialogVisible])
  );

  const handleCreateTemplate = () => {
    router.push('/template-editor');
  };

  const handleEditTemplate = (templateId: number) => {
    router.push({
      pathname: '/template-editor',
      params: { templateId: String(templateId) },
    });
  };

  const confirmDeleteTemplate = async (template: WorkoutTemplate) => {
    setTemplateToDelete(null);
    setDeletingTemplateId(template.id);
    setErrorMessage(null);
    try {
      await deleteTemplate(template.id);
      setTemplates((prev) => prev.filter((item) => item.id !== template.id));
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setDeletingTemplateId(null);
    }
  };

  const handleDeleteTemplate = (template: WorkoutTemplate) => {
    setTemplateToDelete(template);
  };

  const handleStartFromTemplate = async (template: WorkoutTemplate) => {
    if (startingTemplateId !== null || deletingTemplateId !== null) {
      return;
    }

    if (activeWorkoutState !== null) {
      setActiveRunningDialogVisible(true);
      return;
    }

    setStartingTemplateId(template.id);
    setErrorMessage(null);

    try {
      const session = await startWorkoutFromTemplate(template.id);
      await startActiveWorkout(session);
      router.replace('/active-workout');
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setStartingTemplateId(null);
    }
  };

  const renderTemplateCard = ({ item }: { item: WorkoutTemplate }) => {
    const count = item.exercises.length;
    const countLabel =
      count === 1
        ? `${count} ${t.workout.exerciseCountSingle}`
        : `${count} ${t.workout.exerciseCountPlural}`;

    const previewNames =
      count > 0
        ? item.exercises
            .map((ex) => localizeExerciseName(ex.exercisesname, language, ex.is_custom))
            .join(' · ')
        : t.workout.noExercisesInTemplate;

    const isStarting = startingTemplateId === item.id;
    const isDeleting = deletingTemplateId === item.id;
    const isBusy = startingTemplateId !== null || deletingTemplateId !== null;

    return (
      <Pressable
        onPress={() => void handleStartFromTemplate(item)}
        disabled={isBusy}
        style={({ pressed }) => [
          styles.templateCard,
          {
            backgroundColor: colors.surface,
            borderColor: isStarting ? colors.accent : colors.border,
            opacity: pressed ? 0.86 : 1,
          },
        ]}
      >
        {/* Top Row: Template Name + Top-Right Edit (Pencil) & Delete (Trash) icons */}
        <View style={styles.templateHeaderRow}>
          <Text
            style={[styles.templateName, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {item.templatename}
          </Text>

          <View style={styles.cardIconActions}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handleEditTemplate(item.id);
              }}
              disabled={isBusy}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t.workout.editAccessibility}
              style={({ pressed }) => [
                styles.cardIconButton,
                {
                  backgroundColor: colors.surfaceElevated,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons name="create-outline" size={16} color={colors.textPrimary} />
            </Pressable>

            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handleDeleteTemplate(item);
              }}
              disabled={isBusy}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t.workout.deleteAccessibility}
              style={({ pressed }) => [
                styles.cardIconButton,
                {
                  backgroundColor: colors.dangerSoft,
                  opacity: pressed ? 0.7 : 1,
                },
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

        {/* Preview of exercises */}
        <Text
          style={[styles.templatePreview, { color: colors.textSecondary }]}
          numberOfLines={2}
        >
          {previewNames}
        </Text>

        {/* Bottom Meta Row: Exercise Count + Start Indicator */}
        <View style={styles.templateFooterRow}>
          <View style={[styles.countPill, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.countPillText, { color: colors.accentText }]}>
              {countLabel}
            </Text>
          </View>

          <View style={styles.startCue}>
            {isStarting ? (
              <ActivityIndicator size="small" color={colors.accentText} />
            ) : (
              <>
                <Text style={[styles.startCueText, { color: colors.accentText }]}>
                  {t.workout.tapToStartHint}
                </Text>
                <Ionicons name="play" size={13} color={colors.accentText} />
              </>
            )}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {t.workout.title}
        </Text>
        <BrandMark width={56} height={25} />
      </View>

      {/* Action Row: Circular + below "Antrenman" on left, small Calendar toggle below logo on right */}
      <View
        style={styles.actionRow}
        onLayout={(e) => {
          const { y, height } = e.nativeEvent.layout;
          setCalendarTopOffset(y + height - 10);
        }}
      >
        <Pressable
          onPress={handleCreateTemplate}
          accessibilityRole="button"
          accessibilityLabel={t.workout.createAccessibility}
          style={({ pressed }) => [
            styles.createCircleButton,
            {
              backgroundColor: colors.accent,
              shadowColor: colors.accentGlow,
              transform: [{ scale: pressed ? 0.95 : 1 }],
              opacity: pressed ? 0.9 : 1,
            },
          ]}
        >
          <Ionicons name="add" size={28} color={colors.accentOnPrimary} />
        </Pressable>

        <Pressable
          onPress={() => setCalendarVisible((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={t.workout.calendarAccessibility}
          style={({ pressed }) => [
            styles.calendarIconButton,
            {
              backgroundColor: calendarVisible ? colors.accentSoft : colors.surface,
              borderColor: calendarVisible ? colors.accent : colors.border,
              transform: [{ scale: pressed ? 0.95 : 1 }],
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Ionicons
            name={calendarVisible ? 'calendar' : 'calendar-outline'}
            size={20}
            color={colors.accentText}
          />
        </Pressable>
      </View>

      {/* Ongoing Workout Resume Banner when user backed out without finishing */}
      {activeWorkoutState ? (
        <Pressable
          onPress={() => router.replace('/active-workout')}
          style={({ pressed }) => [
            styles.activeBanner,
            {
              backgroundColor: colors.accentSoft,
              borderColor: colors.accent,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.liveDot, { backgroundColor: colors.accent }]} />
          <View style={styles.activeBannerInfo}>
            <Text style={[styles.activeBannerTitle, { color: colors.accentText }]}>
              {t.workout.activeBannerTitle}
            </Text>
            <Text
              style={[styles.activeBannerName, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {activeWorkoutState.session.workout.workoutname}
            </Text>
          </View>
          <View style={[styles.resumePill, { backgroundColor: colors.accent }]}>
            <Text style={[styles.resumePillText, { color: colors.accentOnPrimary }]}>
              {t.workout.activeBannerResume}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={colors.accentOnPrimary}
            />
          </View>
        </Pressable>
      ) : null}

      {/* Inline error banner when starting/deleting fails while list is visible */}
      {errorMessage && templates.length > 0 ? (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
          ]}
        >
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text style={[styles.errorBannerText, { color: colors.danger }]}>
            {errorMessage}
          </Text>
        </View>
      ) : null}

      {/* Templates Content */}
      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.accentText} />
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            {t.workout.loadingTemplates}
          </Text>
        </View>
      ) : errorMessage && templates.length === 0 ? (
        <View style={styles.centerState}>
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="cloud-offline-outline" size={30} color={colors.danger} />
            <Text style={[styles.stateText, { color: colors.textSecondary }]}>
              {errorMessage}
            </Text>
            <Pressable
              onPress={() => void loadTemplates('initial')}
              style={[styles.retryButton, { backgroundColor: colors.accent }]}
            >
              <Text style={[styles.retryText, { color: colors.accentOnPrimary }]}>
                {t.workout.retryButton}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={templates}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderTemplateCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void loadTemplates('refresh')}
              tintColor={colors.accentText}
              colors={[colors.accent]}
            />
          }
          ListHeaderComponent={
            templates.length > 0 ? (
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                {t.workout.templatesSectionTitle}
              </Text>
            ) : undefined
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="barbell-outline" size={26} color={colors.accentText} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {t.workout.emptyTitle}
              </Text>
              <Text style={[styles.emptyDescription, { color: colors.textSecondary }]}>
                {t.workout.emptyDescription}
              </Text>
            </View>
          }
        />
      )}
      <AppDialog
        visible={templateToDelete !== null}
        title={t.templateEditor.deleteTitle}
        message={
          templateToDelete
            ? `${templateToDelete.templatename}\n\n${t.templateEditor.deleteMessage}`
            : ''
        }
        tone="danger"
        icon="trash-outline"
        onDismiss={() => setTemplateToDelete(null)}
        actions={[
          {
            label: t.templateEditor.deleteConfirm,
            variant: 'destructive',
            onPress: () => {
              if (templateToDelete) {
                void confirmDeleteTemplate(templateToDelete);
              }
            },
          },
          {
            label: t.templateEditor.cancel,
            variant: 'secondary',
            onPress: () => setTemplateToDelete(null),
          },
        ]}
      />

      <AppDialog
        visible={activeRunningDialogVisible}
        title={t.workout.activeBannerTitle}
        message={t.workout.activeAlreadyRunningMessage}
        tone="accent"
        icon="barbell-outline"
        onDismiss={() => setActiveRunningDialogVisible(false)}
        actions={[
          {
            label: t.workout.activeBannerResume,
            variant: 'primary',
            onPress: () => {
              setActiveRunningDialogVisible(false);
              router.replace('/active-workout');
            },
          },
          {
            label: t.templateEditor.cancel,
            variant: 'secondary',
            onPress: () => setActiveRunningDialogVisible(false),
          },
        ]}
      />
      {calendarVisible ? (
        <Pressable
          onPress={() => setCalendarVisible(false)}
          style={styles.calendarDismissBackdrop}
        />
      ) : null}

      <WorkoutCalendarModal
        visible={calendarVisible}
        topOffset={calendarTopOffset}
      />

      {exitToastVisible ? (
        <View pointerEvents="none" style={styles.exitToastWrap}>
          <View
            style={[
              styles.exitToastPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.accent,
              },
            ]}
          >
            <Ionicons name="exit-outline" size={16} color={colors.accentText} />
            <Text style={[styles.exitToastText, { color: colors.textPrimary }]}>
              {t.activeWorkout.pressBackAgainToExit}
            </Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.sm,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 18,
    zIndex: 30,
  },
  calendarDismissBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
  },
  calendarIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  createCircleButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  activeBanner: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  activeBannerInfo: {
    flex: 1,
    gap: 2,
  },
  activeBannerTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  activeBannerName: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  resumePill: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    overflow: 'hidden',
  },
  resumePillText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  listContent: {
    paddingBottom: SPACING.xl,
    gap: 12,
  },
  templateCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  templateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  templateName: {
    flex: 1,
    fontSize: 17.5,
    fontWeight: '800',
  },
  cardIconActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardIconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  templatePreview: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  templateFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  startCue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  startCueText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 60,
    gap: 12,
  },
  stateCard: {
    width: '100%',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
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
  emptyCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  exitToastWrap: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    bottom: 20,
    alignItems: 'center',
    zIndex: 50,
  },
  exitToastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 22,
    borderWidth: 1,
    elevation: 8,
  },
  exitToastText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
