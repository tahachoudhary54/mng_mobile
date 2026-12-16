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
  updateProfileDetails,
  verifyAccountChangeOtp,
} from '../../services/authService';
import { theme } from '../../theme';

export default function EditProfileScreen({ navigation }) {
  const { user, token, logout, updateSession } = useAuth();

  // Direct profile edit (Name & Phone — no OTP)
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // OTP-verified email change
  const [emailFlowOpen, setEmailFlowOpen] = useState(false);
  const [currentEmailInput, setCurrentEmailInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpCode, setOtpCode] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [updatingEmail, setUpdatingEmail] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
  }, [user?.name, user?.phone]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleSaveProfile = async () => {
    if (savingProfile) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setProfileError('Full name is required.');
      return;
    }
    setProfileError('');
    setSavingProfile(true);
    try {
      const res = await updateProfileDetails(token, {
        name: trimmedName,
        phone: phone.trim(),
      });
      if (res?.user) {
        await updateSession(token, res.user);
      }
      Alert.alert('Saved', 'Your profile details have been updated.');
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        await logout();
        return;
      }
      setProfileError(err?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendEmailOtp = async () => {
    if (sendingOtp || resendCooldown > 0) return;
    const trimmed = currentEmailInput.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Enter your currently logged-in email address.');
      return;
    }
    setEmailError('');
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
      setEmailError(err?.message || 'Could not send verification code.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyAndUpdateEmail = async () => {
    if (updatingEmail) return;
    const code = otpCode.trim();
    const targetEmail = newEmail.trim().toLowerCase();

    if (!/^\d{6}$/.test(code)) {
      setEmailError('Enter the 6-digit verification code sent to your email.');
      return;
    }
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setEmailError('Enter a valid new email address.');
      return;
    }

    setEmailError('');
    setUpdatingEmail(true);
    try {
      const res = await verifyAccountChangeOtp(token, {
        code,
        newEmail: targetEmail,
      });
      if (res?.user) {
        await updateSession(res.token || token, res.user);
      }
      setEmailFlowOpen(false);
      setOtpSent(false);
      setCurrentEmailInput('');
      setOtpCode('');
      setNewEmail('');
      Alert.alert('Email Updated', `Your account email is now ${targetEmail}.`);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        await logout();
        return;
      }
      setEmailError(err?.message || 'Could not verify code or update email.');
    } finally {
      setUpdatingEmail(false);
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
            Edit Profile
          </AppText>
          <AppText size="xs" color="secondary">
            Update your name, phone, or verified email
          </AppText>
        </View>
      </View>

      {/* Direct Profile Details (No OTP) */}
      <AppCard style={styles.card}>
        <AppText size="sm" weight="bold" color="navy" style={styles.sectionTitle}>
          Personal Details
        </AppText>
        <AppTextInput
          label="Full Name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (profileError) setProfileError('');
          }}
          placeholder="Your full name"
        />
        <AppTextInput
          label="Phone Number"
          value={phone}
          onChangeText={(v) => {
            setPhone(v);
            if (profileError) setProfileError('');
          }}
          placeholder="+91 98765 43210"
          keyboardType="phone-pad"
          error={profileError}
        />
        <PrimaryButton
          title={savingProfile ? 'Saving...' : 'Save Changes'}
          onPress={handleSaveProfile}
          loading={savingProfile}
          disabled={savingProfile}
        />
      </AppCard>

      {/* Email Address (OTP Verified) */}
      <AppCard style={styles.card}>
        <View style={styles.emailHeaderRow}>
          <View style={styles.emailHeaderText}>
            <AppText size="sm" weight="bold" color="navy">
              Email Address
            </AppText>
            <AppText size="xs" color="secondary">
              {user?.email || 'Not set'}
            </AppText>
          </View>
          {!emailFlowOpen ? (
            <Pressable
              onPress={() => {
                setEmailFlowOpen(true);
                setEmailError('');
              }}
              style={styles.changePill}
            >
              <AppText size="xs" weight="semibold" color="brand">
                Change Email
              </AppText>
            </Pressable>
          ) : null}
        </View>

        {emailFlowOpen ? (
          <View style={styles.otpSection}>
            <AppText size="xs" color="secondary" style={styles.otpHint}>
              Enter your currently logged-in email address to receive a 6-digit verification OTP before changing your email.
            </AppText>

            <AppTextInput
              label="Current Logged-In Email"
              value={currentEmailInput}
              onChangeText={(v) => {
                setCurrentEmailInput(v);
                if (emailError) setEmailError('');
              }}
              placeholder="Enter your current email"
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!otpSent}
            />

            {!otpSent ? (
              <View style={styles.rowActions}>
                <SecondaryButton
                  title="Cancel"
                  onPress={() => {
                    setEmailFlowOpen(false);
                    setEmailError('');
                  }}
                  style={styles.flexBtn}
                />
                <PrimaryButton
                  title={sendingOtp ? 'Sending...' : 'Send OTP'}
                  onPress={handleSendEmailOtp}
                  loading={sendingOtp}
                  disabled={sendingOtp}
                  style={styles.flexBtn}
                />
              </View>
            ) : (
              <>
                <AppTextInput
                  label="6-Digit OTP Code"
                  value={otpCode}
                  onChangeText={(v) => {
                    setOtpCode(v);
                    if (emailError) setEmailError('');
                  }}
                  placeholder="123456"
                  keyboardType="number-pad"
                  maxLength={6}
                />
                <AppTextInput
                  label="New Email Address"
                  value={newEmail}
                  onChangeText={(v) => {
                    setNewEmail(v);
                    if (emailError) setEmailError('');
                  }}
                  placeholder="newemail@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  error={emailError}
                />

                <Pressable
                  onPress={handleSendEmailOtp}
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
                    title="Cancel"
                    onPress={() => {
                      setEmailFlowOpen(false);
                      setOtpSent(false);
                      setOtpCode('');
                      setNewEmail('');
                      setEmailError('');
                    }}
                    disabled={updatingEmail}
                    style={styles.flexBtn}
                  />
                  <PrimaryButton
                    title={updatingEmail ? 'Updating...' : 'Verify & Save'}
                    onPress={handleVerifyAndUpdateEmail}
                    loading={updatingEmail}
                    disabled={updatingEmail}
                    style={styles.flexBtn}
                  />
                </View>
              </>
            )}

            {!otpSent && emailError ? (
              <AppText size="xs" color="error" style={styles.inlineError}>
                {emailError}
              </AppText>
            ) : null}
          </View>
        ) : null}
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
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  emailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  emailHeaderText: {
    flex: 1,
    gap: 2,
  },
  changePill: {
    paddingHorizontal: theme.spacing.sm + 4,
    paddingVertical: 7,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
  },
  otpSection: {
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
  },
  otpHint: {
    marginBottom: theme.spacing.md,
    lineHeight: 18,
  },
  rowActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  resendRow: {
    alignSelf: 'flex-end',
    marginBottom: theme.spacing.md,
  },
  inlineError: {
    marginTop: theme.spacing.sm,
  },
});
