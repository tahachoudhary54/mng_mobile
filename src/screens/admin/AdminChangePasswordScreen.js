import React, { useState } from 'react';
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
import { changeAdminPassword } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminChangePasswordScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const next = {};
    if (!currentPassword) {
      next.currentPassword = 'Enter your current password.';
    }
    if (!newPassword || newPassword.length < 8) {
      next.newPassword = 'New password must be at least 8 characters.';
    }
    if (confirmPassword !== newPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (!token || saving || !validate()) return;

    setSaving(true);
    try {
      const res = await changeAdminPassword(token, {
        currentPassword,
        newPassword,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      Alert.alert(
        'Password Changed',
        res?.message || 'Password changed. Sign in again with the new password.',
        [
          {
            text: 'Sign In Again',
            onPress: () => logout?.(),
          },
        ]
      );
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        logout?.();
        return;
      }
      Alert.alert(
        'Password Update Failed',
        err?.message || 'Could not change password.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer scrollable edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.deepNavy} />
        </Pressable>
        <AppText size="lg" weight="bold" color="navy">
          Change Password
        </AppText>
      </View>

      <AppCard style={styles.noticeCard}>
        <AppText size="xs" color="navy">
          Changing your administrator password invalidates all active sessions and requires signing in again.
        </AppText>
      </AppCard>

      <AppCard style={styles.card}>
        <AppTextInput
          label="Current Password"
          value={currentPassword}
          onChangeText={(t) => {
            setCurrentPassword(t);
            if (errors.currentPassword) {
              setErrors((p) => ({ ...p, currentPassword: null }));
            }
          }}
          secureTextEntry
          error={errors.currentPassword}
        />

        <AppTextInput
          label="New Password (min 8 characters)"
          value={newPassword}
          onChangeText={(t) => {
            setNewPassword(t);
            if (errors.newPassword) {
              setErrors((p) => ({ ...p, newPassword: null }));
            }
          }}
          secureTextEntry
          error={errors.newPassword}
        />

        <AppTextInput
          label="Confirm New Password"
          value={confirmPassword}
          onChangeText={(t) => {
            setConfirmPassword(t);
            if (errors.confirmPassword) {
              setErrors((p) => ({ ...p, confirmPassword: null }));
            }
          }}
          secureTextEntry
          error={errors.confirmPassword}
        />
      </AppCard>

      <View style={styles.actions}>
        <SecondaryButton
          title="Cancel"
          onPress={() => navigation.goBack()}
          style={styles.halfBtn}
        />
        <PrimaryButton
          title={saving ? 'Saving...' : 'Save'}
          onPress={handleSubmit}
          loading={saving}
          disabled={saving}
          style={styles.halfBtn}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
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
  noticeCard: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  inputWrap: {
    position: 'relative',
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    top: 37,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
});

