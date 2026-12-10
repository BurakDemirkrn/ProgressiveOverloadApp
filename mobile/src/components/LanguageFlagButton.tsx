import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useApp } from '../context/AppContext';

function TurkishFlag({ width = 26, height = 18 }: { width?: number; height?: number }) {
  const { colors } = useApp();
  return (
    <Svg width={width} height={height} viewBox="0 0 30 20" fill="none">
      <Rect width="30" height="20" rx="2.5" fill={colors.flagTrRed} />
      <Circle cx="12.2" cy="10" r="5" fill={colors.flagWhite} />
      <Circle cx="13.5" cy="10" r="4" fill={colors.flagTrRed} />
      <Path
        d="M17.2 10L20.3 8.95L18.45 11.6V8.4L20.3 11.05L17.2 10Z"
        fill={colors.flagWhite}
      />
    </Svg>
  );
}

function UkFlag({ width = 26, height = 18 }: { width?: number; height?: number }) {
  const { colors } = useApp();
  return (
    <Svg width={width} height={height} viewBox="0 0 30 20" fill="none">
      <Rect width="30" height="20" rx="2.5" fill={colors.flagGbBlue} />
      <Path d="M0 0L30 20M30 0L0 20" stroke={colors.flagWhite} strokeWidth="3.6" />
      <Path d="M0 0L30 20M30 0L0 20" stroke={colors.flagGbRed} strokeWidth="1.8" />
      <Path d="M15 0V20M0 10H30" stroke={colors.flagWhite} strokeWidth="5.4" />
      <Path d="M15 0V20M0 10H30" stroke={colors.flagGbRed} strokeWidth="3" />
    </Svg>
  );
}

export function LanguageFlagButton() {
  const { colors, language, toggleLanguage, t } = useApp();

  return (
    <Pressable
      onPress={() => void toggleLanguage()}
      accessibilityRole="button"
      accessibilityLabel={t.welcome.languageAccessibility}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: colors.toggleTrack,
          borderColor: colors.toggleBorder,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <View style={styles.flagWrap}>
        {language === 'tr' ? <TurkishFlag /> : <UkFlag />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flagWrap: {
    borderRadius: 3,
    overflow: 'hidden',
  },
});
