import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  EmptyState,
  LoadingIndicator,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminInvoices } from '../../services/adminService';
import { theme } from '../../theme';

const STATUS_FILTERS = ['All', 'Paid', 'Pending', 'Failed'];
const PAGE_SIZE = 20;

export default function AdminInvoicesScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const hasLoadedRef = useRef(false);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    setInvoices([]);
    setSearchQuery('');
    setDebouncedQuery('');
    setStatusFilter('All');
    setVisibleCount(PAGE_SIZE);
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadInvoices = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else if (!hasLoadedRef.current) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchAdminInvoices(token, { q: debouncedQuery });
        if (seq !== requestSeqRef.current) return;
        setInvoices(result);
        hasLoadedRef.current = true;
        setVisibleCount(PAGE_SIZE);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load invoices. Please try again.');
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [token, debouncedQuery, logout]
  );

  useFocusEffect(
    useCallback(() => {
      loadInvoices();
    }, [loadInvoices])
  );

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesStatus =
        statusFilter === 'All' || inv.filterCategory === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      const haystack = [
        inv.invoiceNumber,
        inv.customerName,
        inv.customerEmail,
        inv.description,
        inv.planName,
        inv.statusLabel,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [invoices, statusFilter, searchQuery]);

  const displayedInvoices = useMemo(
    () => filteredInvoices.slice(0, visibleCount),
    [filteredInvoices, visibleCount]
  );

  const hasMore = displayedInvoices.length < filteredInvoices.length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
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
            Invoices & Payments
          </AppText>
          <AppText size="xs" color="secondary">
            Manage billing records and payment verification
          </AppText>
        </View>
        <Pressable
          onPress={() => navigation.navigate('AdminCreateInvoice')}
          style={styles.createBtn}
          accessibilityRole="button"
          accessibilityLabel="Create Invoice"
        >
          <Ionicons name="add" size={18} color={theme.colors.white} />
          <AppText size="xs" weight="semibold" color="inverse">
            Create
          </AppText>
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <AppTextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search invoice number, user, email..."
          containerStyle={styles.searchInput}
        />
        {searchQuery.length > 0 ? (
          <Pressable
            onPress={() => setSearchQuery('')}
            style={styles.clearBtn}
            accessibilityLabel="Clear search"
          >
            <Ionicons
              name="close-circle"
              size={18}
              color={theme.colors.secondaryText}
            />
          </Pressable>
        ) : null}
      </View>

      {/* Filter Chips */}
      <View style={styles.chipsRow}>
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f;
          return (
            <Pressable
              key={f}
              onPress={() => {
                setStatusFilter(f);
                setVisibleCount(PAGE_SIZE);
              }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <AppText
                size="xs"
                weight="medium"
                color={active ? 'inverse' : 'secondary'}
              >
                {f}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* List */}
      {loading && invoices.length === 0 ? (
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading invoices..." />
        </View>
      ) : error && invoices.length === 0 ? (
        <View style={styles.padded}>
          <AppCard>
            <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
              Unable to load invoices
            </AppText>
            <AppText size="xs" color="secondary" style={styles.errText}>
              {error}
            </AppText>
            <SecondaryButton
              title="Retry"
              onPress={() => loadInvoices()}
              style={styles.retryBtn}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={displayedInvoices}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadInvoices({ isRefresh: true })}
              tintColor={theme.colors.primaryBlue}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={debouncedQuery || statusFilter !== 'All' ? 'No matching invoices' : 'No invoices yet'}
              description={
                debouncedQuery || statusFilter !== 'All'
                  ? 'Try adjusting your search query or status filter.'
                  : 'Create a draft invoice or wait for customer plan requests.'
              }
            />
          }
          renderItem={({ item }) => {
            const isPaid = item.filterCategory === 'Paid';
            const isFailed = item.filterCategory === 'Failed';
            return (
              <Pressable
                onPress={() =>
                  navigation.navigate('AdminInvoiceDetails', { invoice: item })
                }
              >
                <AppCard style={styles.card}>
                  <View style={styles.topRow}>
                    <AppText
                      size="sm"
                      weight="semibold"
                      color="primary"
                      style={styles.invNum}
                      numberOfLines={1}
                    >
                      {item.customerName}
                      {item.customerEmail ? ` · ${item.customerEmail}` : ''}
                    </AppText>
                    <AppText size="sm" weight="bold" color="navy">
                      {item.amountLabel}
                    </AppText>
                  </View>

                  <AppText size="xs" color="secondary" numberOfLines={1}>
                    {item.invoiceNumber}
                  </AppText>

                  <View style={styles.bottomRow}>
                    <AppText size="xs" color="muted">
                      {item.invoiceDate || '—'}
                      {item.dueDate ? ` · Due ${item.dueDate}` : ''}
                    </AppText>
                    <View
                      style={[
                        styles.statusBadge,
                        isPaid
                          ? styles.paidBadge
                          : isFailed
                          ? styles.failedBadge
                          : styles.pendingBadge,
                      ]}
                    >
                      <AppText
                        size="xs"
                        weight="semibold"
                        color={isFailed ? 'error' : 'brand'}
                      >
                        {item.status.toUpperCase()} · {item.paymentStatus}
                      </AppText>
                    </View>
                  </View>
                </AppCard>
              </Pressable>
            );
          }}
          ListFooterComponent={
            hasMore ? (
              <SecondaryButton
                title={`Load More (${displayedInvoices.length}/${filteredInvoices.length})`}
                onPress={() => setVisibleCount((c) => c + PAGE_SIZE)}
                style={styles.loadMoreBtn}
              />
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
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
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primaryBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 8,
    borderRadius: theme.borderRadius.full,
  },
  searchWrap: {
    position: 'relative',
    paddingHorizontal: theme.layout.screenPadding,
    marginBottom: theme.spacing.sm,
  },
  searchInput: {
    marginBottom: 0,
  },
  clearBtn: {
    position: 'absolute',
    right: theme.layout.screenPadding + 12,
    top: 15,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.layout.screenPadding,
    marginBottom: theme.spacing.md,
  },
  chip: {
    height: 32,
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
  centerState: {
    flex: 1,
    justifyContent: 'center',
  },
  padded: {
    paddingHorizontal: theme.layout.screenPadding,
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
  listContent: {
    paddingHorizontal: theme.layout.screenPadding,
    paddingBottom: theme.spacing.xl,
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
    gap: theme.spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  paidBadge: {
    backgroundColor: theme.colors.lightBlue,
  },
  pendingBadge: {
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  failedBadge: {
    backgroundColor: theme.colors.errorLight,
  },
  loadMoreBtn: {
    marginTop: theme.spacing.xs,
  },
});

