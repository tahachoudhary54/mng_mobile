import React from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '../theme';

export default function AppCard({ children, style, padded = true }) {
  return (
    <View style={[styles.card, padded && styles.padded, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    ...theme.shadows.subtle,
  },
  padded: {
    padding: theme.layout.cardPadding,
  },
});

