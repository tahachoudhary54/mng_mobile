import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  FadeSlideIn,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { NOTIFICATION_FILTERS } from '../../constants/notificationsConfig';
import { fetchDocumentsAndFolders } from '../../services/documentsService';
import { fetchNotifications } from '../../services/notificationService';
import { apiRequest } from '../../services/apiClient';
import {
  getNotificationLocalState,
  saveNotificationLocalState,
} from '../../services/notificationStateStorage';
import { theme } from '../../theme';

function getDayBucket(sortTime) {
  if (!sortTime) return 'Earlier';
  const now = new Date();
  const startToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startYesterday = startToday - 24 * 60 * 60 * 1000;
  if (sortTime >= startToday) return 'Today';
  if (sortTime >= startYesterday) return 'Yesterday';
  return 'Earlier';
}

function getPriorityVisual(item) {
  if (item.category === 'Family') {
    return {
      icon: 'people-outline',
      iconColor: theme.colors.primaryBlue,
      iconBg: theme.colors.lightBlue,
      badgeLabel: 'Invitation',
      badgeBg: theme.colors.lightBlue,
      badgeText: theme.colors.primaryBlue,
      borderColor: '#C7D8FE',
    };
  }
  if (item.category === 'Reminders' && item.priority === 'urgent') {
    return {
      icon: 'alert-circle-outline',
      iconColor: '#DC2626',
      iconBg: '#FEF2F2',
      badgeLabel: 'Urgent',
      badgeBg: '#FEF2F2',
      badgeText: '#DC2626',
      borderColor: '#FECACA',
    };
  }
  if (item.category === 'Reminders' && item.priority === 'soon') {
    return {
      icon: 'alarm-outline',
      iconColor: '#D97706',
      iconBg: '#FFFBEB',
      badgeLabel: 'Soon',
      badgeBg: '#FFFBEB',
      badgeText: '#D97706',
      borderColor: '#FDE68A',
    };
  }
  if (item.category === 'Reminders') {
    return {
      icon: 'alarm-outline',
      iconColor: theme.colors.primaryBlue,
      iconBg: theme.colors.lightBlue,
      badgeLabel: null,
      borderColor: theme.colors.border,
    };
  }
  return {
    icon: 'megaphone-outline',
    iconColor: theme.colors.primaryBlue,
    iconBg: theme.colors.lightBlue,
    badgeLabel: null,
    borderColor: theme.colors.border,
  };
}

