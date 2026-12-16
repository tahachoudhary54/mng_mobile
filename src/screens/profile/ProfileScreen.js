import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCard, AppText, ScreenContainer } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { theme } from '../../theme';

function buildDisplayUser(authUser) {
  const fullName = authUser?.name || authUser?.fullName || 'MngWell User';
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : fullName.slice(0, 2).toUpperCase() || 'MW';
  const planId = authUser?.planId || 'free';
  return {
    fullName,
    initials,
    email: authUser?.email || '',
    phone: authUser?.phone || 'No phone added',
    currentPlanName: planId === 'premium' ? 'Premium' : 'Free',
    planExpiresAt: authUser?.planExpiresAt || null,
    createdAt: authUser?.createdAt || null,
  };
}

function SettingsRow({ label, icon, onPress, isLast = false, danger = false }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, !isLast && styles.rowDivider]}
    >
      <View style={styles.rowLeft}>
        <Ionicons
          name={icon}
          size={18}
          color={danger ? theme.colors.error : theme.colors.primaryBlue}
        />
        <AppText
          size="sm"
          weight="medium"
          color={danger ? 'error' : 'primary'}
        >
          {label}
        </AppText>
      </View>
      <Ionicons
        name="chevron-forward"
        size={16}
        color={theme.colors.secondaryText}
      />
    </Pressable>
  );
}

export default function ProfileScreen({ navigation }) {
  const { user: authUser, logout, refreshUser } = useAuth();
  const [user, setUser] = useState(() => buildDisplayUser(authUser));

  useEffect(() => {
    setUser(buildDisplayUser(authUser));
  }, [authUser]);

  useFocusEffect(
    useCallback(() => {
      refreshUser?.();
    }, [refreshUser])
  );

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out of MngWell?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: () => {
          logout();
        },
      },
    ]);
  };

  return (
    <ScreenContainer scrollable edges={['top']}>
      <AppText size="xl" weight="bold" color="navy" style={styles.pageTitle}>
        Profile
      </AppText>

      {/* User Info Card */}
      <AppCard style={styles.userCard}>
        <View style={styles.userTop}>
          <View style={styles.avatar}>
            <AppText size="lg" weight="bold" color="inverse">
              {user.initials}
            </AppText>
          </View>
          <View style={styles.userInfo}>
            <AppText size="md" weight="bold" color="navy">
              {user.fullName}
            </AppText>
            <AppText size="xs" color="secondary">
              {user.email}
            </AppText>
            <AppText size="xs" color="secondary">
              {user.phone}
            </AppText>
          </View>
        </View>
        <View style={styles.userMeta}>
          <View style={styles.planBadge}>
            <AppText size="xs" weight="semibold" color="brand">
              {user.currentPlanName} Plan
            </AppText>
          </View>
          {user.planExpiresAt ? (
            <AppText size="xs" color="muted">
              Valid until{' '}
              {new Date(user.planExpiresAt).toLocaleDateString('en-US', {
                month: 'short',
                day: '2-digit',
                year: 'numeric',
              })}
            </AppText>
          ) : user.createdAt ? (
            <AppText size="xs" color="muted">
              Member since {user.createdAt}
            </AppText>
          ) : null}
        </View>
      </AppCard>

      {/* Account */}
      <AppText size="xs" weight="semibold" color="secondary" style={styles.sectionLabel}>
        ACCOUNT
      </AppText>
      <AppCard padded={false} style={styles.sectionCard}>
        <SettingsRow
          label="Edit Profile"
          icon="person-outline"
          onPress={() =>
            navigation.navigate('EditProfile', {
              user,
              onSave: (updated) => setUser(updated),
            })
          }
        />
        <SettingsRow
          label="Change Password"
          icon="lock-closed-outline"
          isLast
          onPress={() => navigation.navigate('ChangePassword')}
        />
      </AppCard>

      {/* Preferences */}
      <AppText size="xs" weight="semibold" color="secondary" style={styles.sectionLabel}>
        PREFERENCES
      </AppText>
      <AppCard padded={false} style={styles.sectionCard}>
        <SettingsRow
          label="Notification Preferences"
          icon="notifications-outline"
          onPress={() => navigation.navigate('Notifications')}
        />
        <SettingsRow
          label="Reminder Preferences"
          icon="alarm-outline"
          isLast
          onPress={() =>
            navigation.navigate('Notifications', { screen: 'Reminders' })
          }
        />
      </AppCard>

      {/* Subscription */}
      <AppText size="xs" weight="semibold" color="secondary" style={styles.sectionLabel}>
        SUBSCRIPTION
      </AppText>
      <AppCard padded={false} style={styles.sectionCard}>
        <SettingsRow
          label="My Plan"
          icon="card-outline"
          onPress={() =>
            navigation.navigate('Plans', {
              currentPlanId: authUser?.planId || 'free',
            })
          }
        />
        <SettingsRow
          label="Billing History"
          icon="receipt-outline"
          isLast
          onPress={() => navigation.navigate('BillingHistory')}
        />
      </AppCard>

      {/* Support & Information */}
      <AppText size="xs" weight="semibold" color="secondary" style={styles.sectionLabel}>
        SUPPORT & INFORMATION
      </AppText>
      <AppCard padded={false} style={styles.sectionCard}>
        <SettingsRow
          label="Help & Support"
          icon="help-circle-outline"
          onPress={() => navigation.navigate('Support')}
        />
        <SettingsRow
          label="Privacy Policy"
          icon="shield-checkmark-outline"
          onPress={() =>
            navigation.navigate('InfoDocument', { pageKey: 'privacy' })
          }
        />
        <SettingsRow
          label="Terms & Conditions"
          icon="document-text-outline"
          onPress={() =>
            navigation.navigate('InfoDocument', { pageKey: 'terms' })
          }
        />
        <SettingsRow
          label="About MngWell"
          icon="information-circle-outline"
          isLast
          onPress={() =>
            navigation.navigate('InfoDocument', { pageKey: 'about' })
          }
        />
      </AppCard>

      {/* Account Actions */}
      <AppText size="xs" weight="semibold" color="secondary" style={styles.sectionLabel}>
        ACCOUNT ACTIONS
      </AppText>
      <AppCard padded={false} style={styles.sectionCard}>
        <SettingsRow
          label="Logout"
          icon="log-out-outline"
          danger
          isLast
          onPress={handleLogout}
        />
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pageTitle: {
    marginBottom: theme.spacing.md,
  },
  userCard: {
    marginBottom: theme.spacing.lg,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  userMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: theme.spacing.sm,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
  },
  planBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
  },
  sectionLabel: {
    marginBottom: theme.spacing.xs,
    marginLeft: 2,
  },
  sectionCard: {
    marginBottom: theme.spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 14,
  },
  rowDivider: {
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
});

