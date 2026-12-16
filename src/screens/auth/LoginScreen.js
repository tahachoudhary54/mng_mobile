import React, { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import {
  AppCard,
  AppText,
  AppTextInput,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { theme } from '../../theme';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Email is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleLogin = async () => {
    if (submitting) return;
    setApiError('');
    if (!validate()) return;

    const trimmedEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
    } catch (err) {
      if (err?.status === 403 && err?.code === 'EMAIL_NOT_VERIFIED') {
        navigation.navigate('VerifyEmail', {
          email: trimmedEmail,
          deliveryStatus: 'sent',
        });
        return;
      }
      setApiError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    Alert.alert(
      'Password Reset Unavailable',
      'Password reset is not yet enabled on the MngWell backend API. Please contact support if you need help accessing your account.'
    );
  };

  const handleGoogleLogin = () => {
    Alert.alert(
      'Google Sign-In',
      'Google Sign-In for mobile requires backend deep-link OAuth support. Please sign in with your email and password.'
    );
  };

  const handleEmailChange = (text) => {
    setEmail(text);
    if (errors.email) {
      setErrors((prev) => ({ ...prev, email: null }));
    }
  };

  const handlePasswordChange = (text) => {
    setPassword(text);
    if (errors.password) {
      setErrors((prev) => ({ ...prev, password: null }));
    }
  };

  return (
    <ScreenContainer scrollable>
      <View style={styles.header}>
        <Image
          source={require('../../../assets/logo.jpg')}
          style={styles.logo}
          resizeMode="contain"
        />
        <AppText size="xl" weight="bold" color="navy">
          MngWell
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppText size="xl" weight="bold" color="primary" style={styles.title}>
          Welcome back
        </AppText>
        <AppText size="sm" color="secondary" style={styles.subtitle}>
          Sign in to your MngWell account to continue.
        </AppText>

        {apiError ? (
          <View style={styles.errorBanner}>
            <AppText size="xs" color="error">
              {apiError}
            </AppText>
          </View>
        ) : null}

        <AppTextInput
          label="Email"
          value={email}
          onChangeText={handleEmailChange}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          error={errors.email}
        />

        <AppTextInput
          label="Password"
          value={password}
          onChangeText={handlePasswordChange}
          placeholder="Enter your password"
          secureTextEntry
          autoComplete="password"
          error={errors.password}
        />

        <View style={styles.optionsRow}>
          <Pressable
            onPress={() => setRememberMe((prev) => !prev)}
            style={styles.rememberRow}
            hitSlop={8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: rememberMe }}
          >
            <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
              {rememberMe ? (
                <AppText size="xs" weight="bold" color="inverse">
                  ✓
                </AppText>
              ) : null}
            </View>
            <AppText size="sm" color="secondary">
              Remember me
            </AppText>
          </Pressable>

          <Pressable
            onPress={handleForgotPassword}
            hitSlop={8}
            accessibilityRole="button"
          >
            <AppText size="sm" weight="medium" color="brand">
              Forgot password?
            </AppText>
          </Pressable>
        </View>

        <PrimaryButton
          title="Login"
          onPress={handleLogin}
          loading={submitting}
          disabled={submitting}
          style={styles.loginButton}
        />

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <AppText size="xs" color="muted" style={styles.dividerText}>
            OR
          </AppText>
          <View style={styles.dividerLine} />
        </View>

        <SecondaryButton
          title="Continue with Google"
          onPress={handleGoogleLogin}
          disabled={submitting}
          leftIcon={
            <View style={styles.googleBadge}>
              <AppText size="sm" weight="bold" color="brand">
                G
              </AppText>
            </View>
          }
          textStyle={styles.googleButtonText}
        />
      </AppCard>

      <View style={styles.footer}>
        <AppText size="sm" color="secondary">
          Don't have an account?{' '}
        </AppText>
        <Pressable onPress={() => navigation.navigate('Signup')} hitSlop={8}>
          <AppText size="sm" weight="semibold" color="brand">
            Sign up
          </AppText>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  logo: {
    width: 64,
    height: 64,
    marginBottom: theme.spacing.xs,
  },
  card: {
    padding: theme.spacing.lg,
  },
  title: {
    marginBottom: theme.spacing.xs,
  },
  subtitle: {
    marginBottom: theme.spacing.lg,
  },
  errorBanner: {
    backgroundColor: theme.colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm + 2,
    marginBottom: theme.spacing.md,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: theme.borderRadius.sm,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.sm,
  },
  checkboxChecked: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  loginButton: {
    marginBottom: theme.spacing.md,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.border,
  },
  dividerText: {
    marginHorizontal: theme.spacing.sm,
  },
  googleBadge: {
    width: 24,
    height: 24,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButtonText: {
    color: theme.colors.primaryText,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
});

