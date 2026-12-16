import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  LoadingIndicator,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAdminOverview,
  searchAdminRecords,
} from '../../services/adminService';
import { theme } from '../../theme';

const OVERVIEW_MODULES = [
  { key: 'plans', title: 'Plans', subtitle: 'Pricing & limits', icon: 'shield-checkmark-outline', screen: 'AdminPlans' },
  { key: 'guides', title: 'Renewal Guides', subtitle: 'Checklists & links', icon: 'book-outline', screen: 'AdminGuides' },
  { key: 'announcements', title: 'Announcements', subtitle: 'User broadcasts', icon: 'megaphone-outline', screen: 'AdminAnnouncements' },
  { key: 'whatsapp', title: 'WhatsApp', subtitle: 'Session & logs', icon: 'logo-whatsapp', screen: 'AdminWhatsApp' },
];

const SEARCH_TYPE_META = {
  user: { label: 'User', icon: 'person-outline', module: 'User Management' },
  invoice: { label: 'Invoice', icon: 'receipt-outline', module: 'Invoices & Payments' },
  guide: { label: 'Guide', icon: 'book-outline', module: 'Renewal Guidance' },
  support: { label: 'Support', icon: 'help-buoy-outline', module: 'Support & Contact' },
  module: { label: 'Section', icon: 'apps-outline', module: 'Admin Module' },
};

const ALL_ADMIN_QUICK_LINKS = [
  { id: 'users', title: 'User Management', subtitle: 'View, search & manage users', screen: 'AdminUsers' },
  { id: 'invoices', title: 'Invoices & Payments', subtitle: 'Billing & payment status', screen: 'AdminInvoices' },
  { id: 'plans', title: 'Plans & Subscriptions', subtitle: 'Pricing, duration & limits', screen: 'AdminPlans' },
  { id: 'guides', title: 'Renewal Guidance', subtitle: 'Checklists & official links', screen: 'AdminGuides' },
  { id: 'announcements', title: 'Announcements', subtitle: 'Broadcasts to users', screen: 'AdminAnnouncements' },
  { id: 'whatsapp', title: 'WhatsApp Management', subtitle: 'Session, QR & reminder logs', screen: 'AdminWhatsApp' },
  { id: 'support', title: 'Support & Contact', subtitle: 'User tickets & replies', screen: 'AdminSupport' },
  { id: 'activity', title: 'Activity Logs', subtitle: 'Admin audit history', screen: 'AdminActivityLogs' },
  { id: 'settings', title: 'Admin Settings', subtitle: 'Profile & password', screen: 'AdminSettings' },
];

