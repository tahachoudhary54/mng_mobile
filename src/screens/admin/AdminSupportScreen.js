import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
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
import { fetchAdminSupport } from '../../services/adminService';
import { theme } from '../../theme';

const STATUS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
];

export default function AdminSupportScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setTickets([]);
    setSearchQuery('');
    setDebouncedQuery('');
    setStatusFilter('');
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadTickets = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (tickets.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchAdminSupport(token, {
          q: debouncedQuery,
          status: statusFilter,
        });
        setTickets(res);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load support requests.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, debouncedQuery, statusFilter, logout, tickets.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadTickets();
    }, [loadTickets])
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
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
            Support & Contact
          </AppText>
          <AppText size="xs" color="secondary">
            Review and update user support requests
          </AppText>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <AppTextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by subject, name, or email..."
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsRow}
      >
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.key;
          return (
            <Pressable
              key={f.label}
              onPress={() => setStatusFilter(f.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <AppText
                size="xs"
                weight="medium"
                color={active ? 'inverse' : 'secondary'}
              >
                {f.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading && tickets.length === 0 ? (
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading support requests..." />
        </View>
      ) : error && tickets.length === 0 ? (
        <View style={styles.padded}>
          <AppCard>
            <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
              Unable to load support requests
            </AppText>
            <AppText size="xs" color="secondary" style={styles.errText}>
              {error}
            </AppText>
            <SecondaryButton
              title="Retry"
              onPress={() => loadTickets()}
              style={styles.retryBtn}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadTickets({ isRefresh: true })}
              tintColor={theme.colors.primaryBlue}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={
                debouncedQuery || statusFilter
                  ? 'No matching requests'
                  : 'No support requests'
              }
              description="User contact and support inquiries will appear here."
            />
          }
          renderItem={({ item }) => {
            const isResolved = item.status === 'resolved';
            return (
              <Pressable
                onPress={() =>
                  navigation.navigate('AdminSupportDetails', { ticket: item })
                }
              >
                <AppCard style={styles.card}>
                  <View style={styles.topRow}>
                    <AppText
                      size="md"
                      weight="semibold"
                      color="primary"
                      style={styles.subject}
                      numberOfLines={1}
                    >
                      {item.subject}
                    </AppText>
                    <View
                      style={[
                        styles.statusBadge,
                        isResolved ? styles.resolvedBadge : styles.openBadge,
                      ]}
                    >
                      <AppText
                        size="xs"
                        weight="semibold"
                        color={isResolved ? 'brand' : 'navy'}
                      >
                        {item.statusLabel}
                      </AppText>
                    </View>
                  </View>
                  <AppText size="xs" color="secondary" numberOfLines={1}>
                    {item.name} · {item.email}
                  </AppText>
                  <AppText size="xs" color="muted" style={styles.meta}>
                    {item.createdAt}
                    {item.internalNotes.length > 0
                      ? ` · ${item.internalNotes.length} internal note(s)`
                      : ''}
                  </AppText>
                </AppCard>
              </Pressable>
            );
          }}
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
  chipsScroll: {
    flexGrow: 0,
    marginBottom: theme.spacing.md,
  },
  chipsRow: {
    gap: theme.spacing.xs,
    paddingHorizontal: theme.layout.screenPadding,
    alignItems: 'center',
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
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: 4,
  },
  subject: {
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  resolvedBadge: {
    backgroundColor: theme.colors.lightBlue,
  },
  openBadge: {
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  meta: {
    marginTop: 4,
  },
});

