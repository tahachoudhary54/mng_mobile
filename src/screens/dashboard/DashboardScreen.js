import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AnimatedCounter,
  AppCard,
  AppText,
  DashboardSkeleton,
  FadeSlideIn,
  PrimaryButton,
  ScreenContainer,
} from '../../components';
import {
  ONBOARDING_STEPS,
  QUICK_ACCESS_ITEMS,
} from '../../constants/dashboardConfig';
import { useAuth } from '../../context/AuthContext';
import { fetchDashboardData } from '../../services/dashboardService';
import { theme } from '../../theme';

const LOGO_ASPECT_RATIO = 682 / 1024;
const LOGO_WIDTH = 30;
const LOGO_HEIGHT = Math.round(LOGO_WIDTH * LOGO_ASPECT_RATIO);

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getUserInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'MW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getFirstName(name) {
  const first = String(name || '').trim().split(/\s+/)[0];
  return first || 'there';
}

function getUrgencyStyle(status = '') {
  const normalized = String(status).toLowerCase();
  if (normalized.includes('expired')) {
    return {
      accent: '#DC2626',
      badgeBg: '#FEF2F2',
      badgeText: '#DC2626',
      borderColor: '#FECACA',
    };
  }
  if (normalized.includes('urgent') || normalized.includes('soon')) {
    return {
      accent: '#1557E8',
      badgeBg: '#EEF3FF',
      badgeText: '#1557E8',
      borderColor: '#D6E2FF',
    };
  }
  return {
    accent: '#D97706',
    badgeBg: '#FFFBEB',
    badgeText: '#D97706',
    borderColor: '#FDE68A',
  };
}

