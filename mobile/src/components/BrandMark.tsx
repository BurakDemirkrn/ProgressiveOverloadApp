import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useApp } from '../context/AppContext';

interface BrandMarkProps {
  width?: number;
  height?: number;
}

/**
 * Rising yellow-and-white barbell chevron mark inspired by the reference design.
 */
export function BrandMark({ width = 128, height = 56 }: BrandMarkProps) {
  const { colors } = useApp();

  return (
    <Svg width={width} height={height} viewBox="0 0 128 56" fill="none">
      {/* Left barbell plates (outer to inner) */}
      <Rect x="10" y="25" width="4" height="14" rx="2" fill={colors.barbellPrimary} />
      <Rect x="17" y="21" width="4.5" height="22" rx="2.25" fill={colors.barbellPrimary} />
      <Rect x="24.5" y="16" width="5.5" height="32" rx="2.75" fill={colors.barbellPrimary} />

      {/* Center rising chevrons */}
      <Path
        d="M37 29.5L64 11L91 29.5"
        stroke={colors.barbellPrimary}
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M40 38.5L64 22L88 38.5"
        stroke={colors.barbellSecondary}
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right barbell plates (inner to outer) */}
      <Rect x="98" y="16" width="5.5" height="32" rx="2.75" fill={colors.barbellPrimary} />
      <Rect x="106.5" y="21" width="4.5" height="22" rx="2.25" fill={colors.barbellPrimary} />
      <Rect x="114" y="25" width="4" height="14" rx="2" fill={colors.barbellPrimary} />
    </Svg>
  );
}

/**
 * Single-line bottom brand wordmark: "PROGRESSIVE OVERLOAD".
 */
export function BrandFooter() {
  const { colors, t } = useApp();

  return (
    <View style={styles.footerContainer}>
      <Text style={styles.wordmark} numberOfLines={1}>
        <Text style={[styles.wordmarkLeft, { color: colors.brandLeft }]}>
          {t.welcome.brandLeft}{' '}
        </Text>
        <Text style={[styles.wordmarkRight, { color: colors.brandRight }]}>
          {t.welcome.brandRight}
        </Text>
      </Text>
      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: colors.brandDivider }]} />
        <View style={[styles.dividerDot, { backgroundColor: colors.brandRight }]} />
        <View style={[styles.dividerLine, { backgroundColor: colors.brandDivider }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footerContainer: {
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    fontSize: 16,
    letterSpacing: 1.8,
  },
  wordmarkLeft: {
    fontWeight: '800',
  },
  wordmarkRight: {
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dividerLine: {
    width: 34,
    height: 1,
  },
  dividerDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
  },
});
