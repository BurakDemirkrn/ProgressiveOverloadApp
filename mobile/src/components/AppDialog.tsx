import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADIUS, SPACING } from '../constants/theme';
import { useApp } from '../context/AppContext';

export interface AppDialogAction {
  label: string;
  variant?: 'primary' | 'destructive' | 'secondary';
  onPress: () => void;
}

interface AppDialogProps {
  visible: boolean;
  title: string;
  message: string;
  tone?: 'accent' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  actions: AppDialogAction[];
  onDismiss: () => void;
  /** Set true when rendered inside an existing Modal (avoids nested Modals on iOS). */
  inline?: boolean;
}

export function AppDialog({
  visible,
  title,
  message,
  tone = 'accent',
  icon,
  actions,
  onDismiss,
  inline = false,
}: AppDialogProps) {
  const { colors } = useApp();

  if (!visible) {
    return null;
  }

  const iconBg = tone === 'danger' ? colors.dangerSoft : colors.accentSoft;
  const iconColor = tone === 'danger' ? colors.danger : colors.accentText;

  const content = (
    <Pressable
      onPress={onDismiss}
      style={[
        styles.backdrop,
        inline && styles.inlineBackdrop,
        { backgroundColor: colors.modalBackdrop },
      ]}
    >
      <Pressable
        onPress={(e) => e.stopPropagation()}
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        {icon ? (
          <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
            <Ionicons name={icon} size={24} color={iconColor} />
          </View>
        ) : null}

        <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>

        <View style={styles.actionsWrap}>
          {actions.map((action, idx) => {
            const variant = action.variant ?? 'secondary';
            const isPrimary = variant === 'primary';
            const isDestructive = variant === 'destructive';

            const bgColor = isPrimary
              ? colors.accent
              : isDestructive
                ? colors.dangerSoft
                : colors.surfaceElevated;
            const borderColor = isPrimary
              ? colors.accent
              : isDestructive
                ? colors.danger
                : colors.border;
            const textColor = isPrimary
              ? colors.accentOnPrimary
              : isDestructive
                ? colors.danger
                : colors.textPrimary;

            return (
              <Pressable
                key={`${action.label}-${idx}`}
                onPress={action.onPress}
                style={({ pressed }) => [
                  styles.actionButton,
                  {
                    backgroundColor: bgColor,
                    borderColor,
                    opacity: pressed ? 0.82 : 1,
                  },
                ]}
              >
                <Text style={[styles.actionButtonText, { color: textColor }]}>
                  {action.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Pressable>
    </Pressable>
  );

  if (inline) {
    return content;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  inlineBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 6,
  },
  actionsWrap: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  actionButton: {
    width: '100%',
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  actionButtonText: {
    fontSize: 14.5,
    fontWeight: '800',
  },
});
