import React, { useState } from 'react';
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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '../src/components/BrandMark';
import { RADIUS, SPACING } from '../src/constants/theme';
import { useApp } from '../src/context/AppContext';
import { createUser } from '../src/services/api';
import {
  displayDateToIso,
  formatDateInput,
  mapApiErrorToMessage,
  parseBodyWeight,
  sanitizeTextInput,
} from '../src/utils/validation';

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors, t, saveUserSession, serverAwake } = useApp();

  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [birthday, setBirthday] = useState('');
  const [bodyWeight, setBodyWeight] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isSubmitting) {
      return;
    }
    setErrorMessage(null);

    const trimmedFirst = sanitizeTextInput(firstName, 50);
    const trimmedSurname = sanitizeTextInput(surname, 50);
    const isoBirthday = displayDateToIso(birthday);
    const parsedWeight = parseBodyWeight(bodyWeight);

    if (!trimmedFirst) {
      setErrorMessage(t.validation.firstNameRequired);
      return;
    }
    if (!trimmedSurname) {
      setErrorMessage(t.validation.surnameRequired);
      return;
    }
    if (!isoBirthday) {
      setErrorMessage(t.validation.birthdayInvalid);
      return;
    }
    if (parsedWeight === null) {
      setErrorMessage(t.validation.bodyWeightInvalid);
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createUser({
        first_name: trimmedFirst,
        surname: trimmedSurname,
        birthday: isoBirthday,
        body_weight: parsedWeight,
      });
      await saveUserSession(created);
      if (router.canDismiss()) {
        router.dismissAll();
      }
      router.replace('/(tabs)/workout');
    } catch (error) {
      setErrorMessage(mapApiErrorToMessage(error, t));
    } finally {
      setIsSubmitting(false);
    }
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
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header Row */}
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.backButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
            </Pressable>
            <BrandMark width={68} height={30} />
            <View style={styles.headerSpacer} />
          </View>

          {/* Title Block */}
          <View style={styles.titleBlock}>
            <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.badgeText, { color: colors.accentText }]}>
                {t.onboarding.badge}
              </Text>
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {t.onboarding.title}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {t.onboarding.subtitle}
            </Text>
          </View>

          {/* Form Card */}
          <View
            style={[
              styles.formCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                {t.onboarding.firstNameLabel}
              </Text>
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                placeholder={t.onboarding.firstNamePlaceholder}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={50}
                returnKeyType="next"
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
                {t.onboarding.surnameLabel}
              </Text>
              <TextInput
                value={surname}
                onChangeText={setSurname}
                placeholder={t.onboarding.surnamePlaceholder}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={50}
                returnKeyType="next"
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
                {t.onboarding.birthdayLabel}
              </Text>
              <TextInput
                value={birthday}
                onChangeText={(text) => setBirthday(formatDateInput(text))}
                placeholder={t.onboarding.birthdayPlaceholder}
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                maxLength={10}
                returnKeyType="next"
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />
              <Text style={[styles.fieldHint, { color: colors.textMuted }]}>
                {t.onboarding.birthdayHint}
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                {t.onboarding.bodyWeightLabel}
              </Text>
              <TextInput
                value={bodyWeight}
                onChangeText={setBodyWeight}
                placeholder={t.onboarding.bodyWeightPlaceholder}
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                maxLength={6}
                returnKeyType="done"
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

            <Pressable
              onPress={() => void handleSubmit()}
              disabled={isSubmitting}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.submitButton,
                {
                  backgroundColor: colors.accent,
                  opacity: isSubmitting ? 0.7 : pressed ? 0.9 : 1,
                },
              ]}
            >
              {isSubmitting ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={colors.accentOnPrimary} size="small" />
                  <Text style={[styles.submitText, { color: colors.accentOnPrimary }]}>
                    {t.onboarding.submittingButton}
                  </Text>
                </View>
              ) : (
                <View style={styles.loadingRow}>
                  <Text style={[styles.submitText, { color: colors.accentOnPrimary }]}>
                    {t.onboarding.submitButton}
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={18}
                    color={colors.accentOnPrimary}
                  />
                </View>
              )}
            </Pressable>

            {isSubmitting && !serverAwake ? (
              <Text style={[styles.coldStartHint, { color: colors.textMuted }]}>
                {t.onboarding.coldStartHint}
              </Text>
            ) : null}
          </View>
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
    gap: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  titleBlock: {
    gap: 8,
    marginTop: 4,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  formCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    height: 50,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15.5,
    fontWeight: '500',
  },
  fieldHint: {
    fontSize: 12,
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
  submitButton: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitText: {
    fontSize: 16,
    fontWeight: '800',
  },
  coldStartHint: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
});
