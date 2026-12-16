import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  LoadingIndicator,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminSettings } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminSettingsScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setSettings(null);
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadSettings = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (!settings) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchAdminSettings(token);
        setSettings(res);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load admin settings.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, settings]
  );

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  const handleLogout = () => {
    if (loggingOut) return;
    Alert.alert('Admin Sign Out', 'Sign out of the MngWell Admin Panel?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            await logout();
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  return (
    <ScreenContainer
      scrollable
      edges={['top', 'bottom']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadSettings({ isRefresh: true })}
          tintColor={theme.colors.primaryBlue}
        />
      }
    >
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
            Admin Settings
          </AppText>
          <AppText size="xs" color="secondary">
            Profile, security, and permissions
          </AppText>
        </View>
      </View>

      {loading && !settings ? (
        <LoadingIndicator message="Loading admin settings..." />
      ) : error && !settings ? (
        <AppCard>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
            Unable to load settings
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadSettings()}
            style={styles.retryBtn}
          />
        </AppCard>
      ) : settings ? (
        <>
          <AppCard style={styles.card}>
            <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
              Administrator Profile
            </AppText>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Name
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {settings.profile.name}
              </AppText>
            </View>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Email
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {settings.profile.email}
              </AppText>
            </View>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Email Alerts
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {settings.preferences.email ? 'Enabled' : 'Disabled'}
              </AppText>
            </View>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                In-App Alerts
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {settings.preferences.inApp ? 'Enabled' : 'Disabled'}
              </AppText>
            </View>
          </AppCard>

          <AppCard style={styles.card} padded={false}>
            <Pressable
              onPress={() =>
                navigation.navigate('AdminEditProfile', { settings })
              }
              style={[styles.actionRow, styles.rowDivider]}
            >
              <View style={styles.actionLeft}>
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={theme.colors.primaryBlue}
                />
                <AppText size="sm" weight="medium" color="primary">
                  Edit Profile & Alert Preferences
                </AppText>
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.secondaryText}
              />
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate('AdminChangePassword')}
              style={styles.actionRow}
            >
              <View style={styles.actionLeft}>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={theme.colors.primaryBlue}
                />
                <AppText size="sm" weight="medium" color="primary">
                  Change Password
                </AppText>
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.secondaryText}
              />
            </Pressable>
          </AppCard>

          {settings.permissions?.length > 0 ? (
            <AppCard style={styles.card}>
              <AppText size="sm" weight="bold" color="navy" style={styles.sectionTitle}>
                Assigned Permissions (Read-Only)
              </AppText>
              <View style={styles.permsWrap}>
                {settings.permissions.map((perm) => (
                  <View key={perm} style={styles.permPill}>
                    <AppText size="xs" weight="medium" color="navy">
                      {perm}
                    </AppText>
                  </View>
                ))}
              </View>
            </AppCard>
          ) : null}

          <SecondaryButton
            title={loggingOut ? 'Signing Out...' : 'Sign Out'}
            onPress={handleLogout}
            disabled={loggingOut}
            style={styles.logoutBtn}
          />
        </>
      ) : null}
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
  headerText: {
    flex: 1,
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
  errTitle: {
    marginBottom: 4,
  },
  errText: {
    marginBottom: theme.spacing.sm,
  },
  retryBtn: {
    height: 36,
    alignSelf: 'flex-start',
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  rowDivider: {
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  permsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  permPill: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.full,
  },
  logoutBtn: {
    borderColor: theme.colors.error,
    marginBottom: theme.spacing.lg,
  },
});

