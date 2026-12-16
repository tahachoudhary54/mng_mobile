import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  EmptyState,
  LoadingIndicator,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminPlans } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminPlansScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setCatalog(null);
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadPlans = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (!catalog) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchAdminPlans(token);
        setCatalog(res);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load plan catalog. Please try again.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, catalog]
  );

  useFocusEffect(
    useCallback(() => {
      loadPlans();
    }, [loadPlans])
  );

  const plansList = catalog?.plansList || [];
  const subscribers = catalog?.subscribers || {};

  const CHANNEL_LABELS = {
    email: 'Email',
    inApp: 'In-App',
    whatsapp: 'WhatsApp',
  };

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadPlans({ isRefresh: true })}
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
            Plans & Subscriptions
          </AppText>
          <AppText size="xs" color="secondary">
            Manage plan pricing, limits, and entitlements
            {catalog ? ` · Rev ${catalog.revision}` : ''}
          </AppText>
        </View>
      </View>

      {loading && !catalog ? (
        <LoadingIndicator message="Loading plan catalog..." />
      ) : error && !catalog ? (
        <AppCard>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
            Unable to load plans
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadPlans()}
            style={styles.retryBtn}
          />
        </AppCard>
      ) : plansList.length === 0 ? (
        <EmptyState
          title="No plans found"
          description="No plan definitions were returned by the backend."
        />
      ) : (
        plansList.map((plan) => {
          const subCount = Number(subscribers[plan.id] || 0);
          return (
            <AppCard key={plan.id} style={styles.planCard}>
              <View style={styles.topRow}>
                <View>
                  <AppText size="lg" weight="bold" color="navy">
                    {plan.name}
                  </AppText>
                  <AppText size="xs" color="secondary">
                    {subCount} {subCount === 1 ? 'subscriber' : 'subscribers'}
                  </AppText>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    !plan.enabled && styles.disabledPill,
                  ]}
                >
                  <AppText
                    size="xs"
                    weight="semibold"
                    color={plan.enabled ? 'brand' : 'error'}
                  >
                    {plan.enabled ? 'Enabled' : 'Disabled'}
                  </AppText>
                </View>
              </View>

              <AppText size="xxl" weight="bold" color="primary" style={styles.price}>
                {plan.priceLabel}
              </AppText>

              <View style={styles.metaList}>
                {plan.durationValue ? (
                  <View style={styles.metaRow}>
                    <AppText size="xs" color="secondary">
                      Duration
                    </AppText>
                    <AppText size="xs" weight="medium" color="primary">
                      {plan.durationValue}{' '}
                      {plan.durationValue === 1
                        ? (plan.durationUnit || 'years').replace(/s$/, '')
                        : plan.durationUnit || 'years'}
                    </AppText>
                  </View>
                ) : null}
                <View style={styles.metaRow}>
                  <AppText size="xs" color="secondary">
                    Folder Limit
                  </AppText>
                  <AppText size="xs" weight="medium" color="primary">
                    {plan.folderCountLimit ?? 'Unlimited'}
                  </AppText>
                </View>
                <View style={styles.metaRow}>
                  <AppText size="xs" color="secondary">
                    Files / Folder
                  </AppText>
                  <AppText size="xs" weight="medium" color="primary">
                    {plan.folderFileLimit ?? 'Unlimited'}
                  </AppText>
                </View>
                <View style={styles.metaRow}>
                  <AppText size="xs" color="secondary">
                    Channels
                  </AppText>
                  <AppText size="xs" weight="medium" color="primary">
                    {plan.channelsAllowed
                      .map((ch) => CHANNEL_LABELS[ch] || ch)
                      .join(', ')}
                  </AppText>
                </View>
                <View style={styles.metaRow}>
                  <AppText size="xs" color="secondary">
                    Reminder Days
                  </AppText>
                  <AppText size="xs" weight="medium" color="primary">
                    {plan.reminderDaysAllowed.join(', ')}d
                  </AppText>
                </View>
              </View>

              <View style={styles.featuresList}>
                {plan.features.map((feat) => (
                  <View key={feat} style={styles.featureRow}>
                    <Ionicons
                      name="checkmark-circle"
                      size={15}
                      color={theme.colors.primaryBlue}
                    />
                    <AppText size="xs" color="primary" style={styles.featureText}>
                      {feat}
                    </AppText>
                  </View>
                ))}
              </View>

              <SecondaryButton
                title={`Edit ${plan.name}`}
                onPress={() =>
                  navigation.navigate('AdminEditPlan', {
                    planId: plan.id,
                    plansMap: catalog.plansMap,
                  })
                }
              />
            </AppCard>
          );
        })
      )}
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
  planCard: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.xs,
  },
  statusPill: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
  },
  disabledPill: {
    backgroundColor: theme.colors.errorLight,
  },
  price: {
    marginBottom: theme.spacing.md,
  },
  metaList: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  featuresList: {
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  featureText: {
    flex: 1,
  },
});

