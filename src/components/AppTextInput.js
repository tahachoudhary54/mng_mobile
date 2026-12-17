import React, { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../theme';
import AppText from './AppText';
import { useLanguage } from '../context/LanguageContext';

const AppTextInput = forwardRef(function AppTextInput(
  {
    label,
    value,
    onChangeText,
    placeholder,
    error,
    secureTextEntry = false,
    editable = true,
    containerStyle,
    inputStyle,
    onFocus,
    onBlur,
    ...props
  },
  ref
) {
  const { t } = useLanguage();
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const shouldHideText = secureTextEntry && !isPasswordVisible;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <AppText size="sm" weight="semibold" color="primary" style={styles.label}>
          {label}
        </AppText>
      ) : null}

      <View
        style={[
          styles.inputWrapper,
          props.multiline && styles.multilineWrapper,
          isFocused && styles.focused,
          error && styles.errorBorder,
          !editable && styles.disabledWrapper,
        ]}
      >
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          placeholder={t(placeholder)}
          placeholderTextColor={theme.colors.mutedText}
          secureTextEntry={shouldHideText}
          editable={editable}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            props.multiline && styles.multilineInput,
            !editable && styles.disabledInput,
            inputStyle,
          ]}
          autoCapitalize={secureTextEntry ? 'none' : props.autoCapitalize}
          {...props}
        />

        {secureTextEntry ? (
          <Pressable
            onPress={() => setIsPasswordVisible((prev) => !prev)}
            style={styles.toggleButton}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={isPasswordVisible ? 'Hide password' : 'Show password'}
          >
            <Ionicons
              name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={isPasswordVisible ? theme.colors.primaryBlue : theme.colors.secondaryText}
            />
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
});

export default AppTextInput;

const styles = StyleSheet.create({
  container: {
    marginBottom: theme.spacing.md,
  },
  label: {
    marginBottom: 6,
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.primaryText,
  },
  inputWrapper: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  focused: {
    borderColor: theme.colors.primaryBlue,
    borderWidth: 1.5,
  },
  errorBorder: {
    borderColor: theme.colors.error,
    backgroundColor: theme.colors.errorLight,
  },
  disabledWrapper: {
    backgroundColor: '#F1F5F9',
    borderColor: theme.colors.border,
  },
  input: {
    flex: 1,
    fontSize: theme.typography.fontSize.md,
    color: theme.colors.primaryText,
    paddingVertical: 0,
  },
  disabledInput: {
    color: theme.colors.secondaryText,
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
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: 5,
  },
});
