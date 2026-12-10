import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { RADIUS, SPACING } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import {
  deleteWorkout,
  getUserWorkouts,
  type WorkoutRecord,
} from '../../src/services/api';
import { isoDateToDisplay, mapApiErrorToMessage } from '../../src/utils/validation';

export default function HistoryTabScreen() {
  const router = useRouter();
  const { colors, t, userId, activeWorkoutState } = useApp();

  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [workoutToDelete, setWorkoutToDelete] = useState<WorkoutRecord | null>(null);
  const hasLoadedRef = useRef(false);

  const loadWorkouts = useCallback(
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
        const list = await getUserWorkouts(userId);
        const activeId = activeWorkoutState?.session.workout.id ?? null;
        setWorkouts(activeId !== null ? list.filter((w) => w.id !== activeId) : list);
        hasLoadedRef.current = true;
      } catch (error) {
        setErrorMessage(mapApiErrorToMessage(error, t));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [userId, t, activeWorkoutState]
  );

  useFocusEffect(
    useCallback(() => {
      void loadWorkouts(hasLoadedRef.current ? 'silent' : 'initial');
    }, [loadWorkouts])
  );

  const handleOpenWorkout = (item: WorkoutRecord) => {
    router.push({
      pathname: '/workout-detail',
      params: {
        workoutId: String(item.id),
        workoutName: item.workoutname,
        workoutDate: item.workoutdate,
      },
    });
  };

  const confirmDeleteWorkout = async (item: WorkoutRecord) => {
    setWorkoutToDelete(null);
    setDeletingId(item.id);
    setErrorMessage(null);
    try {
      await deleteWorkout(item.id);
      setWorkouts((prev) => prev.filter((w) => w.id !== item.id));
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteWorkout = (item: WorkoutRecord) => {
    setWorkoutToDelete(item);
  };

  const renderWorkoutCard = ({ item }: { item: WorkoutRecord }) => {
    const isDeleting = deletingId === item.id;

    return (
      <Pressable
        onPress={() => handleOpenWorkout(item)}
        disabled={deletingId !== null}
        style={({ pressed }) => [
          styles.workoutCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="barbell-outline" size={20} color={colors.accentText} />
        </View>

        <View style={styles.workoutInfo}>
          <Text
            style={[styles.workoutName, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {item.workoutname}
          </Text>
          <View style={styles.dateRow}>
            <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
            <Text style={[styles.workoutDate, { color: colors.textSecondary }]}>
              {isoDateToDisplay(item.workoutdate)}
            </Text>
          </View>
        </View>

        <View style={styles.cardActions}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              handleDeleteWorkout(item);
            }}
            disabled={deletingId !== null}
            hitSlop={8}
            style={[styles.deleteBtn, { backgroundColor: colors.dangerSoft }]}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <Ionicons name="trash-outline" size={15} color={colors.danger} />
            )}
          </Pressable>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {t.history.title}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {t.history.subtitle}
          </Text>
        </View>
        <BrandMark width={56} height={25} />
      </View>

      {errorMessage && workouts.length > 0 ? (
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

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.accentText} />
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            {t.history.loadingWorkouts}
          </Text>
        </View>
      ) : errorMessage && workouts.length === 0 ? (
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
              onPress={() => void loadWorkouts('initial')}
              style={[styles.retryButton, { backgroundColor: colors.accent }]}
            >
              <Text style={[styles.retryText, { color: colors.accentOnPrimary }]}>
                {t.history.retryButton}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={workouts}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderWorkoutCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={5}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void loadWorkouts('refresh')}
              tintColor={colors.accentText}
              colors={[colors.accent]}
            />
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="time-outline" size={28} color={colors.accentText} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {t.history.emptyTitle}
              </Text>
              <Text style={[styles.emptyDescription, { color: colors.textSecondary }]}>
                {t.history.emptyDescription}
              </Text>
            </View>
          }
        />
      )}
      <AppDialog
        visible={workoutToDelete !== null}
        title={t.history.deleteWorkoutTitle}
        message={
          workoutToDelete
            ? `${workoutToDelete.workoutname} (${isoDateToDisplay(workoutToDelete.workoutdate)})\n\n${t.history.deleteWorkoutMessage}`
            : ''
        }
        tone="danger"
        icon="trash-outline"
        onDismiss={() => setWorkoutToDelete(null)}
        actions={[
          {
            label: t.history.deleteConfirm,
            variant: 'destructive',
            onPress: () => {
              if (workoutToDelete) {
                void confirmDeleteWorkout(workoutToDelete);
              }
            },
          },
          {
            label: t.history.cancel,
            variant: 'secondary',
            onPress: () => setWorkoutToDelete(null),
          },
        ]}
      />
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    gap: 12,
  },
  headerLeft: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13.5,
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
  listContent: {
    paddingBottom: SPACING.xl,
    gap: 12,
  },
  workoutCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workoutInfo: {
    flex: 1,
    gap: 4,
  },
  workoutName: {
    fontSize: 16.5,
    fontWeight: '800',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  workoutDate: {
    fontSize: 13,
    fontWeight: '600',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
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
});
