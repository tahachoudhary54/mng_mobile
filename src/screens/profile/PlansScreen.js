import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  EmptyState,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchPlans } from '../../services/plansService';
import { theme } from '../../theme';

export default function PlansScreen({ navigation, route }) {
  const { token, user, logout } = useAuth();
  const currentPlanId = user?.planId || route.params?.currentPlanId || 'free';
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadPlans = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (isRefresh) {
        setRefreshing(true);
      } else if (plans.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchPlans(token);
        setPlans(result);
      } catch (err) {
        if (err?.status === 401) {
          logout?.();
          return;
        }
        setError(
          err?.message || 'Could not load MngWell plans right now. Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, plans.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadPlans();
    }, [loadPlans])
  );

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
            MngWell Plans
          </AppText>
          <AppText size="xs" color="secondary">
            Explore your current plan and available options
          </AppText>
        </View>
      </View>

      {loading ? (
        <LoadingIndicator message="Loading plans..." />
      ) : error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errorTitle}>
            Unable to load plans
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errorText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadPlans()}
            style={styles.retryButton}
          />
        </AppCard>
      ) : plans.length === 0 ? (
        <EmptyState
          title="No plans available"
          description="Plans could not be found right now."
        />
      ) : (
        plans.map((plan) => {
          const isCurrent = plan.id === currentPlanId;
          return (
            <AppCard
              key={plan.id}
              style={[styles.card, isCurrent && styles.currentCard]}
            >
              <View style={styles.topRow}>
                <AppText size="lg" weight="bold" color="navy">
                  {plan.name}
                </AppText>
                {isCurrent ? (
                  <View style={styles.currentBadge}>
                    <AppText size="xs" weight="semibold" color="inverse">
                      Current Plan
                    </AppText>
                  </View>
                ) : null}
              </View>

              <View style={styles.priceRow}>
                <AppText size="xxl" weight="bold" color="primary">
                  {plan.priceLabel}
                </AppText>
                <AppText size="xs" color="secondary">
                  {' '}
                  / {plan.billingPeriod}
                </AppText>
              </View>

              <AppText size="xs" color="secondary" style={styles.meta}>
                {plan.storageSummary}
              </AppText>

              <View style={styles.featuresList}>
                {plan.features.map((feat) => (
                  <View key={feat} style={styles.featureRow}>
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color={theme.colors.primaryBlue}
                    />
                    <AppText size="sm" color="primary" style={styles.featureText}>
                      {feat}
                    </AppText>
                  </View>
                ))}
              </View>

              {isCurrent || (currentPlanId === 'premium' && plan.id === 'free') ? (
                <SecondaryButton
                  title={
                    isCurrent
                      ? 'View Plan Details'
                      : 'Included in Premium'
                  }
                  onPress={() =>
                    navigation.navigate('PlanDetails', {
                      plan,
                      plans,
                      currentPlanId,
                    })
                  }
                />
              ) : (
                <PrimaryButton
                  title={`Select ${plan.name}`}
                  onPress={() =>
                    navigation.navigate('PlanDetails', {
                      plan,
                      plans,
                      currentPlanId,
                    })
                  }
                />
              )}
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
  errorCard: {
    marginBottom: theme.spacing.md,
  },
  errorTitle: {
    marginBottom: 4,
  },
  errorText: {
    marginBottom: theme.spacing.sm,
  },
  retryButton: {
    height: 36,
    alignSelf: 'flex-start',
  },
  card: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.lg,
  },
  currentCard: {
    borderColor: theme.colors.primaryBlue,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.xs,
  },
  currentBadge: {
    backgroundColor: theme.colors.primaryBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  meta: {
    marginBottom: theme.spacing.md,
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
