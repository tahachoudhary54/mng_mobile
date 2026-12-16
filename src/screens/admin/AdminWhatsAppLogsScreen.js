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
  EmptyState,
  LoadingIndicator,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchWhatsAppLogs } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminWhatsAppLogsScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLogs([]);
    setPage(1);
    setTotalPages(1);
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadLogs = useCallback(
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
        const res = await fetchWhatsAppLogs(token, {
          page: targetPage,
          limit: 15,
        });
        setPage(res.page);
        setTotalPages(res.totalPages);
        setLogs((prev) => (append ? [...prev, ...res.logs] : res.logs));
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load WhatsApp logs.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [token, logout]
  );

  useEffect(() => {
    loadLogs({ targetPage: 1 });
  }, [loadLogs]);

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
            WhatsApp Delivery Logs
          </AppText>
          <AppText size="xs" color="secondary">
            Recent message attempts and outcomes
          </AppText>
        </View>
      </View>

      {loading && logs.length === 0 ? (
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading WhatsApp logs..." />
        </View>
      ) : error && logs.length === 0 ? (
        <View style={styles.padded}>
          <AppCard>
            <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
              Unable to load logs
            </AppText>
            <AppText size="xs" color="secondary" style={styles.errText}>
              {error}
            </AppText>
            <SecondaryButton
              title="Retry"
              onPress={() => loadLogs({ targetPage: 1 })}
              style={styles.retryBtn}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadLogs({ targetPage: 1, isRefresh: true })}
              tintColor={theme.colors.primaryBlue}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="No WhatsApp logs yet"
              description="Sent and failed WhatsApp delivery attempts will appear here."
            />
          }
          renderItem={({ item }) => {
            const isFailed = item.status === 'failed';
            return (
              <AppCard style={styles.card}>
                <View style={styles.topRow}>
                  <AppText size="sm" weight="semibold" color="primary">
                    {item.category}
                  </AppText>
                  <View
                    style={[
                      styles.statusBadge,
                      isFailed ? styles.failedBadge : styles.sentBadge,
                    ]}
                  >
                    <AppText
                      size="xs"
                      weight="semibold"
                      color={isFailed ? 'error' : 'brand'}
                    >
                      {item.status}
                    </AppText>
                  </View>
                </View>
                <AppText size="xs" color="secondary">
                  Recipient: {item.recipientPhone} · Attempts: {item.attempts}
                </AppText>
                <AppText size="xs" color="muted">
                  {item.sentAt}
                  {item.messageId ? ` · ID ${item.messageId}` : ''}
                </AppText>
                {item.error ? (
                  <AppText size="xs" color="error" style={styles.errLine}>
                    {item.error}
                  </AppText>
                ) : null}
              </AppCard>
            );
          }}
          ListFooterComponent={
            hasMore ? (
              <SecondaryButton
                title={loadingMore ? 'Loading...' : `Load More (Page ${page}/${totalPages})`}
                onPress={() => loadLogs({ targetPage: page + 1, append: true })}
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
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  sentBadge: {
    backgroundColor: theme.colors.lightBlue,
  },
  failedBadge: {
    backgroundColor: theme.colors.errorLight,
  },
  errLine: {
    marginTop: 4,
  },
});