export default function DashboardScreen({ navigation }) {
  const { user, token, logout } = useAuth();
  const { width } = useWindowDimensions();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const inFlightRef = useRef(false);

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (!token || inFlightRef.current) return;
      inFlightRef.current = true;
      if (!silent) setLoading(true);
      setError('');
      try {
        const data = await fetchDashboardData(token);
        setDashboard(data);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          await logout();
          return;
        }
        setError(err?.message || 'Could not load your dashboard. Please try again.');
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout]
  );

  useEffect(() => {
    if (!token) {
      setDashboard(null);
      setError('');
      setLoading(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      if (token) {
        loadDashboard({ silent: Boolean(dashboard) });
      }
    }, [token, loadDashboard, dashboard])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadDashboard({ silent: true });
  };

  const openDocumentRecord = (mappedDoc) => {
    if (mappedDoc) {
      navigation.navigate('Documents', {
        screen: 'DocumentDetails',
        initial: false,
        params: { document: mappedDoc },
      });
    } else {
      navigation.navigate('Documents');
    }
  };

  const handleStatPress = (statId) => {
    if (statId === 'expiring-soon' || statId === 'needs-attention') {
      navigation.navigate('Notifications');
    } else {
      navigation.navigate('Documents');
    }
  };

  if (loading && !dashboard) {
    return (
      <ScreenContainer scrollable edges={['top']}>
        <DashboardSkeleton />
      </ScreenContainer>
    );
  }

  if (error && !dashboard) {
    return (
      <ScreenContainer edges={['top']}>
        <View style={styles.errorWrapper}>
          <AppCard style={styles.errorCard}>
            <Ionicons
              name="cloud-offline-outline"
              size={32}
              color={theme.colors.error}
              style={styles.errorIcon}
            />
            <AppText size="lg" weight="bold" color="navy" style={styles.errorTitle}>
              Unable to load Dashboard
            </AppText>
            <AppText size="sm" color="secondary" style={styles.errorText}>
              {error}
            </AppText>
            <PrimaryButton title="Try Again" onPress={() => loadDashboard()} />
          </AppCard>
        </View>
      </ScreenContainer>
    );
  }

  const isWide = width >= 860;
  const isTablet = width >= 640;
  const contentWidth = isWide ? Math.min(980, width - 40) : width - 40;
  const statColumns = isTablet ? 4 : 2;
  const statTileWidth = Math.floor(
    (contentWidth - 10 * (statColumns - 1)) / statColumns
  );
  const quickColumns = isWide ? 5 : isTablet ? 3 : 2;
  const quickTileWidth = Math.floor(
    (contentWidth - 10 * (quickColumns - 1)) / quickColumns
  );
  const isNewUser = Boolean(dashboard?.isNewUser);
  const overviewItems = dashboard?.overview || [];
  const attentionItems = dashboard?.needsAttention || [];
  const upcomingItems = dashboard?.upcomingDates || [];
  const primaryAttention = attentionItems[0] || null;
  const secondaryAttention = attentionItems.slice(1, 3);
  const visibleUpcoming = upcomingItems.slice(0, 4);
  const alertCount = dashboard?.alertCount || 0;
  const firstName = getFirstName(user?.name);
  const initials = getUserInitials(user?.name);

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primaryBlue}
          />
        ),
      }}
    >
      <View style={[styles.container, isWide && styles.containerWide]}>
        {/* A. Compact Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Image
              source={require('../../../assets/logo.jpg')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="MngWell logo"
            />
            <AppText size="lg" weight="bold" color="navy" style={styles.brandName}>
              MngWell
            </AppText>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => navigation.navigate('Notifications')}
              style={[
                styles.alertsPill,
                alertCount > 0 && styles.alertsPillActive,
              ]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Notifications and reminder alerts"
            >
              <Ionicons
                name={alertCount > 0 ? 'notifications' : 'notifications-outline'}
                size={15}
                color={
                  alertCount > 0
                    ? theme.colors.primaryBlue
                    : theme.colors.deepNavy
                }
              />
              <AppText
                size="xs"
                weight="semibold"
                color={alertCount > 0 ? 'brand' : 'navy'}
              >
                {alertCount} {alertCount === 1 ? 'Alert' : 'Alerts'}
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate('Profile')}
              style={styles.avatarButton}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Profile"
            >
              <AppText size="xs" weight="bold" color="inverse">
                {initials}
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* B. Compact Welcome Section */}
        <View style={styles.welcomeBlock}>
          <AppText size="xl" weight="bold" color="navy" style={styles.greetingText}>
            {getTimeGreeting()}, {firstName}
          </AppText>
          <AppText size="sm" color="secondary">
            Know what matters. Do what&apos;s next.
          </AppText>
        </View>

        {dashboard?.partialWarning ? (
          <View style={styles.warningBanner}>
            <Ionicons
              name="information-circle-outline"
              size={16}
              color={theme.colors.secondaryText}
            />
            <AppText size="xs" color="secondary" style={styles.warningText}>
              {dashboard.partialWarning}
            </AppText>
          </View>
        ) : null}

        {/* New User Getting Started (only if new user) */}
        {isNewUser ? (
          <AppCard style={styles.onboardingCard}>
            <AppText size="md" weight="bold" color="navy" style={styles.onboardingTitle}>
              Get started with MngWell
            </AppText>
            <View style={styles.stepsList}>
              {ONBOARDING_STEPS.map((item) => (
                <View key={item.step} style={styles.stepRow}>
                  <View style={styles.stepBadge}>
                    <AppText size="xs" weight="bold" color="brand">
                      {item.step}
                    </AppText>
                  </View>
                  <View style={styles.stepContent}>
                    <AppText size="sm" weight="semibold" color="primary">
                      {item.title}
                    </AppText>
                    <AppText size="xs" color="secondary">
                      {item.description}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
            <PrimaryButton
              title="Add Your First Document"
              onPress={() =>
                navigation.navigate('Documents', { screen: 'DocumentUpload' })
              }
            />
          </AppCard>
        ) : null}

        {/* Desktop 2-column command row / Mobile stacked */}
        <View style={isWide ? styles.wideSplit : null}>
          {/* C. Priority / Needs Attention (Primary Focus) */}
          <FadeSlideIn
            delay={0}
            offset={8}
            style={[styles.section, isWide && styles.widePrimaryCol]}
          >
            <View style={styles.sectionHeaderRow}>
              <AppText size="sm" weight="bold" color="navy" style={styles.sectionHeading}>
                Needs Attention
              </AppText>
              {attentionItems.length > 1 ? (
                <Pressable onPress={() => navigation.navigate('Documents')} hitSlop={8}>
                  <AppText size="xs" weight="semibold" color="brand">
                    View All ({attentionItems.length})
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            {!primaryAttention ? (
              <View style={styles.caughtUpCard}>
                <View style={styles.caughtUpIcon}>
                  <Ionicons
                    name="checkmark-circle"
                    size={22}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <View style={styles.caughtUpInfo}>
                  <AppText size="sm" weight="bold" color="navy">
                    You&apos;re all caught up
                  </AppText>
                  <AppText size="xs" color="secondary">
                    No urgent expirations or pending actions right now.
                  </AppText>
                </View>
              </View>
            ) : (
              (() => {
                const urgency = getUrgencyStyle(primaryAttention.status);
                return (
                  <View
                    style={[
                      styles.priorityCard,
                      { borderColor: urgency.borderColor },
                    ]}
                  >
                    <View
                      style={[
                        styles.priorityAccentBar,
                        { backgroundColor: urgency.accent },
                      ]}
                    />
                    <View style={styles.priorityBody}>
                      <View style={styles.priorityTopRow}>
                        <View
                          style={[
                            styles.urgencyPill,
                            { backgroundColor: urgency.badgeBg },
                          ]}
                        >
                          <AppText
                            size="xs"
                            weight="bold"
                            style={{ color: urgency.badgeText }}
                          >
                            {primaryAttention.status}
                          </AppText>
                        </View>
                        <AppText size="xs" color="secondary" numberOfLines={1}>
                          {primaryAttention.category}
                        </AppText>
                      </View>

                      <AppText
                        size="lg"
                        weight="bold"
                        color="navy"
                        numberOfLines={1}
                        style={styles.priorityTitle}
                      >
                        {primaryAttention.name}
                      </AppText>

                      <AppText size="sm" color="secondary" style={styles.priorityMeta}>
                        {primaryAttention.deadline} · {primaryAttention.explanation}
                      </AppText>

                      <View style={styles.priorityActions}>
                        <Pressable
                          onPress={() => openDocumentRecord(primaryAttention.document)}
                          style={({ pressed }) => [
                            styles.priorityCta,
                            pressed && styles.priorityCtaPressed,
                          ]}
                          accessibilityRole="button"
                        >
                          <AppText size="sm" weight="semibold" color="inverse">
                            {primaryAttention.actionLabel || 'View Details'}
                          </AppText>
                          <Ionicons
                            name="arrow-forward"
                            size={15}
                            color={theme.colors.white}
                          />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })()
            )}

            {secondaryAttention.length > 0 ? (
              <View style={styles.secondaryAttentionList}>
                {secondaryAttention.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => openDocumentRecord(item.document)}
                    style={({ pressed }) => [
                      styles.secondaryAttentionRow,
                      pressed && styles.rowPressed,
                    ]}
                  >
                    <View style={styles.secondaryAttentionInfo}>
                      <AppText size="sm" weight="semibold" color="navy" numberOfLines={1}>
                        {item.name}
                      </AppText>
                      <AppText size="xs" color="secondary" numberOfLines={1}>
                        {item.deadline} · {item.explanation}
                      </AppText>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={theme.colors.secondaryText}
                    />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </FadeSlideIn>

          {/* E. Upcoming Dates (on wide screens sits beside Needs Attention) */}
          {isWide ? (
            <FadeSlideIn delay={60} offset={8} style={[styles.section, styles.wideSideCol]}>
              <UpcomingDatesSection
                items={visibleUpcoming}
                isNewUser={isNewUser}
                onViewCalendar={() => navigation.navigate('Notifications')}
                onOpenDoc={openDocumentRecord}
              />
            </FadeSlideIn>
          ) : null}
        </View>

        {/* D. Overview (Compact Secondary Stats) */}
        <FadeSlideIn delay={50} offset={8} style={styles.section}>
          <AppText size="sm" weight="bold" color="navy" style={styles.sectionHeading}>
            Overview
          </AppText>
          <View style={styles.statsGrid}>
            {overviewItems.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => handleStatPress(item.id)}
                style={({ pressed }) => [
                  styles.statTile,
                  { width: statTileWidth },
                  pressed && styles.tilePressed,
                ]}
              >
                <View style={styles.statTopRow}>
                  <View style={styles.statIconBadge}>
                    <Ionicons
                      name={item.icon}
                      size={16}
                      color={theme.colors.primaryBlue}
                    />
                  </View>
                  <AnimatedCounter
                    value={item.value}
                    size="xl"
                    weight="bold"
                    color="navy"
                  />
                </View>
                <AppText
                  size="xs"
                  weight="semibold"
                  color="primary"
                  numberOfLines={1}
                >
                  {item.label}
                </AppText>
              </Pressable>
            ))}
          </View>
        </FadeSlideIn>

        {/* E. Upcoming Dates (Mobile / Tablet stacked) */}
        {!isWide ? (
          <FadeSlideIn delay={90} offset={8} style={styles.section}>
            <UpcomingDatesSection
              items={visibleUpcoming}
              isNewUser={isNewUser}
              onViewCalendar={() => navigation.navigate('Notifications')}
              onOpenDoc={openDocumentRecord}
            />
          </FadeSlideIn>
        ) : null}

        {/* F. Quick Access (Compact Navigation Tiles) */}
        <View style={styles.section}>
          <AppText size="sm" weight="bold" color="navy" style={styles.sectionHeading}>
            Quick Access
          </AppText>
          <View style={styles.quickGrid}>
            {QUICK_ACCESS_ITEMS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => navigation.navigate(item.targetTab)}
                style={({ pressed }) => [
                  styles.quickTile,
                  { width: quickTileWidth },
                  pressed && styles.tilePressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={item.title}
              >
                <View style={styles.quickIconBadge}>
                  <Ionicons
                    name={item.icon}
                    size={17}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <View style={styles.quickTextWrap}>
                  <AppText
                    size="sm"
                    weight="semibold"
                    color="navy"
                    numberOfLines={1}
                  >
                    {item.title}
                  </AppText>
                  <AppText size="xs" color="secondary" numberOfLines={1}>
                    {item.subtitle}
                  </AppText>
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        {/* G. Minimal Closing Message */}
        <View style={styles.footer}>
          <AppText size="xs" color="muted" align="center">
            MngWell · Know what matters. Do what&apos;s next.
          </AppText>
        </View>
      </View>
    </ScreenContainer>
  );
}

function UpcomingDatesSection({ items, isNewUser, onViewCalendar, onOpenDoc }) {
  return (
    <>
      <View style={styles.sectionHeaderRow}>
        <AppText size="sm" weight="bold" color="navy" style={styles.sectionHeading}>
          Upcoming Dates
        </AppText>
        {items.length > 0 ? (
          <Pressable onPress={onViewCalendar} hitSlop={8}>
            <AppText size="xs" weight="semibold" color="brand">
              View Calendar
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyUpcoming}>
          <Ionicons
            name="calendar-outline"
            size={18}
            color={theme.colors.mutedText}
          />
          <AppText size="xs" color="secondary" style={styles.emptyUpcomingText}>
            {isNewUser
              ? 'Upcoming deadlines will appear here once records are added.'
              : 'No upcoming expiry dates scheduled.'}
          </AppText>
        </View>
      ) : (
        <View style={styles.upcomingList}>
          {items.map((item, index) => (
            <Pressable
              key={item.id}
              onPress={() => onOpenDoc(item.document)}
              style={({ pressed }) => [
                styles.upcomingRow,
                index < items.length - 1 && styles.rowDivider,
                pressed && styles.rowPressed,
              ]}
            >
              {item.document?.fileType === 'IMAGE' && item.document?.fileUrl ? (
                <Image
                  source={{ uri: item.document.fileUrl }}
                  style={styles.upcomingThumb}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.dateBadge}>
                  <Ionicons
                    name={
                      item.document?.fileType === 'IMAGE'
                        ? 'image-outline'
                        : 'document-text-outline'
                    }
                    size={20}
                    color={theme.colors.primaryBlue}
                  />
                </View>
              )}

              <View style={styles.upcomingInfo}>
                <AppText size="sm" weight="semibold" color="navy" numberOfLines={1}>
                  {item.title}
                </AppText>
                <AppText size="xs" color="secondary" numberOfLines={1}>
                  {item.category} · {item.date}
                </AppText>
              </View>

              <View style={styles.remainingPill}>
                <AppText size="xs" weight="semibold" color="navy">
                  {item.status}
                </AppText>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </>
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
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
    borderRadius: 6,
    marginRight: 8,
  },
  brandName: {
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  alertsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  alertsPillActive: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: '#C7D8FE',
  },
  avatarButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeBlock: {
    marginBottom: 18,
  },
  greetingText: {
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  warningText: {
    flex: 1,
  },
  onboardingCard: {
    marginBottom: 20,
    padding: 16,
    borderRadius: 14,
  },
  onboardingTitle: {
    marginBottom: 12,
  },
  stepsList: {
    gap: 10,
    marginBottom: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepContent: {
    flex: 1,
  },
  wideSplit: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'flex-start',
  },
  widePrimaryCol: {
    flex: 1.15,
  },
  wideSideCol: {
    flex: 1,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.1,
    marginBottom: 8,
  },
  priorityCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.white,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  priorityAccentBar: {
    width: 4,
  },
  priorityBody: {
    flex: 1,
    padding: 16,
  },
  priorityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  urgencyPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  priorityTitle: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 4,
  },
  priorityMeta: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  priorityActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priorityCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primaryBlue,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  priorityCtaPressed: {
    backgroundColor: theme.colors.secondaryBlue,
    transform: [{ scale: 0.985 }],
  },
  secondaryAttentionList: {
    marginTop: 8,
    backgroundColor: theme.colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  secondaryAttentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  secondaryAttentionInfo: {
    flex: 1,
    marginRight: 8,
  },
  caughtUpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
  },
  caughtUpIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caughtUpInfo: {
    flex: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statTile: {
    width: '48.4%',
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  statTileTablet: {
    width: '23.8%',
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingList: {
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  rowPressed: {
    backgroundColor: theme.colors.background,
  },
  upcomingThumb: {
    width: 42,
    height: 42,
    borderRadius: 10,
    marginRight: 12,
    backgroundColor: theme.colors.background,
  },
  dateBadge: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  upcomingInfo: {
    flex: 1,
    marginRight: 8,
  },
  remainingPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  emptyUpcoming: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
  },
  emptyUpcomingText: {
    flex: 1,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickTile: {
    width: '48.4%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.white,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  quickTileTablet: {
    width: '32%',
  },
  quickIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTextWrap: {
    flex: 1,
  },
  tilePressed: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: '#C7D8FE',
  },
  footer: {
    paddingTop: 4,
    paddingBottom: 12,
  },
  errorWrapper: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: theme.spacing.xl,
  },
  errorCard: {
    padding: theme.spacing.lg,
    alignItems: 'center',
  },
  errorIcon: {
    marginBottom: theme.spacing.sm,
  },
  errorTitle: {
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  errorText: {
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
});
