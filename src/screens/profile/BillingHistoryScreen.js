import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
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
import { INVOICE_FILTERS } from '../../constants/billingConfig';
import { fetchInvoices } from '../../services/plansService';
import { theme } from '../../theme';

export default function BillingHistoryScreen({ navigation }) {
  const { token, user, logout } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setInvoices([]);
    setSelectedFilter('All');
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadInvoices = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (invoices.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchInvoices(token, user);
        setInvoices(result);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(
          err?.message || 'Could not load billing history right now. Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, user, logout, invoices.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadInvoices();
    }, [loadInvoices])
  );

  const filteredInvoices = useMemo(() => {
    if (selectedFilter === 'All') return invoices;
    return invoices.filter((inv) => inv.filterCategory === selectedFilter);
  }, [invoices, selectedFilter]);

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadInvoices({ isRefresh: true })}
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
            Billing History
          </AppText>
          <AppText size="xs" color="secondary">
            View your past transactions and invoices
          </AppText>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsRow}
      >
        {INVOICE_FILTERS.map((filter) => {
          const active = selectedFilter === filter;
          return (
            <Pressable
              key={filter}
              onPress={() => setSelectedFilter(filter)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <AppText
                size="xs"
                weight="medium"
                color={active ? 'inverse' : 'secondary'}
              >
                {filter}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <LoadingIndicator message="Loading invoices..." />
      ) : error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errorTitle}>
            Unable to load billing history
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errorText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadInvoices()}
            style={styles.retryButton}
          />
        </AppCard>
      ) : filteredInvoices.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="No invoices match your current account or selected filter."
        />
      ) : (
        filteredInvoices.map((inv) => (
          <Pressable
            key={inv.id}
            onPress={() => navigation.navigate('InvoiceDetails', { invoice: inv })}
          >
            <AppCard style={styles.card}>
              <View style={styles.topRow}>
                <AppText size="sm" weight="semibold" color="primary" style={styles.invNum}>
                  {inv.invoiceNumber}
                </AppText>
                <AppText size="sm" weight="bold" color="navy">
                  {inv.amount}
                </AppText>
              </View>
              <AppText size="xs" color="secondary">
                {inv.planName}
                {inv.date ? ` · ${inv.date}` : ''}
              </AppText>
              <View style={styles.bottomRow}>
                <AppText size="xs" color="muted">
                  {inv.paymentMethod}
                </AppText>
                <View style={styles.statusBadge}>
                  <AppText size="xs" weight="semibold" color="brand">
                    {inv.statusLabel}
                  </AppText>
                </View>
              </View>
            </AppCard>
          </Pressable>
        ))
      )}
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
  chipsScroll: {
    flexGrow: 0,
    marginBottom: theme.spacing.md,
  },
  chipsRow: {
    gap: theme.spacing.xs,
    alignItems: 'center',
  },
  chip: {
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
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
    marginBottom: theme.spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
    gap: theme.spacing.sm,
  },
  invNum: {
    flex: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
  },
  statusBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
});
