import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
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
import { fetchAdminUsers } from '../../services/adminService';
import { theme } from '../../theme';

const STATUS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'suspended', label: 'Suspended' },
];

const PAGE_LIMIT = 20;

export default function AdminUsersScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setUsers([]);
    setTotal(0);
    setPage(1);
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

  const loadUsers = useCallback(
    async ({ targetPage = 1, isRefresh = false, append = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchAdminUsers(token, {
          q: debouncedQuery,
          status: statusFilter,
          page: targetPage,
          limit: PAGE_LIMIT,
        });

        setPage(res.page);
        setTotal(res.total);
        setUsers((prev) => (append ? [...prev, ...res.users] : res.users));
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load users. Please try again.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [token, debouncedQuery, statusFilter, logout]
  );

  useEffect(() => {
    loadUsers({ targetPage: 1 });
  }, [loadUsers]);

  const handleUserStatusUpdated = (updatedUser) => {
    if (!updatedUser) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? { ...u, status: updatedUser.status } : u))
    );
  };

  const hasMore = users.length < total;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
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
            User Management
          </AppText>
          <AppText size="xs" color="secondary">
            Browse, search, and manage user accounts ({total})
          </AppText>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <AppTextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by name or email..."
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

      {/* Status Filter Chips */}
      <View style={styles.chipsRow}>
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
      </View>

      {/* Content */}
      {loading && users.length === 0 ? (
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading user accounts..." />
        </View>
      ) : error && users.length === 0 ? (
        <View style={styles.padded}>
          <AppCard>
            <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
              Unable to load users
            </AppText>
            <AppText size="xs" color="secondary" style={styles.errText}>
              {error}
            </AppText>
            <SecondaryButton
              title="Retry"
              onPress={() => loadUsers({ targetPage: 1 })}
              style={styles.retryBtn}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadUsers({ targetPage: 1, isRefresh: true })}
              tintColor={theme.colors.primaryBlue}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={debouncedQuery || statusFilter ? 'No matching users' : 'No users found'}
              description={
                debouncedQuery || statusFilter
                  ? 'Try adjusting your search query or status filter.'
                  : 'Registered user accounts will appear here.'
              }
            />
          }
          renderItem={({ item }) => {
            const isSuspended = item.status === 'suspended';
            return (
              <Pressable
                onPress={() =>
                  navigation.navigate('AdminUserDetails', {
                    userId: item.id,
                    initialUser: item,
                    onStatusUpdated: handleUserStatusUpdated,
                  })
                }
              >
                <AppCard style={styles.userCard}>
                  <View style={styles.userRow}>
                    <View style={styles.avatar}>
                      <AppText size="sm" weight="bold" color="inverse">
                        {item.initials}
                      </AppText>
                    </View>
                    <View style={styles.userInfo}>
                      <View style={styles.nameRow}>
                        <AppText
                          size="md"
                          weight="semibold"
                          color="primary"
                          style={styles.userName}
                          numberOfLines={1}
                        >
                          {item.name}
                        </AppText>
                        <View
                          style={[
                            styles.statusBadge,
                            isSuspended ? styles.suspendedBadge : styles.activeBadge,
                          ]}
                        >
                          <AppText
                            size="xs"
                            weight="semibold"
                            color={isSuspended ? 'error' : 'brand'}
                          >
                            {isSuspended ? 'Suspended' : 'Active'}
                          </AppText>
                        </View>
                      </View>
                      <AppText size="xs" color="secondary" numberOfLines={1}>
                        {item.email}
                      </AppText>
                      <AppText size="xs" color="muted" style={styles.metaLine}>
                        {item.planId === 'premium' ? 'Premium' : 'Free'} plan ·{' '}
                        {item.documentCount} docs
                        {item.createdAt ? ` · Joined ${item.createdAt}` : ''}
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
                title={loadingMore ? 'Loading...' : `Load More (${users.length}/${total})`}
                onPress={() => loadUsers({ targetPage: page + 1, append: true })}
                disabled={loadingMore}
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
  userCard: {
    marginBottom: theme.spacing.sm,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  userName: {
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  activeBadge: {
    backgroundColor: theme.colors.lightBlue,
  },
  suspendedBadge: {
    backgroundColor: theme.colors.errorLight,
  },
  metaLine: {
    marginTop: 2,
  },
  loadMoreBtn: {
    marginTop: theme.spacing.xs,
  },
});

