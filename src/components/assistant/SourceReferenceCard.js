import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from '../index';
import { theme } from '../../theme';

export default function SourceReferenceCard({ sourceRef, onPress }) {
  if (!sourceRef) return null;
  const sourceTitle = sourceRef.title || sourceRef.name || 'Untitled Document';
  const pageValue = typeof sourceRef.page === 'string'
    ? sourceRef.page.trim()
    : sourceRef.page;
  const pageLabel = typeof pageValue === 'number'
    ? `Page ${pageValue}`
    : /^\d+$/.test(pageValue || '')
      ? `Page ${pageValue}`
      : pageValue || '';
  const details = [sourceRef.category, pageLabel].filter(Boolean).join(' · ');

  return (
    <View style={styles.wrapper}>
      <AppText size="xs" color="secondary" style={styles.label}>
        Based on your saved record
      </AppText>
      <Pressable
        onPress={() => onPress?.(sourceRef)}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`View ${sourceTitle}`}
      >
        <View style={styles.iconBox}>
          <Ionicons
            name="document-text-outline"
            size={16}
            color={theme.colors.primaryBlue}
          />
        </View>
        <View style={styles.info}>
          <AppText size="xs" weight="semibold" color="primary" numberOfLines={2}>
            {sourceTitle}
          </AppText>
          {details ? (
            <AppText size="xs" color="secondary" numberOfLines={2}>
              {details}
            </AppText>
          ) : null}
        </View>
        <View style={styles.actionIcon}>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.primaryBlue} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
  },
  label: {
    marginBottom: theme.spacing.xs,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  pressed: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  iconBox: {
    width: 28,
    height: 28,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  actionIcon: {
    width: 28,
    height: 28,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

