import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../index';
import { theme } from '../../theme';

export default function UserMessageBubble({ text }) {
  return (
    <View style={styles.row}>
      <View style={styles.bubble}>
        <AppText size="sm" color="inverse">
          {text}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: theme.spacing.md,
  },
  bubble: {
    maxWidth: '82%',
    backgroundColor: theme.colors.primaryBlue,
    borderRadius: theme.borderRadius.lg,
    borderBottomRightRadius: 4,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 2,
  },
});

