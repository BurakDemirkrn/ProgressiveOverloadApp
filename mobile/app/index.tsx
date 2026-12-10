import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandFooter, BrandMark } from '../src/components/BrandMark';
import { LanguageFlagButton } from '../src/components/LanguageFlagButton';
import { ThemeToggle } from '../src/components/ThemeToggle';
import { SPACING } from '../src/constants/theme';
import { useApp } from '../src/context/AppContext';

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors, t, isHydrated, userId, activeWorkoutState } = useApp();

  // Wait for AsyncStorage hydration so registered users never see a flash of the Welcome screen
  if (!isHydrated) {
    return (
      <SafeAreaView
        style={[styles.splashContainer, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        <BrandMark width={116} height={52} />
        <ActivityIndicator
          size="small"
          color={colors.accent}
          style={styles.splashSpinner}
        />
      </SafeAreaView>
    );
  }

  // Returning user with an unfinished active workout -> resume right where they left off
  if (userId !== null && activeWorkoutState !== null) {
    return <Redirect href="/active-workout" />;
  }

  // Returning user saved on device -> go straight to the main screen
  if (userId !== null) {
    return <Redirect href="/(tabs)/workout" />;
  }

  const handleStart = () => {
    router.push('/onboarding');
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      {/* Top Bar: Active language flag on left, Dark/Light switch on right */}
      <View style={styles.topBar}>
        <LanguageFlagButton />
        <ThemeToggle />
      </View>

      {/* Center Hero: Rising Barbell Mark + Slogan + Yellow Start Button */}
      <View style={styles.centerContent}>
        <BrandMark width={132} height={58} />

        <Text style={[styles.slogan, { color: colors.textSecondary }]}>
          {t.welcome.slogan}
        </Text>

        <Pressable
          onPress={handleStart}
          accessibilityRole="button"
          accessibilityLabel={t.welcome.startButton}
          style={({ pressed }) => [
            styles.startButton,
            {
              backgroundColor: colors.accent,
              shadowColor: colors.accentGlow,
              transform: [{ scale: pressed ? 0.98 : 1 }],
              opacity: pressed ? 0.92 : 1,
            },
          ]}
        >
          <View style={styles.buttonSpacer} />
          <Text style={[styles.startButtonText, { color: colors.accentOnPrimary }]}>
            {t.welcome.startButton}
          </Text>
          <View style={styles.buttonChevronWrap}>
            <Ionicons
              name="chevron-forward"
              size={24}
              color={colors.accentOnPrimary}
            />
          </View>
        </Pressable>
      </View>

      {/* Bottom Brand Wordmark */}
      <View style={styles.bottomBar}>
        <BrandFooter />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  splashSpinner: {
    marginTop: 4,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.sm,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    paddingBottom: 24,
  },
  slogan: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: 1.8,
    textAlign: 'center',
    marginTop: 4,
  },
  startButton: {
    width: '100%',
    maxWidth: 320,
    height: 62,
    borderRadius: 31,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginTop: 8,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 10,
  },
  buttonSpacer: {
    width: 24,
  },
  startButtonText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  buttonChevronWrap: {
    width: 24,
    alignItems: 'flex-end',
  },
  bottomBar: {
    paddingBottom: SPACING.lg,
    alignItems: 'center',
  },
});
