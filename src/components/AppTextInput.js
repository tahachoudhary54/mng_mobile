import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { theme } from '../theme';
import AppText from './AppText';

export default function AppTextInput({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  secureTextEntry = false,
  containerStyle,
  inputStyle,
  ...props
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const shouldHideText = secureTextEntry && !isPasswordVisible;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <AppText size="sm" weight="medium" color="primary" style={styles.label}>
          {label}
        </AppText>
      ) : null}

      <View
        style={[
          styles.inputWrapper,
          props.multiline && styles.multilineWrapper,
          isFocused && styles.focused,
          error && styles.errorBorder,
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.mutedText}
          secureTextEntry={shouldHideText}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={[
            styles.input,
            props.multiline && styles.multilineInput,
            inputStyle,
          ]}
          autoCapitalize={secureTextEntry ? 'none' : props.autoCapitalize}
          {...props}
        />

        {secureTextEntry ? (
          <Pressable
            onPress={() => setIsPasswordVisible((prev) => !prev)}
            style={styles.toggleButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isPasswordVisible ? 'Hide password' : 'Show password'}
          >
            <AppText size="xs" weight="semibold" color="brand">
              {isPasswordVisible ? 'Hide' : 'Show'}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <AppText size="xs" color="error" style={styles.errorText}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: theme.spacing.md,
  },
  label: {
    marginBottom: theme.spacing.xs,
  },
  inputWrapper: {
    height: theme.layout.inputHeight,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
  },
  focused: {
    borderColor: theme.colors.primaryBlue,
  },
  errorBorder: {
    borderColor: theme.colors.error,
  },
  input: {
    flex: 1,
    fontSize: theme.typography.fontSize.md,
    color: theme.colors.primaryText,
    paddingVertical: 0,
  },
  multilineWrapper: {
    height: undefined,
    minHeight: 112,
    alignItems: 'flex-start',
    paddingVertical: theme.spacing.sm + 2,
  },
  multilineInput: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  toggleButton: {
    marginLeft: theme.spacing.sm,
  },
  errorText: {
    marginTop: theme.spacing.xs,
  },
});

