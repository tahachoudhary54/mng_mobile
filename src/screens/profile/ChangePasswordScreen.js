import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  sendAccountChangeOtp,
  verifyAccountChangeOtp,
} from '../../services/authService';
import { theme } from '../../theme';

export default function ChangePasswordScreen({ navigation }) {
  const { token, logout, updateSession } = useAuth();

  const [currentEmailInput, setCurrentEmailInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleSendOtp = async () => {
    if (sendingOtp || resendCooldown > 0) return;
    const trimmed = currentEmailInput.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFormError('Enter your currently logged-in email address.');
      return;
    }

    setFormError('');
    setSendingOtp(true);
    try {
      await sendAccountChangeOtp(token, { currentEmail: trimmed });
      setOtpSent(true);
      setResendCooldown(60);
      Alert.alert('OTP Sent', `A 6-digit verification code was sent to ${trimmed}.`);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        await logout();
        return;
      }
      setFormError(err?.message || 'Could not send verification code.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyAndChangePassword = async () => {
    if (updating) return;
    const code = otpCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setFormError('Enter the 6-digit verification code sent to your email.');
      return;
    }
    if (newPassword.length < 8) {
      setFormError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setFormError('');
    setUpdating(true);
    try {
      const res = await verifyAccountChangeOtp(token, {
        code,
        newPassword,
      });
      if (res?.user) {
        await updateSession(res.token || token, res.user);
      }
      Alert.alert('Password Updated', 'Your account password has been changed.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        await logout();
        return;
      }
      setFormError(err?.message || 'Could not verify code or update password.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <ScreenContainer scrollable edges={['top']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.deepNavy} />
        </Pressable>
        <View style={styles.headerText}>
          <AppText size="lg" weight="bold" color="navy">
            Change Password
          </AppText>
          <AppText size="xs" color="secondary">
            Verify your logged-in email via OTP
          </AppText>
        </View>
      </View>

      <AppCard style={styles.card}>
        <View style={styles.iconWrap}>
          <Ionicons
            name="lock-closed-outline"
            size={22}
            color={theme.colors.primaryBlue}
          />
        </View>
        <AppText size="sm" color="secondary" style={styles.hint}>
          {otpSent
            ? 'Enter the 6-digit OTP sent to your email and choose your new password.'
            : 'Enter the email address you are currently logged in with. We will send a 6-digit verification OTP to that email.'}
        </AppText>

        <AppTextInput
          label="Current Logged-In Email"
          value={currentEmailInput}
          onChangeText={(v) => {
            setCurrentEmailInput(v);
            if (formError) setFormError('');
          }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          editable={!otpSent}
          error={!otpSent ? formError : ''}
        />

        {!otpSent ? (
          <PrimaryButton
            title={sendingOtp ? 'Sending OTP...' : 'Send Verification OTP'}
            onPress={handleSendOtp}
            loading={sendingOtp}
            disabled={sendingOtp}
          />
        ) : (
          <>
            <AppTextInput
              label="6-Digit OTP Code"
              value={otpCode}
              onChangeText={(v) => {
                setOtpCode(v);
                if (formError) setFormError('');
              }}
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
            />
            <AppTextInput
              label="New Password (min 8 characters)"
              value={newPassword}
              onChangeText={(v) => {
                setNewPassword(v);
                if (formError) setFormError('');
              }}
              placeholder="Enter new password"
              secureTextEntry
            />
            <AppTextInput
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={(v) => {
                setConfirmPassword(v);
                if (formError) setFormError('');
              }}
              placeholder="Re-enter new password"
              secureTextEntry
              error={formError}
            />

            <Pressable
              onPress={handleSendOtp}
              disabled={resendCooldown > 0 || sendingOtp}
              style={styles.resendRow}
            >
              <AppText
                size="xs"
                weight="semibold"
                color={resendCooldown > 0 ? 'muted' : 'brand'}
              >
                {resendCooldown > 0
                  ? `Resend OTP in ${resendCooldown}s`
                  : 'Resend OTP'}
              </AppText>
            </Pressable>

            <View style={styles.rowActions}>
              <SecondaryButton
                title="Use Another Email"
                onPress={() => {
                  setOtpSent(false);
                  setOtpCode('');
                  setFormError('');
                }}
                disabled={updating}
                style={styles.flexBtn}
              />
              <PrimaryButton
                title={updating ? 'Updating...' : 'Update Password'}
                onPress={handleVerifyAndChangePassword}
                loading={updating}
                disabled={updating}
                style={styles.flexBtn}
              />
            </View>
          </>
        )}
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  card: {
    marginBottom: theme.spacing.lg,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
  },
  hint: {
    lineHeight: 20,
    marginBottom: theme.spacing.md,
  },
  resendRow: {
    alignSelf: 'flex-end',
    marginBottom: theme.spacing.md,
  },
  rowActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
});
