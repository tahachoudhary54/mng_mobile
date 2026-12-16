import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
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
import { NOTIFICATION_FILTERS } from '../../constants/notificationsConfig';
import { fetchDocumentsAndFolders } from '../../services/documentsService';
import { fetchNotifications } from '../../services/notificationService';
import { theme } from '../../theme';

export default function NotificationsScreen({ navigation }) {
  const { token, user, logout } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const cachedDocsRef = useRef(null);
  const openingDocRef = useRef(false);

  // Clear user-specific notification state on logout or account switch.
  useEffect(() => {
    setNotifications([]);
    setSelectedFilter('All');
    setError(null);
    setLoading(Boolean(token));
    cachedDocsRef.current = null;
  }, [token]);

  const loadNotifications = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (notifications.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const items = await fetchNotifications(token);
        setNotifications(items);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(
          err?.message ||
            'Could not load notifications right now. Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, notifications.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  const filteredNotifications = useMemo(() => {
    if (selectedFilter === 'All') return notifications;
    return notifications.filter((n) => n.category === selectedFilter);
  }, [notifications, selectedFilter]);

  const handleOpenDocument = async (documentId) => {
    if (!documentId || openingDocRef.current || !token) return;
    openingDocRef.current = true;

    try {
      let docs = cachedDocsRef.current;
      let targetDoc = docs?.find((d) => d.id === documentId);

      if (!targetDoc) {
        const result = await fetchDocumentsAndFolders(token);
        docs = result?.documents || [];
        cachedDocsRef.current = docs;
        targetDoc = docs.find((d) => d.id === documentId);
      }

      if (targetDoc) {
        navigation.navigate('Documents', {
          screen: 'DocumentDetails',
          params: { document: targetDoc },
        });
      } else {
        Alert.alert(
          'Document Not Found',
          'This document may have been moved or archived.',
          [{ text: 'OK', onPress: () => navigation.navigate('Documents') }]
        );
      }
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        logout?.();
        return;
      }
      Alert.alert(
        'Unable to Open Document',
        'Could not load document details right now. Please check your Documents tab.'
      );
    } finally {
      openingDocRef.current = false;
    }
  };

  const isPremium = user?.planId === 'premium';

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadNotifications({ isRefresh: true })}
          tintColor={theme.colors.primaryBlue}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <View style={styles.titleRow}>
            <AppText size="xl" weight="bold" color="navy">
              Notifications
            </AppText>
            {notifications.length > 0 ? (
              <View style={styles.countBadge}>
                <AppText size="xs" weight="bold" color="inverse">
                  {notifications.length}
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText size="sm" color="secondary">
            Stay informed about what matters.
          </AppText>
        </View>

        <Pressable
          onPress={() => navigation.navigate('Reminders')}
          style={({ pressed }) => [
            styles.remindersButton,
            pressed && styles.remindersButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open reminders"
        >
          <Ionicons
            name="alarm-outline"
            size={16}
            color={theme.colors.primaryBlue}
          />
          <AppText size="xs" weight="semibold" color="brand">
            Reminders
          </AppText>
        </Pressable>
      </View>

      {/* Filters */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsRow}
        >
          {NOTIFICATION_FILTERS.map((filter) => {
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
      </View>

      {/* Loading / Error / Notification List */}
      {loading ? (
        <LoadingIndicator message="Loading notifications..." />
      ) : error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errorTitle}>
            Unable to load notifications
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errorText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadNotifications()}
            style={styles.retryButton}
          />
        </AppCard>
      ) : filteredNotifications.length === 0 ? (
        <EmptyState
          title="You're all caught up!"
          description="Important platform updates and due expiry reminders will appear here."
        />
      ) : (
        filteredNotifications.map((item) => (
          <AppCard key={item.id} style={styles.notifCard}>
            <View style={styles.notifTop}>
              <View style={styles.notifTitleRow}>
                <View
                  style={[
                    styles.categoryDot,
                    item.category === 'Reminders'
                      ? styles.reminderDot
                      : styles.updateDot,
                  ]}
                />
                <AppText
                  size="sm"
                  weight="semibold"
                  color="primary"
                  style={styles.notifTitle}
                >
                  {item.title}
                </AppText>
              </View>
            </View>

            <AppText size="xs" color="secondary" style={styles.notifDesc}>
              {item.description}
            </AppText>

            <View style={styles.notifFooter}>
              <AppText size="xs" color="muted">
                {item.type}
                {item.date ? ` · ${item.date}` : ''}
              </AppText>
              {item.documentId ? (
                <Pressable
                  onPress={() => handleOpenDocument(item.documentId)}
                  hitSlop={8}
                >
                  <AppText size="xs" weight="semibold" color="brand">
                    View Document →
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          </AppCard>
        ))
      )}

      {/* Supported Delivery Channels */}
      <View style={styles.prefsSection}>
        <AppText size="md" weight="semibold" color="navy" style={styles.prefsTitle}>
          Reminder Delivery Channels
        </AppText>
        <AppCard padded={false}>
          <View style={[styles.prefRow, styles.rowDivider]}>
            <View style={styles.prefInfo}>
              <AppText size="sm" weight="medium" color="primary">
                Email Reminders
              </AppText>
              <AppText size="xs" color="secondary">
                Configured per document in Reminders
              </AppText>
            </View>
            <View style={styles.statusPill}>
              <AppText size="xs" weight="semibold" color="brand">
                Supported
              </AppText>
            </View>
          </View>

          <View style={[styles.prefRow, styles.rowDivider]}>
            <View style={styles.prefInfo}>
              <AppText size="sm" weight="medium" color="primary">
                Website & In-App Alerts
              </AppText>
              <AppText size="xs" color="secondary">
                Shown here when document dates approach
              </AppText>
            </View>
            <View style={styles.statusPill}>
              <AppText size="xs" weight="semibold" color="brand">
                Supported
              </AppText>
            </View>
          </View>

          <View style={[styles.prefRow, styles.rowDivider]}>
            <View style={styles.prefInfo}>
              <View style={styles.premiumRow}>
                <AppText size="sm" weight="medium" color="primary">
                  WhatsApp Reminders
                </AppText>
                <View style={styles.premiumBadge}>
                  <AppText size="xs" weight="semibold" color="brand">
                    Premium
                  </AppText>
                </View>
              </View>
              <AppText size="xs" color="secondary">
                {isPremium
                  ? 'Enabled for your Premium plan per document'
                  : 'Available on MngWell Premium plans'}
              </AppText>
            </View>
            <View style={styles.statusPill}>
              <AppText size="xs" weight="semibold" color={isPremium ? 'brand' : 'muted'}>
                {isPremium ? 'Available' : 'Premium'}
              </AppText>
            </View>
          </View>

          <Pressable
            onPress={() => navigation.navigate('Reminders')}
            style={styles.manageRow}
          >
            <AppText size="sm" weight="semibold" color="brand">
              Manage Per-Document Reminder Settings
            </AppText>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={theme.colors.primaryBlue}
            />
          </Pressable>
        </AppCard>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  headerText: {
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  countBadge: {
    backgroundColor: theme.colors.primaryBlue,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  remindersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: theme.spacing.sm + 4,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    borderWidth: theme.layout.borderWidth,
    borderColor: '#D6E2FF',
  },
  remindersButtonPressed: {
    opacity: 0.78,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  chipsScroll: {
    flexGrow: 0,
  },
  chipsRow: {
    gap: theme.spacing.xs,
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
  notifCard: {
    marginBottom: theme.spacing.sm,
  },
  notifTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  notifTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: theme.borderRadius.full,
  },
  reminderDot: {
    backgroundColor: theme.colors.primaryBlue,
  },
  updateDot: {
    backgroundColor: theme.colors.deepNavy,
  },
  notifTitle: {
    flex: 1,
  },
  notifDesc: {
    marginBottom: theme.spacing.sm,
    lineHeight: 18,
  },
  notifFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  prefsSection: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  prefsTitle: {
    marginBottom: theme.spacing.sm,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  rowDivider: {
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  prefInfo: {
    flex: 1,
  },
  premiumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  premiumBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 1,
    borderRadius: theme.borderRadius.full,
  },
  statusPill: {
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
});
