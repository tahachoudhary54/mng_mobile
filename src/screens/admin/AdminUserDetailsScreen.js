import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAdminUserDetails,
  updateAdminUserStatus,
} from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminUserDetailsScreen({ navigation, route }) {
  const { token, user: adminUser, logout } = useAuth();
  const { userId, initialUser = null, onStatusUpdated } = route.params;

  const [userDetails, setUserDetails] = useState(initialUser);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState(null);

  const loadDetails = useCallback(async () => {
    if (!token || !userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminUserDetails(token, userId);
      setUserDetails(res.user);
      setInvoices(res.invoices);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        logout?.();
        return;
      }
      setError(err?.message || 'Could not load user details.');
    } finally {
      setLoading(false);
    }
  }, [token, userId, logout]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleToggleStatus = () => {
    if (!userDetails || updatingStatus) return;
    if (String(adminUser?.id) === String(userDetails.id)) {
      Alert.alert('Action Not Allowed', 'You cannot change your own account status.');
      return;
    }

    const nextStatus =
      userDetails.status === 'suspended' ? 'active' : 'suspended';
    const actionLabel = nextStatus === 'suspended' ? 'Suspend' : 'Activate';

    Alert.alert(
      `${actionLabel} Account`,
      `Are you sure you want to ${actionLabel.toLowerCase()} ${userDetails.name} (${userDetails.email})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: actionLabel,
          style: nextStatus === 'suspended' ? 'destructive' : 'default',
          onPress: async () => {
            setUpdatingStatus(true);
            try {
              const updated = await updateAdminUserStatus(
                token,
                userDetails.id,
                nextStatus
              );
              const nextUser = updated
                ? { ...userDetails, status: updated.status }
                : { ...userDetails, status: nextStatus };
              setUserDetails(nextUser);
              onStatusUpdated?.(nextUser);
              Alert.alert(
                'Status Updated',
                `User account is now ${nextStatus}.`
              );
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Update Failed',
                err?.message || 'Could not update user status.'
              );
            } finally {
              setUpdatingStatus(false);
            }
          },
        },
      ]
    );
  };

  const isSuspended = userDetails?.status === 'suspended';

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
        <AppText
          size="lg"
          weight="bold"
          color="navy"
          style={styles.headerTitle}
          numberOfLines={1}
        >
          User Details
        </AppText>
      </View>

      {loading && !userDetails ? (
        <LoadingIndicator message="Loading user profile..." />
      ) : error && !userDetails ? (
        <AppCard>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
            Unable to load user
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={loadDetails}
            style={styles.retryBtn}
          />
        </AppCard>
      ) : userDetails ? (
        <>
          <AppCard style={styles.card}>
            <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
              Basic Information
            </AppText>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Name
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {userDetails.name}
              </AppText>
            </View>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Email
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {userDetails.email}
              </AppText>
            </View>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Account Status
              </AppText>
              <AppText
                size="sm"
                weight="semibold"
                color={isSuspended ? 'error' : 'brand'}
              >
                {isSuspended ? 'Suspended' : 'Active'}
              </AppText>
            </View>
          </AppCard>

          <AppCard style={styles.card}>
            <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
              Subscription & Usage
            </AppText>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Current Plan
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {userDetails.planId === 'premium' ? 'Premium Plan' : 'Free Plan'}
              </AppText>
            </View>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Documents
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {userDetails.documentCount}
              </AppText>
            </View>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Folders
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {userDetails.folderCount}
              </AppText>
            </View>
          </AppCard>

          <AppCard style={styles.card}>
            <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
              Registration
            </AppText>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Registered On
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {userDetails.createdAt || '—'}
              </AppText>
            </View>
            {userDetails.updatedAt ? (
              <View style={styles.infoRow}>
                <AppText size="sm" color="secondary">
                  Last Updated
                </AppText>
                <AppText size="sm" weight="medium" color="primary">
                  {userDetails.updatedAt}
                </AppText>
              </View>
            ) : null}
          </AppCard>

          {invoices.length > 0 ? (
            <AppCard style={styles.card}>
              <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
                Recent Invoices ({invoices.length})
              </AppText>
              {invoices.slice(0, 5).map((inv) => (
                <View key={inv.id} style={styles.invRow}>
                  <View>
                    <AppText size="sm" weight="medium" color="primary">
                      {inv.invoiceNumber}
                    </AppText>
                    <AppText size="xs" color="secondary">
                      {inv.status}
                      {inv.date ? ` · ${inv.date}` : ''}
                    </AppText>
                  </View>
                  <AppText size="sm" weight="bold" color="navy">
                    {inv.amountLabel}
                  </AppText>
                </View>
              ))}
            </AppCard>
          ) : null}

          {String(adminUser?.id) !== String(userDetails.id) ? (
            isSuspended ? (
              <PrimaryButton
                title={updatingStatus ? 'Activating...' : 'Activate Account'}
                onPress={handleToggleStatus}
                disabled={updatingStatus}
              />
            ) : (
              <SecondaryButton
                title={updatingStatus ? 'Suspending...' : 'Suspend Account'}
                onPress={handleToggleStatus}
                disabled={updatingStatus}
                style={styles.suspendBtn}
              />
            )
          ) : null}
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
  headerTitle: {
    flex: 1,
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
  invRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
  },
  suspendBtn: {
    borderColor: theme.colors.error,
  },
});

