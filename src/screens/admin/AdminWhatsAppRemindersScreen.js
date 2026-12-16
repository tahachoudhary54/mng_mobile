import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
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
import {
  fetchWhatsAppReminders,
  runWhatsAppReminders,
} from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminWhatsAppRemindersScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadReminders = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (!data) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchWhatsAppReminders(token);
        setData(res);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load upcoming WhatsApp reminders.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, data]
  );

  useEffect(() => {
    loadReminders();
  }, [loadReminders]);

  const handleRunSweep = () => {
    if (!token || running) return;
    Alert.alert(
      'Run Reminder Sweep',
      'Trigger the WhatsApp expiry reminder check now? Eligible users with due documents (and unsent interval keys) may receive WhatsApp messages.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Run Sweep',
          onPress: async () => {
            setRunning(true);
            try {
              await runWhatsAppReminders(token);
              Alert.alert(
                'Sweep Complete',
                'WhatsApp expiry reminder sweep completed.'
              );
              await loadReminders({ isRefresh: true });
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Sweep Failed',
                err?.message || 'Could not run WhatsApp reminder sweep.'
              );
            } finally {
              setRunning(false);
            }
          },
        },
      ]
    );
  };

  const upcoming = data?.upcomingReminders || [];

  return (
    <ScreenContainer
      scrollable
      edges={['top', 'bottom']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadReminders({ isRefresh: true })}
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
            WhatsApp Reminders
          </AppText>
          <AppText size="xs" color="secondary">
            Upcoming automated reminders (next 45 days)
          </AppText>
        </View>
      </View>

      {loading && !data ? (
        <LoadingIndicator message="Loading upcoming reminders..." />
      ) : error && !data ? (
        <AppCard>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
            Unable to load reminders
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadReminders()}
            style={styles.retryBtn}
          />
        </AppCard>
      ) : (
        <>
          <AppCard style={styles.summaryCard}>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Auto-Reminders Enabled
              </AppText>
              <AppText size="sm" weight="semibold" color="brand">
                {data?.autoRemindersEnabled ? 'Enabled' : 'Disabled'}
              </AppText>
            </View>
            <PrimaryButton
              title={running ? 'Running Sweep...' : 'Run Reminder Check'}
              onPress={handleRunSweep}
              disabled={running}
              style={styles.runBtn}
            />
          </AppCard>

          {upcoming.length === 0 ? (
            <EmptyState
              title="No upcoming reminders"
              description="No confirmed active documents are expiring within the next 45 days."
            />
          ) : (
            upcoming.map((item) => (
              <AppCard key={item.documentId} style={styles.card}>
                <View style={styles.topRow}>
                  <AppText
                    size="md"
                    weight="semibold"
                    color="primary"
                    style={styles.title}
                    numberOfLines={1}
                  >
                    {item.title}
                  </AppText>
                  <View
                    style={[
                      styles.eligibilityBadge,
                      item.allowedForAutoSend
                        ? styles.eligibleBadge
                        : styles.optedOutBadge,
                    ]}
                  >
                    <AppText
                      size="xs"
                      weight="semibold"
                      color={item.allowedForAutoSend ? 'brand' : 'secondary'}
                    >
                      {item.allowedForAutoSend ? 'Eligible' : 'Opted Out'}
                    </AppText>
                  </View>
                </View>

                <AppText size="xs" color="secondary">
                  {item.userName} ({item.maskedPhone || 'No phone'}) · {item.category}
                </AppText>
                <AppText size="xs" color="muted" style={styles.meta}>
                  Expires {item.expiryDate} ({item.daysLeft}d left)
                  {item.sentIntervals?.length
                    ? ` · Sent: ${item.sentIntervals.join(', ')}`
                    : ''}
                </AppText>
              </AppCard>
            ))
          )}
        </>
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
  summaryCard: {
    marginBottom: theme.spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  runBtn: {
    marginTop: theme.spacing.xs,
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
  title: {
    flex: 1,
  },
  eligibilityBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  eligibleBadge: {
    backgroundColor: theme.colors.lightBlue,
  },
  optedOutBadge: {
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  meta: {
    marginTop: 2,
  },
});