export default function NotificationsScreen({ navigation }) {
  const { token, user, logout } = useAuth();
  const { width } = useWindowDimensions();

  const [notifications, setNotifications] = useState([]);
  const [readIds, setReadIds] = useState([]);
  const [dismissedIds, setDismissedIds] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const cachedDocsRef = useRef(null);
  const openingDocRef = useRef(false);

  const userKey = user?.id || user?._id || user?.email || 'user';

  useEffect(() => {
    setNotifications([]);
    setReadIds([]);
    setDismissedIds([]);
    setSelectedFilter('All');
    setSelectedNotification(null);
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
        const [items, localState] = await Promise.all([
          fetchNotifications(token),
          getNotificationLocalState(userKey),
        ]);
        setNotifications(items);
        setReadIds(localState.readIds);
        setDismissedIds(localState.dismissedIds);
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
    [token, userKey, logout, notifications.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const dismissedSet = useMemo(() => new Set(dismissedIds), [dismissedIds]);

  const visibleNotifications = useMemo(
    () => notifications.filter((n) => !dismissedSet.has(n.id)),
    [notifications, dismissedSet]
  );

  const counts = useMemo(() => {
    let unread = 0;
    let reminders = 0;
    let family = 0;
    let updates = 0;
    for (const item of visibleNotifications) {
      if (!readSet.has(item.id)) unread += 1;
      if (item.category === 'Reminders') reminders += 1;
      if (item.category === 'Family') family += 1;
      if (item.category === 'Updates') updates += 1;
    }
    return {
      All: visibleNotifications.length,
      Unread: unread,
      Reminders: reminders,
      Family: family,
      Updates: updates,
    };
  }, [visibleNotifications, readSet]);

  const filteredNotifications = useMemo(() => {
    if (selectedFilter === 'All') return visibleNotifications;
    if (selectedFilter === 'Unread') {
      return visibleNotifications.filter((n) => !readSet.has(n.id));
    }
    return visibleNotifications.filter((n) => n.category === selectedFilter);
  }, [visibleNotifications, selectedFilter, readSet]);

  const groupedSections = useMemo(() => {
    const buckets = { Today: [], Yesterday: [], Earlier: [] };
    for (const item of filteredNotifications) {
      buckets[getDayBucket(item.sortTime)].push(item);
    }
    return ['Today', 'Yesterday', 'Earlier']
      .filter((key) => buckets[key].length > 0)
      .map((key) => ({ title: key, items: buckets[key] }));
  }, [filteredNotifications]);

  const markAsRead = useCallback(
    (id) => {
      if (!id || readSet.has(id)) return;
      const nextRead = [...readIds, id];
      setReadIds(nextRead);
      saveNotificationLocalState(userKey, {
        readIds: nextRead,
        dismissedIds,
      });
    },
    [readIds, dismissedIds, readSet, userKey]
  );

  const markAllAsRead = useCallback(() => {
    const allIds = visibleNotifications.map((n) => n.id);
    const nextRead = Array.from(new Set([...readIds, ...allIds]));
    setReadIds(nextRead);
    saveNotificationLocalState(userKey, {
      readIds: nextRead,
      dismissedIds,
    });
  }, [visibleNotifications, readIds, dismissedIds, userKey]);

  const dismissNotification = useCallback(
    (id) => {
      if (!id) return;
      const nextDismissed = Array.from(new Set([...dismissedIds, id]));
      setDismissedIds(nextDismissed);
      if (selectedNotification?.id === id) {
        setSelectedNotification(null);
      }
      saveNotificationLocalState(userKey, {
        readIds,
        dismissedIds: nextDismissed,
      });
    },
    [dismissedIds, readIds, selectedNotification, userKey]
  );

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
        setSelectedNotification(null);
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

  const respondToFamilyInvitation = async (item, accepted) => {
    if (!item?.familyGroupId || !token) return;
    try {
      await apiRequest(`/api/family/invitations/${item.familyGroupId}/respond`, {
        method: 'POST', token, body: { accepted },
      });
      setSelectedNotification(null);
      Alert.alert('Family Group', accepted ? 'You joined the family group.' : 'Invitation declined.');
      await loadNotifications({ isRefresh: true });
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) logout?.();
      else Alert.alert('Could not respond to invitation', err?.message || 'Please try again.');
    }
  };

  const isWide = width >= 860;
  const isPremium = user?.planId === 'premium';

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadNotifications({ isRefresh: true })}
            tintColor={theme.colors.primaryBlue}
          />
        ),
      }}
    >
      <View style={[styles.container, isWide && styles.containerWide]}>
        {/* 1. Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText size="xxl" weight="bold" color="navy" style={styles.pageTitle}>
              Notifications
            </AppText>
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
            accessibilityLabel="Manage reminders"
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

        <View style={isWide ? styles.wideSplit : null}>
          {/* Main Column: Filters + Notification Feed */}
          <View style={isWide ? styles.wideFeedCol : null}>
            {/* 2. Filter Bar */}
            <View style={styles.filterRow}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipsScroll}
                contentContainerStyle={styles.chipsRow}
              >
                {NOTIFICATION_FILTERS.map((filter) => {
                  const active = selectedFilter === filter;
                  const count = counts[filter] || 0;
                  return (
                    <Pressable
                      key={filter}
                      onPress={() => setSelectedFilter(filter)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <AppText
                        size="xs"
                        weight="semibold"
                        color={active ? 'inverse' : 'secondary'}
                      >
                        {filter}
                        {count > 0 ? ` (${count})` : ''}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {counts.Unread > 0 && !loading && !error ? (
              <View style={styles.feedActionRow}>
                <AppText size="xs" color="secondary">
                  {counts.Unread} unread
                </AppText>
                <Pressable onPress={markAllAsRead} hitSlop={8}>
                  <AppText size="xs" weight="semibold" color="brand">
                    Mark all as read
                  </AppText>
                </Pressable>
              </View>
            ) : null}

            {/* 3. Notification Feed */}
            {loading ? (
              <View style={styles.loadingWrap}>
                <LoadingIndicator message="Loading notifications..." />
              </View>
            ) : error ? (
              <AppCard style={styles.errorCard}>
                <AppText
                  size="sm"
                  weight="semibold"
                  color="primary"
                  style={styles.errorTitle}
                >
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
            ) : groupedSections.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name="checkmark-done-circle-outline"
                    size={26}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <AppText
                  size="md"
                  weight="bold"
                  color="navy"
                  style={styles.emptyTitle}
                >
                  You&apos;re all caught up!
                </AppText>
                <AppText
                  size="sm"
                  color="secondary"
                  align="center"
                  style={styles.emptyDesc}
                >
                  New notifications and important reminders will appear here.
                </AppText>
                <Pressable
                  onPress={() => navigation.navigate('Reminders')}
                  style={({ pressed }) => [
                    styles.emptyCta,
                    pressed && styles.emptyCtaPressed,
                  ]}
                >
                  <Ionicons
                    name="alarm-outline"
                    size={15}
                    color={theme.colors.primaryBlue}
                  />
                  <AppText size="xs" weight="semibold" color="brand">
                    Manage your reminders
                  </AppText>
                </Pressable>
              </View>
            ) : (
              groupedSections.map((section) => (
                <View key={section.title} style={styles.groupBlock}>
                  <AppText
                    size="xs"
                    weight="bold"
                    color="secondary"
                    style={styles.groupHeading}
                  >
                    {section.title.toUpperCase()}
                  </AppText>
                  {section.items.map((item, idx) => {
                    const isUnread = !readSet.has(item.id);
                    const visual = getPriorityVisual(item);
                    return (
                      <FadeSlideIn
                        key={item.id}
                        delay={Math.min(idx * 25, 120)}
                        offset={6}
                      >
                        <Pressable
                          onPress={() => {
                            markAsRead(item.id);
                            setSelectedNotification(item);
                          }}
                          style={({ pressed }) => [
                            styles.notifCard,
                            { borderColor: visual.borderColor },
                            isUnread && styles.notifCardUnread,
                            pressed && styles.notifCardPressed,
                          ]}
                        >
                          <View
                            style={[
                              styles.notifIconBox,
                              { backgroundColor: visual.iconBg },
                            ]}
                          >
                            <Ionicons
                              name={visual.icon}
                              size={19}
                              color={visual.iconColor}
                            />
                          </View>

                          <View style={styles.notifBody}>
                            <View style={styles.notifTopRow}>
                              <View style={styles.notifTitleWrap}>
                                {isUnread ? <View style={styles.unreadDot} /> : null}
                                <AppText
                                  size="sm"
                                  weight={isUnread ? 'bold' : 'semibold'}
                                  color="navy"
                                  numberOfLines={1}
                                  style={styles.notifTitle}
                                >
                                  {item.title}
                                </AppText>
                              </View>

                              {visual.badgeLabel ? (
                                <View
                                  style={[
                                    styles.priorityBadge,
                                    { backgroundColor: visual.badgeBg },
                                  ]}
                                >
                                  <AppText
                                    size="xs"
                                    weight="bold"
                                    style={{ color: visual.badgeText }}
                                  >
                                    {visual.badgeLabel}
                                  </AppText>
                                </View>
                              ) : null}
                            </View>

                            {item.description ? (
                              <AppText
                                size="xs"
                                color="secondary"
                                numberOfLines={2}
                                style={styles.notifDesc}
                              >
                                {item.description}
                              </AppText>
                            ) : null}

                            <View style={styles.notifFooter}>
                              <AppText size="xs" color="muted">
                                {item.type}
                                {item.date ? ` · ${item.date}` : ''}
                              </AppText>

                              <View style={styles.notifActions}>
                                {item.documentId ? (
                                  <Pressable
                                    onPress={() => {
                                      markAsRead(item.id);
                                      handleOpenDocument(item.documentId);
                                    }}
                                    hitSlop={8}
                                  >
                                    <AppText
                                      size="xs"
                                      weight="semibold"
                                      color="brand"
                                    >
                                      View Document
                                    </AppText>
                                  </Pressable>
                                ) : null}
                                <Pressable
                                  onPress={() => dismissNotification(item.id)}
                                  hitSlop={8}
                                  accessibilityLabel="Dismiss notification"
                                >
                                  <Ionicons
                                    name="close-outline"
                                    size={17}
                                    color={theme.colors.mutedText}
                                  />
                                </Pressable>
                              </View>
                            </View>
                          </View>
                        </Pressable>
                      </FadeSlideIn>
                    );
                  })}
                </View>
              ))
            )}
          </View>

          {/* 4. Secondary Section: Reminder Preferences */}
          <View style={[styles.prefsSection, isWide && styles.widePrefsCol]}>
            <AppText size="sm" weight="bold" color="navy" style={styles.prefsTitle}>
              Reminder Preferences
            </AppText>

            <View style={styles.prefsCard}>
              <View style={[styles.prefRow, styles.rowDivider]}>
                <View style={styles.prefIconBadge}>
                  <Ionicons
                    name="mail-outline"
                    size={16}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <View style={styles.prefInfo}>
                  <AppText size="sm" weight="semibold" color="navy">
                    Email Reminders
                  </AppText>
                  <AppText size="xs" color="secondary">
                    Receive document expiry reminders through email.
                  </AppText>
                </View>
                <View style={styles.statusPill}>
                  <AppText size="xs" weight="semibold" color="brand">
                    Per doc
                  </AppText>
                </View>
              </View>

              <View style={[styles.prefRow, styles.rowDivider]}>
                <View style={styles.prefIconBadge}>
                  <Ionicons
                    name="notifications-outline"
                    size={16}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <View style={styles.prefInfo}>
                  <AppText size="sm" weight="semibold" color="navy">
                    Website &amp; In-App Alerts
                  </AppText>
                  <AppText size="xs" color="secondary">
                    Get notified inside MngWell about important deadlines.
                  </AppText>
                </View>
                <View style={styles.statusPill}>
                  <AppText size="xs" weight="semibold" color="brand">
                    Active
                  </AppText>
                </View>
              </View>

              <View style={[styles.prefRow, styles.rowDivider]}>
                <View style={styles.prefIconBadge}>
                  <Ionicons
                    name="logo-whatsapp"
                    size={16}
                    color={isPremium ? theme.colors.primaryBlue : theme.colors.mutedText}
                  />
                </View>
                <View style={styles.prefInfo}>
                  <AppText size="sm" weight="semibold" color="navy">
                    WhatsApp Reminders
                  </AppText>
                  <AppText size="xs" color="secondary">
                    Receive reminders through WhatsApp.
                  </AppText>
                </View>
                <View style={styles.whatsappBadges}>
                  <View style={styles.premiumBadge}>
                    <AppText size="xs" weight="bold" color="brand">
                      Premium
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      !isPremium && styles.statusPillMuted,
                    ]}
                  >
                    <AppText
                      size="xs"
                      weight="semibold"
                      color={isPremium ? 'brand' : 'muted'}
                    >
                      {isPremium ? 'Available' : 'Locked'}
                    </AppText>
                  </View>
                </View>
              </View>

              <Pressable
                onPress={() => navigation.navigate('Reminders')}
                style={({ pressed }) => [
                  styles.manageRow,
                  pressed && styles.manageRowPressed,
                ]}
              >
                <AppText size="sm" weight="semibold" color="brand">
                  Manage Reminder Settings
                </AppText>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={theme.colors.primaryBlue}
                />
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* Notification Details Modal */}
      <Modal
        visible={Boolean(selectedNotification)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedNotification(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSelectedNotification(null)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <AppText size="xs" weight="bold" color="brand">
                {selectedNotification?.type}
                {selectedNotification?.date
                  ? ` · ${selectedNotification.date}`
                  : ''}
              </AppText>
              <Pressable
                onPress={() => setSelectedNotification(null)}
                hitSlop={8}
              >
                <Ionicons
                  name="close"
                  size={20}
                  color={theme.colors.secondaryText}
                />
              </Pressable>
            </View>

            <AppText size="lg" weight="bold" color="navy" style={styles.modalTitle}>
              {selectedNotification?.title}
            </AppText>
            <AppText size="sm" color="secondary" style={styles.modalDesc}>
              {selectedNotification?.description || 'No additional details.'}
            </AppText>

            <View style={styles.modalActions}>
              {selectedNotification?.familyGroupId ? <>
                <SecondaryButton title="Decline" onPress={() => respondToFamilyInvitation(selectedNotification, false)} style={styles.modalBtn} />
                <PrimaryButton title="Accept invitation" onPress={() => respondToFamilyInvitation(selectedNotification, true)} style={styles.modalBtn} />
              </> : <>
              <SecondaryButton
                title="Dismiss"
                onPress={() => dismissNotification(selectedNotification?.id)}
                style={styles.modalBtn}
              />
              {selectedNotification?.documentId ? (
                <PrimaryButton
                  title="Open Document"
                  onPress={() =>
                    handleOpenDocument(selectedNotification.documentId)
                  }
                  style={styles.modalBtn}
                />
              ) : (
                <PrimaryButton
                  title="Done"
                  onPress={() => setSelectedNotification(null)}
                  style={styles.modalBtn}
                />
              )}
              </>}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  containerWide: {
    maxWidth: 980,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerText: {
    flex: 1,
    paddingRight: 12,
  },
  pageTitle: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    marginBottom: 2,
  },
  remindersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.lightBlue,
    borderWidth: 1,
    borderColor: '#C7D8FE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
  },
  remindersButtonPressed: {
    opacity: 0.85,
  },
  wideSplit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  wideFeedCol: {
    flex: 1.45,
  },
  widePrefsCol: {
    flex: 0.9,
    marginTop: 0,
  },
  filterRow: {
    marginBottom: 12,
  },
  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  chipsRow: {
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
  },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  feedActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  loadingWrap: {
    paddingVertical: 28,
  },
  errorCard: {
    alignItems: 'center',
    padding: 18,
  },
  errorTitle: {
    marginBottom: 4,
  },
  errorText: {
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    minWidth: 110,
  },
  emptyCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    marginBottom: 4,
  },
  emptyDesc: {
    marginBottom: 14,
    maxWidth: 280,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: theme.colors.lightBlue,
  },
  emptyCtaPressed: {
    opacity: 0.85,
  },
  groupBlock: {
    marginBottom: 14,
  },
  groupHeading: {
    fontSize: 11,
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    marginBottom: 9,
    ...theme.shadows.subtle,
  },
  notifCardUnread: {
    backgroundColor: '#FCFDFE',
  },
  notifCardPressed: {
    opacity: 0.9,
  },
  notifIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
    marginTop: 1,
  },
  notifBody: {
    flex: 1,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 3,
  },
  notifTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: theme.colors.primaryBlue,
    marginRight: 6,
  },
  notifTitle: {
    flex: 1,
  },
  priorityBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  notifDesc: {
    lineHeight: 18,
    marginBottom: 8,
  },
  notifFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  prefsSection: {
    marginTop: 18,
    marginBottom: 12,
  },
  prefsTitle: {
    fontSize: 14,
    marginBottom: 8,
  },
  prefsCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  whatsappBadges: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 5,
    marginLeft: 8,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  prefIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  prefInfo: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  premiumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  premiumInfoRow: {
    flexWrap: 'wrap',
    flexShrink: 1,
    rowGap: 4,
  },
  premiumInfoTitle: {
    flexShrink: 1,
  },
  premiumBadge: {
    flexShrink: 0,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: theme.colors.lightBlue,
  },
  statusPill: {
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: theme.colors.lightBlue,
  },
  statusPillMuted: {
    backgroundColor: theme.colors.background,
  },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  manageRowPressed: {
    backgroundColor: theme.colors.lightBlue,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 19, 49, 0.42)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    marginBottom: 6,
  },
  modalDesc: {
    lineHeight: 21,
    marginBottom: 18,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtn: {
    flex: 1,
  },
});
