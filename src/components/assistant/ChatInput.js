import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../../theme';

export default function ChatInput({ value, onChangeText, onSend, disabled }) {
  const isSendDisabled = disabled || !value.trim();

  return (
    <View style={styles.outer}>
      <View style={styles.composerCard}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="Ask MngWell AI about your records..."
          placeholderTextColor={theme.colors.mutedText}
          multiline
          maxLength={500}
          style={styles.input}
        />
        <Pressable
          onPress={onSend}
          disabled={isSendDisabled}
          style={({ pressed }) => [
            styles.sendButton,
            isSendDisabled && styles.sendDisabled,
            pressed && !isSendDisabled && styles.sendPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Send message"
        >
          <Ionicons name="arrow-up" size={18} color={theme.colors.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: theme.colors.background,
  },
  composerCard: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 18,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 7,
    gap: 8,
    ...theme.shadows.subtle,
  },
  input: {
    flex: 1,
    minHeight: 34,
    maxHeight: 110,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: 20,
    color: theme.colors.primaryText,
    paddingTop: 6,
    paddingBottom: 6,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendPressed: {
    backgroundColor: theme.colors.secondaryBlue,
    transform: [{ scale: 0.95 }],
  },
  sendDisabled: {
    opacity: 0.4,
  },
});