export default function AdminHomeScreen({ navigation }) {
  const { user, token, logout } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);

  // Clear all admin data when token changes or clears.
  useEffect(() => {
    setOverview(null);
    setError(null);
    setSearchQuery('');
    setSearchResults([]);
    setSearchError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadOverview = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchAdminOverview(token);
        setOverview(result);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(
          err?.message || 'Could not load admin overview. Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout]
  );

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Debounced global admin search (minimum 2 characters per backend).
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearchError(null);
      setSearching(false);
      return undefined;
    }

    let cancelled = false;
    setSearching(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const results = await searchAdminRecords(token, trimmed);
        if (!cancelled) {
          setSearchResults(results);
        }
      } catch (err) {
        if (cancelled) return;
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setSearchError(err?.message || 'Search failed. Please try again.');
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, token, logout]);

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

  const handleComingSoon = (moduleName) => {
    Alert.alert(
      moduleName,
      `${moduleName} will be available in an upcoming Admin phase.`
    );
  };

  const metrics = overview?.metrics;
  const recentActivity = overview?.recentActivity || [];
  const trimmedSearch = searchQuery.trim();
  const matchingQuickLinks = trimmedSearch.length > 0
    ? ALL_ADMIN_QUICK_LINKS.filter(
        (m) =>
          m.title.toLowerCase().includes(trimmedSearch.toLowerCase()) ||
          m.subtitle.toLowerCase().includes(trimmedSearch.toLowerCase())
      ).slice(0, 3)
    : [];

  const userMetrics = metrics
    ? [
        { label: 'Total Users', value: String(metrics.totalUsers) },
        { label: 'Active Users', value: String(metrics.activeUsers) },
        { label: 'Suspended', value: String(metrics.suspendedUsers) },
        { label: 'Free Plan', value: String(metrics.freeUsers) },
        { label: 'Premium Plan', value: String(metrics.premiumUsers) },
        { label: 'Active Subs', value: String(metrics.activeSubscriptions) },
      ]
    : [];

  const paymentMetrics = metrics
    ? [
        { label: 'Collected', value: metrics.collectedRevenueLabel, highlight: true },
        { label: 'Total Invoices', value: String(metrics.totalInvoices) },
        { label: 'Pending', value: String(metrics.pendingPayments) },
      ]
    : [];

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadOverview({ isRefresh: true })}
            tintColor={theme.colors.primaryBlue}
          />
        ),
      }}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <View style={styles.adminBadge}>
            <Ionicons
              name="shield-checkmark"
              size={13}
              color={theme.colors.primaryBlue}
            />
            <AppText size="xs" weight="semibold" color="brand">
              Admin Console
            </AppText>
          </View>
          <AppText size="xl" weight="bold" color="navy">
            MngWell Admin Panel
          </AppText>
          <AppText size="xs" color="secondary">
            Signed in as {user?.name || 'Administrator'}
          </AppText>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => navigation.navigate('AdminSettings')}
            style={styles.iconBtn}
            accessibilityRole="button"
            accessibilityLabel="Admin Settings"
          >
            <Ionicons
              name="settings-outline"
              size={19}
              color={theme.colors.deepNavy}
            />
          </Pressable>
          <Pressable
            onPress={handleLogout}
            disabled={loggingOut}
            style={styles.iconBtn}
            accessibilityRole="button"
            accessibilityLabel="Sign Out"
          >
            <Ionicons
              name="log-out-outline"
              size={19}
              color={theme.colors.error}
            />
          </Pressable>
        </View>
      </View>

      {/* Global Search + Floating Suggestions */}
      <View style={styles.searchWrap}>
        <View style={styles.searchInputRow}>
          <AppTextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Search users, invoices, guides, support..."
            containerStyle={styles.searchInput}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setSearchFocused(false);
              }}
              style={styles.clearSearchBtn}
              hitSlop={8}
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

        {searchFocused && trimmedSearch.length >= 1 ? (
          <View style={styles.searchResultsCard}>
            <View style={styles.searchHeaderBar}>
              <AppText size="xs" weight="semibold" color="secondary">
                Search Suggestions
              </AppText>
              <AppText size="xs" color="muted">
                {searching
                  ? 'Searching...'
                  : `${matchingQuickLinks.length + searchResults.length} results`}
              </AppText>
            </View>

            {searching && matchingQuickLinks.length === 0 ? (
              <View style={styles.searchLoadingRow}>
                <ActivityIndicator size="small" color={theme.colors.primaryBlue} />
                <AppText size="xs" color="secondary">
                  Searching platform records...
                </AppText>
              </View>
            ) : searchError && matchingQuickLinks.length === 0 ? (
              <View style={styles.searchEmptyRow}>
                <AppText size="xs" color="error">
                  {searchError}
                </AppText>
              </View>
            ) : matchingQuickLinks.length === 0 && searchResults.length === 0 ? (
              <View style={styles.searchEmptyRow}>
                <AppText size="xs" color="secondary">
                  {trimmedSearch.length < 2
                    ? 'Type at least 2 characters to search users, invoices & tickets.'
                    : `No matching records found for “${trimmedSearch}”.`}
                </AppText>
              </View>
            ) : (
              <>
                {matchingQuickLinks.map((mod) => (
                  <Pressable
                    key={`mod-${mod.id}`}
                    onPress={() => {
                      setSearchFocused(false);
                      navigation.navigate(mod.screen);
                    }}
                    style={({ pressed }) => [
                      styles.searchResultRow,
                      pressed && styles.searchResultRowPressed,
                    ]}
                  >
                    <View style={styles.searchIconBox}>
                      <Ionicons
                        name="apps-outline"
                        size={16}
                        color={theme.colors.primaryBlue}
                      />
                    </View>
                    <View style={styles.searchResultInfo}>
                      <AppText size="sm" weight="semibold" color="navy" numberOfLines={1}>
                        {mod.title}
                      </AppText>
                      <AppText size="xs" color="secondary" numberOfLines={1}>
                        {mod.subtitle}
                      </AppText>
                    </View>
                    <View style={styles.searchTypePill}>
                      <AppText size="xs" weight="semibold" color="brand">
                        Section
                      </AppText>
                    </View>
                  </Pressable>
                ))}
                {searchResults.map((item) => {
                  const meta = SEARCH_TYPE_META[item.type] || {
                    label: item.type,
                    icon: 'document-text-outline',
                    module: 'Admin Module',
                  };
                  return (
                    <Pressable
                      key={`${item.type}-${item.id}`}
                      onPress={() => {
                        setSearchFocused(false);
                        if (item.type === 'user') {
                          navigation.navigate('AdminUserDetails', { userId: item.id });
                        } else if (item.type === 'invoice') {
                          navigation.navigate('AdminInvoices');
                        } else if (item.type === 'guide') {
                          navigation.navigate('AdminGuides');
                        } else if (item.type === 'support') {
                          navigation.navigate('AdminSupport');
                        } else {
                          handleComingSoon(meta.module);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.searchResultRow,
                        pressed && styles.searchResultRowPressed,
                      ]}
                    >
                      <View style={styles.searchIconBox}>
                        <Ionicons
                          name={meta.icon}
                          size={16}
                          color={theme.colors.primaryBlue}
                        />
                      </View>
                      <View style={styles.searchResultInfo}>
                        <AppText size="sm" weight="semibold" color="navy" numberOfLines={1}>
                          {item.title}
                        </AppText>
                        {item.subtitle ? (
                          <AppText size="xs" color="secondary" numberOfLines={1}>
                            {item.subtitle}
                          </AppText>
                        ) : null}
                      </View>
                      <View style={styles.searchTypePill}>
                        <AppText size="xs" weight="semibold" color="brand">
                          {meta.label}
                        </AppText>
                      </View>
                    </Pressable>
                  );
                })}
              </>
            )}
          </View>
        ) : null}
      </View>

      {/* Overview Statistics */}
      <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
        Platform Overview
      </AppText>

      {loading && !overview ? (
        <LoadingIndicator message="Loading platform overview..." />
      ) : error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errorTitle}>
            Unable to load overview
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errorText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadOverview()}
            style={styles.retryButton}
          />
        </AppCard>
      ) : (
        <>
          {/* Users & Subscriptions Summary Card */}
          <AppCard style={styles.overviewGroupCard}>
            <View style={styles.groupHeader}>
              <View style={styles.groupTitleRow}>
                <View style={styles.groupIconBadge}>
                  <Ionicons
                    name="people-outline"
                    size={16}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <AppText size="sm" weight="bold" color="navy">
                  Users & Subscriptions
                </AppText>
              </View>
              <Pressable onPress={() => navigation.navigate('Users')} hitSlop={8}>
                <AppText size="xs" weight="semibold" color="brand">
                  View Users →
                </AppText>
              </Pressable>
            </View>
            <View style={styles.metricColumnsGrid}>
              {userMetrics.map((m) => (
                <View key={m.label} style={styles.metricCellThird}>
                  <AppText size="xs" color="secondary" numberOfLines={1}>
                    {m.label}
                  </AppText>
                  <AppText size="lg" weight="bold" color="navy" style={styles.statValue}>
                    {m.value}
                  </AppText>
                </View>
              ))}
            </View>
          </AppCard>

          {/* Revenue & Invoices Summary Card */}
          <AppCard style={styles.overviewGroupCard}>
            <View style={styles.groupHeader}>
              <View style={styles.groupTitleRow}>
                <View style={styles.groupIconBadge}>
                  <Ionicons
                    name="receipt-outline"
                    size={16}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <AppText size="sm" weight="bold" color="navy">
                  Payments & Invoices
                </AppText>
              </View>
              <Pressable onPress={() => navigation.navigate('Invoices')} hitSlop={8}>
                <AppText size="xs" weight="semibold" color="brand">
                  View Invoices →
                </AppText>
              </Pressable>
            </View>
            <View style={styles.metricColumnsGrid}>
              {paymentMetrics.map((m) => (
                <View key={m.label} style={styles.metricCellThird}>
                  <AppText size="xs" color="secondary" numberOfLines={1}>
                    {m.label}
                  </AppText>
                  <AppText
                    size="lg"
                    weight="bold"
                    color={m.highlight ? 'brand' : 'navy'}
                    style={styles.statValue}
                  >
                    {m.value}
                  </AppText>
                </View>
              ))}
            </View>
          </AppCard>

          {/* Recent Activity (from /api/admin/overview) */}
          {recentActivity.length > 0 ? (
            <View style={styles.sectionBlock}>
              <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
                Recent Admin Activity
              </AppText>
              <AppCard padded={false}>
                {recentActivity.map((act, idx) => (
                  <View
                    key={act.id}
                    style={[
                      styles.activityRow,
                      idx < recentActivity.length - 1 && styles.rowDivider,
                    ]}
                  >
                    <AppText size="sm" weight="medium" color="primary">
                      {act.summary}
                    </AppText>
                    <AppText size="xs" color="muted">
                      {act.actor}
                      {act.date ? ` · ${act.date}` : ''}
                    </AppText>
                  </View>
                ))}
              </AppCard>
            </View>
          ) : null}
        </>
      )}

      {/* Operations & Content Modules (Users, Invoices, Support, Settings are in bottom bar) */}
      <View style={styles.sectionBlock}>
        <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
          Operations & Content
        </AppText>
        <View style={styles.modulesGrid}>
          {OVERVIEW_MODULES.map((mod) => (
            <Pressable
              key={mod.key}
              onPress={() => navigation.navigate(mod.screen)}
              style={({ pressed }) => [
                styles.moduleGridCard,
                pressed && styles.moduleGridCardPressed,
              ]}
            >
              <View style={styles.moduleGridTop}>
                <View style={styles.groupIconBadge}>
                  <Ionicons
                    name={mod.icon}
                    size={18}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={theme.colors.secondaryText}
                />
              </View>
              <AppText size="sm" weight="bold" color="navy" numberOfLines={1}>
                {mod.title}
              </AppText>
              <AppText size="xs" color="secondary" numberOfLines={1}>
                {mod.subtitle}
              </AppText>
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => navigation.navigate('AdminActivityLogs')}
          style={({ pressed }) => [
            styles.activityLinkCard,
            pressed && styles.moduleGridCardPressed,
          ]}
        >
          <View style={styles.moduleLeft}>
            <View style={styles.groupIconBadge}>
              <Ionicons
                name="pulse-outline"
                size={18}
                color={theme.colors.primaryBlue}
              />
            </View>
            <View>
              <AppText size="sm" weight="bold" color="navy">
                Activity Logs
              </AppText>
              <AppText size="xs" color="secondary">
                Audit trail of admin actions
              </AppText>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.colors.secondaryText}
          />
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  headerText: {
    flex: 1,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
    marginBottom: 4,
  },
  headerActions: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    position: 'relative',
    marginBottom: theme.spacing.md,
  },
  searchInput: {
    marginBottom: 0,
  },
  clearSearchBtn: {
    position: 'absolute',
    right: 12,
    top: 15,
  },
  searchWrap: {
    position: 'relative',
    zIndex: 30,
    marginBottom: theme.spacing.md,
  },
  searchInputRow: {
    position: 'relative',
    justifyContent: 'center',
  },
  searchInput: {
    marginBottom: 0,
  },
  clearSearchBtn: {
    position: 'absolute',
    right: 12,
    top: 15,
    zIndex: 2,
  },
  searchResultsCard: {
    position: 'absolute',
    top: theme.layout.inputHeight + 6,
    left: 0,
    right: 0,
    zIndex: 40,
    elevation: 8,
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: '#C7D7FE',
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  searchHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    backgroundColor: '#F8FAFF',
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  searchLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  searchEmptyRow: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.white,
  },
  searchResultRowPressed: {
    backgroundColor: theme.colors.background,
  },
  searchIconBox: {
    width: 34,
    height: 34,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchTypePill: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
  },
  searchResultInfo: {
    flex: 1,
    gap: 1,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  sectionBlock: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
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
  overviewGroupCard: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.md,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  groupTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  groupIconBadge: {
    width: 30,
    height: 30,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricColumnsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: theme.spacing.md,
  },
  metricCellThird: {
    width: '33.33%',
    paddingRight: theme.spacing.xs,
  },
  statValue: {
    marginTop: 2,
  },
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  moduleGridCard: {
    width: '48.5%',
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    ...theme.shadows.subtle,
  },
  moduleGridCardPressed: {
    backgroundColor: theme.colors.background,
  },
  moduleGridTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  activityLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    ...theme.shadows.subtle,
  },
  activityRow: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: 2,
  },
  rowDivider: {
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  moduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  moduleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  comingSoonPill: {
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
});
