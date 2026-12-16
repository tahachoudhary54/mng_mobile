import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppText,
  AppTextInput,
  AuthHeader,
  FadeSlideIn,
  PrimaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { theme } from '../../theme';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupScreen({ navigation }) {
  const { signup } = useAuth();
  const insets = useSafeAreaInsets();

  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);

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
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" backgroundColor={theme.colors.background} />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 16 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AuthHeader />

          <FadeSlideIn duration={240} offset={8}>
            <View style={styles.introBlock}>
              <AppText size="xxl" weight="bold" color="navy" style={styles.title}>
                Create your account
              </AppText>
              <AppText size="md" color="secondary" style={styles.subtitle}>
                Start organizing what matters.
              </AppText>
            </View>

            {apiError ? (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={theme.colors.error}
                  style={styles.errorIcon}
                />
                <AppText size="xs" color="error" style={styles.errorText}>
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
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              editable={!submitting}
              error={errors.fullName}
            />

            <AppTextInput
              ref={emailRef}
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
              returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()}
              editable={!submitting}
              error={errors.email}
            />

            <AppTextInput
              ref={phoneRef}
              label="Phone Number"
              value={phone}
              onChangeText={(text) => {
                setPhone(text);
                clearError('phone');
              }}
              placeholder="+1 234 567 8900"
              keyboardType="phone-pad"
              autoComplete="tel"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              editable={!submitting}
              error={errors.phone}
            />

            <AppTextInput
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                clearError('password');
              }}
              placeholder="Create a password"
              secureTextEntry
              returnKeyType="next"
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
              editable={!submitting}
              error={errors.password}
            />

            <AppTextInput
              ref={confirmPasswordRef}
              label="Confirm Password"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                clearError('confirmPassword');
              }}
              placeholder="Re-enter your password"
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleSignup}
              editable={!submitting}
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
                disabled={submitting}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptedTerms }}
              >
                <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                  {acceptedTerms ? (
                    <Ionicons name="checkmark" size={13} color={theme.colors.white} />
                  ) : null}
                </View>
                <AppText size="sm" color="secondary" style={styles.termsText}>
                  I agree to the{' '}
                  <AppText size="sm" weight="semibold" color="brand">
                    Terms &amp; Conditions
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

            <View style={styles.footer}>
              <AppText size="sm" color="secondary">
                Already have an account?{' '}
              </AppText>
              <Pressable
                onPress={() => navigation.navigate('Login')}
                hitSlop={10}
                disabled={submitting}
              >
                <AppText size="sm" weight="semibold" color="brand">
                  Login
                </AppText>
              </Pressable>
            </View>
          </FadeSlideIn>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  introBlock: {
    marginBottom: 22,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: theme.spacing.md,
  },
  errorIcon: {
    marginRight: 8,
  },
  errorText: {
    flex: 1,
  },
  termsWrapper: {
    marginTop: 4,
    marginBottom: 22,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.25,
    borderColor: '#CBD5E1',
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkboxChecked: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  termsText: {
    flex: 1,
  },
  termsError: {
    marginTop: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 24,
  },
});
