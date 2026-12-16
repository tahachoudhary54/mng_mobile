import React from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '../theme';
import AppText from './AppText';

export default function EmptyState({
  title,
  description,
  icon = null,
  action = null,
  style,
}) {
  return (
    <View style={[styles.container, style]}>
      {icon ? <View style={styles.iconContainer}>{icon}</View> : null}
      <AppText size="lg" weight="semibold" color="primary" align="center" style={styles.title}>
        {title}
      </AppText>
      {description ? (
        <AppText size="sm" color="secondary" align="center" style={styles.description}>
          {description}
        </AppText>
      ) : null}
      {action ? <View style={styles.actionContainer}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.xxl,
  },
  iconContainer: {
    marginBottom: theme.spacing.md,
  },
  title: {
    marginBottom: theme.spacing.xs,
  },
  description: {
    maxWidth: 280,
  },
  actionContainer: {
    marginTop: theme.spacing.lg,
  },
});

