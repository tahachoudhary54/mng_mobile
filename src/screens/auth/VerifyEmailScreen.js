import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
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

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyEmailScreen({ navigation, route }) {
  const { verifyOtp, resendOtp } = useAuth();
  const initialEmail = route?.params?.email || '';
  const deliveryFailed = route?.params?.deliveryStatus === 'failed';

  const [email] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(deliveryFailed ? 0 : RESEND_COOLDOWN_SECONDS);
  const [errorMessage, setErrorMessage] = useState(
    deliveryFailed
      ? 'We created your account, but could not send the verification email. Please tap Resend code.'
      : ''
  );
  const [infoMessage, setInfoMessage] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleCodeChange = (text) => {
    const digitsOnly = text.replace(/\D/g, '').slice(0, 6);
    setCode(digitsOnly);
    if (errorMessage) setErrorMessage('');
  };

  const handleVerify = async () => {
    if (submitting) return;
    setErrorMessage('');
    setInfoMessage('');

    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage('Missing email address. Please return to login or signup.');
      return;
    }

    if (code.length !== 6) {
      setErrorMessage('Enter the 6-digit verification code sent to your email.');
      return;
    }

    setSubmitting(true);
    try {
      await verifyOtp({ email: normalizedEmail, code });
    } catch (err) {
      setErrorMessage(err?.message || 'Verification failed. Please check your code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0 || submitting) return;
    setErrorMessage('');
    setInfoMessage('');

    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage('Missing email address.');
      return;
    }

    setResending(true);
    try {
      await resendOtp({ email: normalizedEmail });
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMessage('A new 6-digit verification code has been sent to your email.');
    } catch (err) {
      setErrorMessage(err?.message || 'Could not resend verification code.');
    } finally {
      setResending(false);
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
          Verify your email
        </AppText>
        <AppText size="sm" color="secondary" style={styles.subtitle}>
          Enter the 6-digit code sent to{' '}
          <AppText size="sm" weight="semibold" color="primary">
            {email || 'your email'}
          </AppText>
          .
        </AppText>

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <AppText size="xs" color="error">
              {errorMessage}
            </AppText>
          </View>
        ) : null}

        {infoMessage ? (
          <View style={styles.infoBanner}>
            <AppText size="xs" color="brand">
              {infoMessage}
            </AppText>
          </View>
        ) : null}

        <AppTextInput
          label="6-Digit Verification Code"
          value={code}
          onChangeText={handleCodeChange}
          placeholder="000000"
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
        />

        <PrimaryButton
          title="Verify Email"
          onPress={handleVerify}
          loading={submitting}
          disabled={submitting || code.length !== 6}
          style={styles.verifyButton}
        />

        <SecondaryButton
          title={
            cooldown > 0
              ? `Resend code in ${cooldown}s`
              : resending
              ? 'Sending code...'
              : 'Resend verification code'
          }
          onPress={handleResend}
          disabled={resending || cooldown > 0 || submitting}
          style={styles.resendButton}
        />
      </AppCard>

      <View style={styles.footer}>
        <Pressable onPress={() => navigation.navigate('Login')} hitSlop={8}>
          <AppText size="sm" weight="semibold" color="brand">
            Back to Login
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
  infoBanner: {
    backgroundColor: theme.colors.lightBlue,
    borderWidth: 1,
    borderColor: '#C7D7FE',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm + 2,
    marginBottom: theme.spacing.md,
  },
  verifyButton: {
    marginTop: theme.spacing.xs,
  },
  resendButton: {
    marginTop: theme.spacing.sm,
  },
  footer: {
    alignItems: 'center',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
  },
});

