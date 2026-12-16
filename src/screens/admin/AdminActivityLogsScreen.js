import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  EmptyState,
  LoadingIndicator,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminActivity } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminActivityLogsScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [activity, setActivity] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setActivity([]);
    setPage(1);
    setTotalPages(1);
    setTotal(0);
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadActivity = useCallback(
    async ({ targetPage = 1, isRefresh = false, append = false } = {}) => {
      if (!token || inFlightRef.current) {
        if (!token) setLoading(false);
        return;
      }

      inFlightRef.current = true;
      if (isRefresh) {
        setRefreshing(true);
      } else if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchAdminActivity(token, {
          page: targetPage,
          limit: 15,
        });
        setPage(res.page);
        setTotalPages(res.totalPages);
        setTotal(res.total);
        setActivity((prev) =>
          append ? [...prev, ...res.activity] : res.activity
        );
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load activity logs.');
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [token, logout]
  );

  useEffect(() => {
    loadActivity({ targetPage: 1 });
  }, [loadActivity]);

  const hasMore = page < totalPages;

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
            Activity Logs
          </AppText>
          <AppText size="xs" color="secondary">
            Admin audit trail ({total} events)
          </AppText>
        </View>
      </View>

      {loading && activity.length === 0 ? (
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading activity logs..." />
        </View>
      ) : error && activity.length === 0 ? (
        <View style={styles.padded}>
          <AppCard>
            <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
              Unable to load activity logs
            </AppText>
            <AppText size="xs" color="secondary" style={styles.errText}>
              {error}
            </AppText>
            <SecondaryButton
              title="Retry"
              onPress={() => loadActivity({ targetPage: 1 })}
              style={styles.retryBtn}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={activity}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadActivity({ targetPage: 1, isRefresh: true })}
              tintColor={theme.colors.primaryBlue}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="No activity logs yet"
              description="Administrator actions will appear here."
            />
          }
          renderItem={({ item }) => (
            <AppCard style={styles.card}>
              <AppText size="sm" weight="semibold" color="primary" style={styles.summary}>
                {item.summary}
              </AppText>
              <AppText size="xs" color="secondary">
                {item.adminName} · {item.action} ({item.targetType})
              </AppText>
              {item.createdAt ? (
                <AppText size="xs" color="muted" style={styles.date}>
                  {item.createdAt}
                </AppText>
              ) : null}
            </AppCard>
          )}
          ListFooterComponent={
            hasMore ? (
              <SecondaryButton
                title={
                  loadingMore
                    ? 'Loading...'
                    : `Load More (Page ${page}/${totalPages})`
                }
                onPress={() => loadActivity({ targetPage: page + 1, append: true })}
                disabled={loadingMore}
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
  summary: {
    marginBottom: 4,
  },
  date: {
    marginTop: 2,
  },
});

