import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';

export function ThemeToggle() {
  const { colors, themeMode, toggleTheme, t } = useApp();
  const isDark = themeMode === 'dark';

  return (
    <Pressable
      onPress={() => void toggleTheme()}
      accessibilityRole="switch"
      accessibilityState={{ checked: isDark }}
      accessibilityLabel={t.welcome.themeAccessibility}
      style={({ pressed }) => [
        styles.track,
        {
          backgroundColor: colors.toggleTrack,
          borderColor: colors.toggleBorder,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.slot,
          isDark && { backgroundColor: colors.toggleKnob },
        ]}
      >
        <Ionicons
          name="moon"
          size={15}
          color={isDark ? colors.toggleKnobIcon : colors.toggleInactiveIcon}
        />
      </View>
      <View
        style={[
          styles.slot,
          !isDark && { backgroundColor: colors.toggleKnob },
        ]}
      >
        <Ionicons
          name="sunny"
          size={16}
          color={!isDark ? colors.toggleKnobIcon : colors.toggleInactiveIcon}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 72,
    height: 38,
    padding: 3,
    borderRadius: 19,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  slot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
