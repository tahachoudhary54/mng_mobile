import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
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
import { updateAdminProfile } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminEditProfileScreen({ navigation, route }) {
  const { token, logout, refreshUser } = useAuth();
  const { settings } = route.params;

  const [name, setName] = useState(settings?.profile?.name || '');
  const [emailAlerts, setEmailAlerts] = useState(
    Boolean(settings?.preferences?.email ?? true)
  );
  const [inAppAlerts, setInAppAlerts] = useState(
    Boolean(settings?.preferences?.inApp ?? true)
  );
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState('');

  const handleSave = async () => {
    if (!token || saving) return;
    if (!name.trim()) {
      setNameError('Name cannot be empty.');
      return;
    }

    setNameError('');
    setSaving(true);
    try {
      await updateAdminProfile(token, {
        name: name.trim().slice(0, 120),
        preferences: {
          email: emailAlerts,
          inApp: inAppAlerts,
        },
      });
      await refreshUser?.();
      Alert.alert('Profile Updated', 'Administrator profile and preferences saved.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        logout?.();
        return;
      }
      Alert.alert(
        'Update Failed',
        err?.message || 'Could not update profile settings.'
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
          Edit Admin Profile
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppTextInput
          label="Administrator Name"
          value={name}
          maxLength={120}
          onChangeText={(t) => {
            setName(t);
            if (nameError) setNameError('');
          }}
          error={nameError}
        />

        <AppText size="xs" color="muted" style={styles.emailNote}>
          Email: {settings?.profile?.email} (cannot be changed here)
        </AppText>
      </AppCard>

      <AppCard style={styles.card} padded={false}>
        <View style={[styles.switchRow, styles.rowDivider]}>
          <View style={styles.switchInfo}>
            <AppText size="sm" weight="medium" color="primary">
              Email Alerts
            </AppText>
            <AppText size="xs" color="secondary">
              Receive admin notifications via email
            </AppText>
          </View>
          <Switch
            value={emailAlerts}
            onValueChange={setEmailAlerts}
            trackColor={{ false: theme.colors.border, true: theme.colors.primaryBlue }}
          />
        </View>
        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <AppText size="sm" weight="medium" color="primary">
              In-App Alerts
            </AppText>
            <AppText size="xs" color="secondary">
              Show notifications inside Admin Console
            </AppText>
          </View>
          <Switch
            value={inAppAlerts}
            onValueChange={setInAppAlerts}
            trackColor={{ false: theme.colors.border, true: theme.colors.primaryBlue }}
          />
        </View>
      </AppCard>

      <View style={styles.actions}>
        <SecondaryButton
          title="Cancel"
          onPress={() => navigation.goBack()}
          style={styles.halfBtn}
        />
        <PrimaryButton
          title={saving ? 'Saving...' : 'Save Changes'}
          onPress={handleSave}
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
  card: {
    marginBottom: theme.spacing.md,
  },
  emailNote: {
    marginTop: -theme.spacing.xs,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  rowDivider: {
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  switchInfo: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
});

