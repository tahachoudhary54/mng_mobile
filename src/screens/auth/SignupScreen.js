import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import {
  AppCard,
  AppText,
  AppTextInput,
  PrimaryButton,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { theme } from '../../theme';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupScreen({ navigation }) {
  const { signup } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const clearError = (field) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      nextErrors.fullName = 'Full name is required.';
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Email is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    const phoneDigits = trimmedPhone.replace(/\D/g, '');
    if (!trimmedPhone) {
      nextErrors.phone = 'Phone number is required.';
    } else if (!/^[+\d\s().-]+$/.test(trimmedPhone) || phoneDigits.length < 7 || phoneDigits.length > 15) {
      nextErrors.phone = 'Please enter a valid phone number.';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    } else if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters long.';
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (!acceptedTerms) {
      nextErrors.terms = 'You must accept the Terms & Conditions.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSignup = async () => {
    if (submitting) return;
    setApiError('');
    if (!validate()) return;

    const trimmedEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      const data = await signup({
        name: fullName.trim(),
        email: trimmedEmail,
        phone: phone.trim(),
        password,
        acceptedTerms: true,
      });

      if (data?.verificationRequired) {
        navigation.navigate('VerifyEmail', {
          email: data.email || trimmedEmail,
          deliveryStatus: data.deliveryStatus === 'failed' ? 'failed' : 'sent',
        });
      }
    } catch (err) {
      setApiError(err?.message || 'Could not create account. Please try again.');
    } finally {
      setSubmitting(false);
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
          Create account
        </AppText>
        <AppText size="sm" color="secondary" style={styles.subtitle}>
          Get started with MngWell in a few steps.
        </AppText>

        {apiError ? (
          <View style={styles.errorBanner}>
            <AppText size="xs" color="error">
              {apiError}
            </AppText>
          </View>
        ) : null}

        <AppTextInput
          label="Full Name"
          value={fullName}
          onChangeText={(text) => {
            setFullName(text);
            clearError('fullName');
          }}
          placeholder="John Doe"
          autoComplete="name"
          error={errors.fullName}
        />

        <AppTextInput
          label="Email"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            clearError('email');
          }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          error={errors.email}
        />

        <AppTextInput
          label="Phone Number"
          value={phone}
          onChangeText={(text) => {
            setPhone(text);
            clearError('phone');
          }}
          placeholder="+1 234 567 8900"
          keyboardType="phone-pad"
          autoComplete="tel"
          error={errors.phone}
        />

        <AppTextInput
          label="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            clearError('password');
          }}
          placeholder="Create a password"
          secureTextEntry
          error={errors.password}
        />

        <AppTextInput
          label="Confirm Password"
          value={confirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
            clearError('confirmPassword');
          }}
          placeholder="Re-enter your password"
          secureTextEntry
          error={errors.confirmPassword}
        />

        <View style={styles.termsWrapper}>
          <Pressable
            onPress={() => {
              setAcceptedTerms((prev) => !prev);
              clearError('terms');
            }}
            style={styles.termsRow}
            hitSlop={8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptedTerms }}
          >
            <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
              {acceptedTerms ? (
                <AppText size="xs" weight="bold" color="inverse">
                  ✓
                </AppText>
              ) : null}
            </View>
            <AppText size="sm" color="secondary" style={styles.termsText}>
              I agree to the{' '}
              <AppText size="sm" weight="medium" color="brand">
                Terms & Conditions
              </AppText>
            </AppText>
          </Pressable>
          {errors.terms ? (
            <AppText size="xs" color="error" style={styles.termsError}>
              {errors.terms}
            </AppText>
          ) : null}
        </View>

        <PrimaryButton
          title="Create Account"
          onPress={handleSignup}
          loading={submitting}
          disabled={submitting}
        />
      </AppCard>

      <View style={styles.footer}>
        <AppText size="sm" color="secondary">
          Already have an account?{' '}
        </AppText>
        <Pressable onPress={() => navigation.navigate('Login')} hitSlop={8}>
          <AppText size="sm" weight="semibold" color="brand">
            Login
          </AppText>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  logo: {
    width: 56,
    height: 56,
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
  termsWrapper: {
    marginBottom: theme.spacing.lg,
  },
  termsRow: {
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
  termsText: {
    flex: 1,
  },
  termsError: {
    marginTop: theme.spacing.xs,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
});

