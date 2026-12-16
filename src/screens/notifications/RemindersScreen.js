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
import { fetchReminders } from '../../services/notificationService';
import { theme } from '../../theme';

export default function RemindersScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [planId, setPlanId] = useState('free');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setReminders([]);
    setPlanId('free');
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
      } else if (reminders.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchReminders(token);
        setReminders(result.reminders);
        setPlanId(result.planId);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(
          err?.message ||
            'Could not load document reminders right now. Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, reminders.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadReminders();
    }, [loadReminders])
  );

  const handleUpdateReminder = (updated) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === updated.id ? updated : r))
    );
  };

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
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
            Reminders
          </AppText>
          <AppText size="xs" color="secondary">
            Manage document expiry & renewal alerts
          </AppText>
        </View>
      </View>

      {loading ? (
        <LoadingIndicator message="Loading reminders..." />
      ) : error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errorTitle}>
            Unable to load reminders
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errorText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadReminders()}
            style={styles.retryButton}
          />
        </AppCard>
      ) : reminders.length === 0 ? (
        <EmptyState
          title="No upcoming reminders"
          description="Once you add documents with expiry dates, you can manage their reminder schedule and delivery channels here."
        />
      ) : (
        reminders.map((item) => {
          const activeChannels = [
            item.channels.email && 'Email',
            item.channels.inApp && 'Website',
            item.channels.whatsapp && 'WhatsApp',
          ]
            .filter(Boolean)
            .join(' · ');

          return (
            <Pressable
              key={item.id}
              onPress={() =>
                navigation.navigate('ReminderDetails', {
                  reminder: item,
                  planId,
                  onUpdate: handleUpdateReminder,
                })
              }
            >
              <AppCard style={styles.card}>
                <View style={styles.topRow}>
                  <AppText
                    size="md"
                    weight="semibold"
                    color="primary"
                    style={styles.title}
                  >
                    {item.documentName}
                  </AppText>
                  <View style={styles.statusBadge}>
                    <AppText size="xs" weight="semibold" color="brand">
                      {item.status}
                    </AppText>
                  </View>
                </View>

                <AppText size="xs" color="secondary" style={styles.meta}>
                  Expires {item.expiryDate} · {item.schedule}
                </AppText>
                <AppText size="xs" color="muted">
                  Channels: {activeChannels || 'Off'}
                </AppText>
              </AppCard>
            </Pressable>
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
    marginBottom: theme.spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginBottom: 4,
  },
  title: {
    flex: 1,
  },
  statusBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  meta: {
    marginBottom: 2,
  },
});
