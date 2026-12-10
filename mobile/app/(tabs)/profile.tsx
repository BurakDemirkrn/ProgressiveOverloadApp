import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RADIUS, SPACING } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { updateUser, type UserProfile, type UserUpdatePayload } from '../../src/services/api';
import {
  calculateAge,
  displayDateToIso,
  formatDateInput,
  isoDateToDisplay,
  mapApiErrorToMessage,
  parseBodyWeight,
  sanitizeTextInput,
} from '../../src/utils/validation';

export default function ProfileTabScreen() {
  const {
    colors,
    t,
    themeMode,
    setThemeMode,
    language,
    setLanguage,
    userId,
    userProfile,
    setUserProfile,
    refreshUserProfile,
  } = useApp();

  const [isLoading, setIsLoading] = useState(!userProfile);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [quickWeight, setQuickWeight] = useState('');
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [birthday, setBirthday] = useState('');
  const [bodyWeight, setBodyWeight] = useState('');

  const [isUpdatingWeight, setIsUpdatingWeight] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const syncFormWithProfile = useCallback((profile: UserProfile) => {
    const weightStr = String(profile.bodyweight);
    setQuickWeight(weightStr);
    setFirstName(profile.firstname);
    setSurname(profile.surname);
    setBirthday(isoDateToDisplay(profile.birthday));
    setBodyWeight(weightStr);
  }, []);

  const fetchProfile = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (userId === null) {
        return;
      }
      if (mode === 'initial') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setLoadError(null);

      try {
        const fetched = await refreshUserProfile();
        if (fetched) {
          syncFormWithProfile(fetched);
        }
      } catch (error) {
        setLoadError(mapApiErrorToMessage(error, t));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [userId, refreshUserProfile, syncFormWithProfile, t]
  );

  useEffect(() => {
    if (userProfile) {
      syncFormWithProfile(userProfile);
      setIsLoading(false);
    } else if (userId !== null) {
      void fetchProfile('initial');
    }
  }, [userId, userProfile, syncFormWithProfile, fetchProfile]);

  // Auto-hide feedback notification after 3 seconds
  useEffect(() => {
    if (!feedback) {
      return;
    }
    const timer = setTimeout(() => {
      setFeedback(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [feedback]);

  // Clear feedback immediately when leaving the Profile tab so it never reappears on tab switch
  useFocusEffect(
    useCallback(() => {
      return () => {
        setFeedback(null);
      };
    }, [])
  );

  const nudgeQuickWeight = (delta: number) => {
    const current = parseBodyWeight(quickWeight) ?? userProfile?.bodyweight ?? 70;
    const next = Math.max(0.5, Math.round((current + delta) * 10) / 10);
    setQuickWeight(String(next));
  };

  const handleQuickWeightUpdate = async () => {
    if (userId === null) {
      return;
    }
    setFeedback(null);
    const parsed = parseBodyWeight(quickWeight);
    if (parsed === null) {
      setFeedback({ type: 'error', message: t.validation.bodyWeightInvalid });
      return;
    }

    setIsUpdatingWeight(true);
    try {
      const updated = await updateUser(userId, { body_weight: parsed });
      setUserProfile(updated);
      syncFormWithProfile(updated);
      setFeedback({ type: 'success', message: t.profile.weightUpdatedSuccess });
    } catch (error) {
      setFeedback({ type: 'error', message: mapApiErrorToMessage(error, t) });
    } finally {
      setIsUpdatingWeight(false);
    }
  };

  const handleSaveProfile = async () => {
    if (userId === null || !userProfile) {
      return;
    }
    setFeedback(null);

    const trimmedFirst = sanitizeTextInput(firstName, 50);
    const trimmedSurname = sanitizeTextInput(surname, 50);
    const isoBirthday = displayDateToIso(birthday);
    const parsedWeight = parseBodyWeight(bodyWeight);

    if (!trimmedFirst) {
      setFeedback({ type: 'error', message: t.validation.firstNameRequired });
      return;
    }
    if (!trimmedSurname) {
      setFeedback({ type: 'error', message: t.validation.surnameRequired });
      return;
    }
    if (!isoBirthday) {
      setFeedback({ type: 'error', message: t.validation.birthdayInvalid });
      return;
    }
    if (parsedWeight === null) {
      setFeedback({ type: 'error', message: t.validation.bodyWeightInvalid });
      return;
    }

    const payload: UserUpdatePayload = {};
    if (trimmedFirst !== userProfile.firstname) {
      payload.first_name = trimmedFirst;
    }
    if (trimmedSurname !== userProfile.surname) {
      payload.surname = trimmedSurname;
    }
    if (isoBirthday !== userProfile.birthday) {
      payload.birthday = isoBirthday;
    }
    if (parsedWeight !== userProfile.bodyweight) {
      payload.body_weight = parsedWeight;
    }

    if (Object.keys(payload).length === 0) {
      setFeedback({ type: 'success', message: t.profile.noChangesMessage });
      return;
    }

    setIsSavingProfile(true);
    try {
      const updated = await updateUser(userId, payload);
      setUserProfile(updated);
      syncFormWithProfile(updated);
      setFeedback({ type: 'success', message: t.profile.profileUpdatedSuccess });
    } catch (error) {
      setFeedback({ type: 'error', message: mapApiErrorToMessage(error, t) });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const initials = userProfile
    ? `${userProfile.firstname.charAt(0)}${userProfile.surname.charAt(0)}`.toUpperCase()
    : 'PO';
  const age = userProfile ? calculateAge(userProfile.birthday) : null;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void fetchProfile('refresh')}
              tintColor={colors.accentText}
              colors={[colors.accent]}
            />
          }
        >
          {/* Header */}
          <View style={styles.headerBlock}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {t.profile.title}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {t.profile.subtitle}
            </Text>
          </View>

          {isLoading ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <ActivityIndicator size="large" color={colors.accentText} />
              <Text style={[styles.stateText, { color: colors.textSecondary }]}>
                {t.profile.loadingProfile}
              </Text>
            </View>
          ) : loadError && !userProfile ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="cloud-offline-outline" size={32} color={colors.danger} />
              <Text style={[styles.stateText, { color: colors.textSecondary }]}>
                {loadError}
              </Text>
              <Pressable
                onPress={() => void fetchProfile('initial')}
                style={[styles.retryButton, { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.retryButtonText, { color: colors.accentOnPrimary }]}>
                  {t.profile.retryButton}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Feedback Banner */}
              {feedback ? (
                <View
                  style={[
                    styles.feedbackBanner,
                    {
                      backgroundColor:
                        feedback.type === 'success' ? colors.successSoft : colors.dangerSoft,
                      borderColor:
                        feedback.type === 'success' ? colors.success : colors.danger,
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      feedback.type === 'success'
                        ? 'checkmark-circle-outline'
                        : 'alert-circle-outline'
                    }
                    size={18}
                    color={feedback.type === 'success' ? colors.success : colors.danger}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      {
                        color: feedback.type === 'success' ? colors.success : colors.danger,
                      },
                    ]}
                  >
                    {feedback.message}
                  </Text>
                </View>
              ) : null}

              {/* Profile Summary Banner */}
              {userProfile ? (
                <View
                  style={[
                    styles.summaryCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
                    <Text style={[styles.avatarText, { color: colors.accentOnPrimary }]}>
                      {initials}
                    </Text>
                  </View>
                  <View style={styles.summaryInfo}>
                    <Text
                      style={[styles.summaryName, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {userProfile.firstname} {userProfile.surname}
                    </Text>
                    <View style={styles.summaryMetaRow}>
                      {age !== null ? (
                        <Text style={[styles.summaryMeta, { color: colors.textSecondary }]}>
                          {age} {t.profile.ageSuffix}
                        </Text>
                      ) : null}
                      {age !== null ? (
                        <Text style={[styles.summaryMeta, { color: colors.textMuted }]}>•</Text>
                      ) : null}
                      <Text style={[styles.summaryMetaAccent, { color: colors.accentText }]}>
                        {userProfile.bodyweight} {t.profile.weightUnit}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}

              {/* Quick Body Weight Update Card */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <Ionicons name="scale-outline" size={18} color={colors.accentText} />
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                    {t.profile.currentWeightTitle}
                  </Text>
                </View>

                <View style={styles.weightStepperRow}>
                  <Pressable
                    onPress={() => nudgeQuickWeight(-0.5)}
                    style={({ pressed }) => [
                      styles.stepButton,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.stepButtonText, { color: colors.textPrimary }]}>
                      -0.5
                    </Text>
                  </Pressable>

                  <View
                    style={[
                      styles.weightInputWrap,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <TextInput
                      value={quickWeight}
                      onChangeText={setQuickWeight}
                      placeholder={t.profile.quickWeightPlaceholder}
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                      maxLength={6}
                      style={[styles.weightInput, { color: colors.textPrimary }]}
                    />
                    <Text style={[styles.weightUnitText, { color: colors.textSecondary }]}>
                      {t.profile.weightUnit}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => nudgeQuickWeight(0.5)}
                    style={({ pressed }) => [
                      styles.stepButton,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.stepButtonText, { color: colors.textPrimary }]}>
                      +0.5
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => void handleQuickWeightUpdate()}
                  disabled={isUpdatingWeight}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    {
                      backgroundColor: colors.accent,
                      opacity: isUpdatingWeight ? 0.7 : pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  {isUpdatingWeight ? (
                    <ActivityIndicator size="small" color={colors.accentOnPrimary} />
                  ) : (
                    <Text style={[styles.primaryButtonText, { color: colors.accentOnPrimary }]}>
                      {t.profile.quickWeightButton}
                    </Text>
                  )}
                </Pressable>
              </View>

              {/* Personal Info Edit Card */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <Ionicons name="person-outline" size={18} color={colors.accentText} />
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                    {t.profile.personalInfoTitle}
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>
                    {t.profile.firstNameLabel}
                  </Text>
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    autoCapitalize="words"
                    autoCorrect={false}
                    maxLength={50}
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
                    {t.profile.surnameLabel}
                  </Text>
                  <TextInput
                    value={surname}
                    onChangeText={setSurname}
                    autoCapitalize="words"
                    autoCorrect={false}
                    maxLength={50}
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
                    {t.profile.birthdayLabel}
                  </Text>
                  <TextInput
                    value={birthday}
                    onChangeText={(text) => setBirthday(formatDateInput(text))}
                    keyboardType="number-pad"
                    maxLength={10}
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
                    {t.profile.bodyWeightLabel}
                  </Text>
                  <TextInput
                    value={bodyWeight}
                    onChangeText={setBodyWeight}
                    keyboardType="decimal-pad"
                    maxLength={6}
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

                <Pressable
                  onPress={() => void handleSaveProfile()}
                  disabled={isSavingProfile}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      opacity: isSavingProfile ? 0.7 : pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  {isSavingProfile ? (
                    <ActivityIndicator size="small" color={colors.accentText} />
                  ) : (
                    <Text style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>
                      {t.profile.saveProfileButton}
                    </Text>
                  )}
                </Pressable>
              </View>

              {/* App Preferences Card (Theme & Language) */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <Ionicons name="options-outline" size={18} color={colors.accentText} />
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                    {t.profile.preferencesTitle}
                  </Text>
                </View>

                {/* Theme Switcher */}
                <View style={styles.prefRow}>
                  <Text style={[styles.prefLabel, { color: colors.textSecondary }]}>
                    {t.profile.themeLabel}
                  </Text>
                  <View
                    style={[
                      styles.segmentedControl,
                      { backgroundColor: colors.inputBackground, borderColor: colors.border },
                    ]}
                  >
                    <Pressable
                      onPress={() => void setThemeMode('dark')}
                      style={[
                        styles.segmentButton,
                        themeMode === 'dark' && { backgroundColor: colors.accent },
                      ]}
                    >
                      <Ionicons
                        name="moon"
                        size={14}
                        color={
                          themeMode === 'dark'
                            ? colors.accentOnPrimary
                            : colors.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color:
                              themeMode === 'dark'
                                ? colors.accentOnPrimary
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        {t.profile.themeDark}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void setThemeMode('light')}
                      style={[
                        styles.segmentButton,
                        themeMode === 'light' && { backgroundColor: colors.accent },
                      ]}
                    >
                      <Ionicons
                        name="sunny"
                        size={14}
                        color={
                          themeMode === 'light'
                            ? colors.accentOnPrimary
                            : colors.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color:
                              themeMode === 'light'
                                ? colors.accentOnPrimary
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        {t.profile.themeLight}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {/* Language Switcher */}
                <View style={styles.prefRow}>
                  <Text style={[styles.prefLabel, { color: colors.textSecondary }]}>
                    {t.profile.languageLabel}
                  </Text>
                  <View
                    style={[
                      styles.segmentedControl,
                      { backgroundColor: colors.inputBackground, borderColor: colors.border },
                    ]}
                  >
                    <Pressable
                      onPress={() => void setLanguage('tr')}
                      style={[
                        styles.segmentButton,
                        language === 'tr' && { backgroundColor: colors.accent },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color:
                              language === 'tr'
                                ? colors.accentOnPrimary
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        {t.profile.languageTr}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void setLanguage('en')}
                      style={[
                        styles.segmentButton,
                        language === 'en' && { backgroundColor: colors.accent },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color:
                              language === 'en'
                                ? colors.accentOnPrimary
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        {t.profile.languageEn}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xl,
    gap: 16,
  },
  headerBlock: {
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
  },
  stateCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 14,
  },
  stateText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  summaryCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
  },
  summaryInfo: {
    flex: 1,
    gap: 4,
  },
  summaryName: {
    fontSize: 18,
    fontWeight: '800',
  },
  summaryMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryMeta: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  summaryMetaAccent: {
    fontSize: 14,
    fontWeight: '800',
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  weightStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepButton: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  weightInputWrap: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weightInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
  },
  weightUnitText: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryButton: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryButton: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 6,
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
  prefRow: {
    gap: 8,
  },
  prefLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 18,
    borderWidth: 1,
    gap: 4,
    overflow: 'hidden',
  },
  segmentButton: {
    flex: 1,
    height: 38,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
