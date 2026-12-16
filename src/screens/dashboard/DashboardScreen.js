import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import {
  EXPLORE_MODULES,
  ONBOARDING_STEPS,
} from '../../constants/dashboardConfig';
import { useAuth } from '../../context/AuthContext';
import { fetchDashboardData } from '../../services/dashboardService';
import { theme } from '../../theme';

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

export default function DashboardScreen({ navigation }) {
  const { user, token, logout } = useAuth();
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

  if (loading && !dashboard) {
    return (
      <ScreenContainer edges={['top']}>
        <View style={styles.loadingWrapper}>
          <LoadingIndicator message="Loading your MngWell dashboard..." />
        </View>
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

  const isNewUser = Boolean(dashboard?.isNewUser);
  const overviewItems = dashboard?.overview || [];
  const attentionItems = dashboard?.needsAttention || [];
  const upcomingItems = dashboard?.upcomingDates || [];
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
      {/* A. Dashboard Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.brandRow}>
            <Image
              source={require('../../../assets/logo.jpg')}
              style={styles.logo}
              resizeMode="contain"
            />
            <AppText size="lg" weight="bold" color="navy">
              MngWell
            </AppText>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => navigation.navigate('Notifications')}
              style={[
                styles.alertsPill,
                (dashboard?.alertCount || 0) > 0 && styles.alertsPillActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Notifications and reminder alerts"
            >
              <Ionicons
                name="notifications-outline"
                size={16}
                color={
                  (dashboard?.alertCount || 0) > 0
                    ? theme.colors.primaryBlue
                    : theme.colors.deepNavy
                }
              />
              <AppText
                size="xs"
                weight="semibold"
                color={(dashboard?.alertCount || 0) > 0 ? 'brand' : 'navy'}
              >
                {dashboard?.alertCount || 0}{' '}
                {(dashboard?.alertCount || 0) === 1 ? 'Alert' : 'Alerts'}
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate('Profile')}
              style={styles.avatarButton}
              accessibilityRole="button"
              accessibilityLabel="Profile"
            >
              <AppText size="xs" weight="bold" color="inverse">
                {initials}
              </AppText>
            </Pressable>
          </View>
        </View>

        <View style={styles.greetingBlock}>
          <AppText size="xl" weight="bold" color="navy">
            {getTimeGreeting()}, {firstName}
          </AppText>
          <AppText size="sm" color="secondary" style={styles.supportingText}>
            Your personal documents, responsibilities and important dates — all in one place.
          </AppText>
        </View>
      </View>

      {dashboard?.partialWarning ? (
        <AppCard style={styles.warningBanner}>
          <AppText size="xs" color="secondary">
            {dashboard.partialWarning}
          </AppText>
        </AppCard>
      ) : null}

      {/* B. Welcome / Getting Started (New User) or Compact Welcome (Existing User) */}
      {isNewUser ? (
        <AppCard style={styles.onboardingCard}>
          <AppText size="lg" weight="bold" color="navy" style={styles.onboardingTitle}>
            Welcome to MngWell
          </AppText>
          <AppText size="sm" color="secondary" style={styles.onboardingDesc}>
            Let's bring your important documents, assets and responsibilities together. MngWell will help you keep track of what matters and what needs attention.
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
                  <AppText size="xs" color="secondary" style={styles.stepDesc}>
                    {item.description}
                  </AppText>
                </View>
              </View>
            ))}
          </View>

          <PrimaryButton
            title="Add Your First Document"
            onPress={() => navigation.navigate('Documents')}
          />
        </AppCard>
      ) : null}

      {/* C. Overview Summary */}
      <View style={styles.section}>
        <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
          Overview
        </AppText>
        <View style={styles.grid}>
          {overviewItems.map((item) => (
            <AppCard key={item.id} style={styles.summaryCard}>
              <View style={styles.summaryTop}>
                <View style={styles.summaryIconBadge}>
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={theme.colors.primaryBlue}
                  />
                </View>
                <AppText size="xxl" weight="bold" color="navy">
                  {item.value}
                </AppText>
              </View>
              <AppText size="sm" weight="semibold" color="primary" numberOfLines={1}>
                {item.label}
              </AppText>
              <AppText size="xs" color="secondary" numberOfLines={1}>
                {item.subtitle}
              </AppText>
            </AppCard>
          ))}
        </View>
      </View>

      {/* C2. Quick Tools: Renewal Guidance & My Assets */}
      <View style={styles.section}>
        <View style={styles.grid}>
          <Pressable
            onPress={() => navigation.navigate('RenewalGuidance')}
            style={({ pressed }) => [
              styles.toolCard,
              pressed && styles.toolCardPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open Renewal Guidance"
          >
            <View style={styles.toolTopRow}>
              <View style={styles.summaryIconBadge}>
                <Ionicons
                  name="compass-outline"
                  size={18}
                  color={theme.colors.primaryBlue}
                />
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.primaryBlue}
              />
            </View>
            <AppText size="sm" weight="bold" color="navy" numberOfLines={1}>
              Renewal Guidance
            </AppText>
            <AppText size="xs" color="secondary" numberOfLines={1}>
              Step-by-step checklists
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('MyAssets')}
            style={({ pressed }) => [
              styles.toolCard,
              pressed && styles.toolCardPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open My Assets"
          >
            <View style={styles.toolTopRow}>
              <View style={styles.summaryIconBadge}>
                <Ionicons
                  name="cube-outline"
                  size={18}
                  color={theme.colors.primaryBlue}
                />
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.primaryBlue}
              />
            </View>
            <AppText size="sm" weight="bold" color="navy" numberOfLines={1}>
              My Assets
            </AppText>
            <AppText size="xs" color="secondary" numberOfLines={1}>
              Warranties & schedules
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* D. Needs Attention */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <AppText size="md" weight="semibold" color="navy">
            Needs Attention
          </AppText>
          {attentionItems.length > 0 ? (
            <Pressable onPress={() => navigation.navigate('Documents')} hitSlop={8}>
              <AppText size="sm" weight="medium" color="brand">
                View All
              </AppText>
            </Pressable>
          ) : null}
        </View>

        {attentionItems.length === 0 ? (
          <AppCard style={styles.emptyCard}>
            <AppText size="md" weight="semibold" color="navy" style={styles.emptyTitle}>
              You're all caught up!
            </AppText>
            <AppText size="sm" color="secondary">
              No documents or responsibilities currently need your attention.
            </AppText>
          </AppCard>
        ) : (
          attentionItems.map((item) => (
            <AppCard key={item.id} style={styles.listCard}>
              <View style={styles.attentionTop}>
                <View style={styles.attentionInfo}>
                  <AppText size="md" weight="semibold" color="primary">
                    {item.name}
                  </AppText>
                  <AppText size="xs" color="secondary" style={styles.metaText}>
                    {item.category} · {item.deadline}
                  </AppText>
                </View>
                <View style={styles.statusBadge}>
                  <AppText size="xs" weight="semibold" color="brand">
                    {item.status}
                  </AppText>
                </View>
              </View>
              <AppText size="sm" color="secondary" style={styles.explanationText}>
                {item.explanation}
              </AppText>
              <View style={styles.attentionFooter}>
                <SecondaryButton
                  title={item.actionLabel}
                  onPress={() => openDocumentRecord(item.document)}
                  style={styles.smallActionBtn}
                />
              </View>
            </AppCard>
          ))
        )}
      </View>

      {/* E. Upcoming Dates */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <AppText size="md" weight="semibold" color="navy">
            Upcoming Dates
          </AppText>
          {upcomingItems.length > 0 ? (
            <Pressable onPress={() => navigation.navigate('Notifications')} hitSlop={8}>
              <AppText size="sm" weight="medium" color="brand">
                View Calendar
              </AppText>
            </Pressable>
          ) : null}
        </View>

        {upcomingItems.length === 0 ? (
          <AppCard style={styles.emptyCard}>
            <AppText size="sm" color="secondary">
              {isNewUser
                ? 'Upcoming deadlines will appear here once records have been added.'
                : 'No upcoming expiry dates or reminders are scheduled.'}
            </AppText>
          </AppCard>
        ) : (
          <AppCard padded={false}>
            {upcomingItems.map((item, index) => (
              <Pressable
                key={item.id}
                onPress={() => openDocumentRecord(item.document)}
                style={[
                  styles.compactRow,
                  index < upcomingItems.length - 1 && styles.rowDivider,
                ]}
              >
                {item.document?.fileType === 'IMAGE' && item.document?.fileUrl ? (
                  <Image
                    source={{ uri: item.document.fileUrl }}
                    style={styles.upcomingThumb}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.dateBox}>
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
                <View style={styles.compactInfo}>
                  <AppText size="sm" weight="semibold" color="primary">
                    {item.title}
                  </AppText>
                  <AppText size="xs" color="secondary">
                    {item.category} · {item.date}
                  </AppText>
                </View>
                <View style={styles.expiryBadge}>
                  <AppText size="xs" weight="medium" color="navy">
                    {item.status}
                  </AppText>
                </View>
              </Pressable>
            ))}
          </AppCard>
        )}
      </View>

      {/* F. Explore MngWell */}
      <View style={styles.section}>
        <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
          Explore MngWell
        </AppText>
        {EXPLORE_MODULES.map((mod) => (
          <AppCard key={mod.id} style={styles.exploreCard}>
            <View style={styles.exploreHeader}>
              <View style={styles.exploreIconBadge}>
                <Ionicons
                  name={mod.icon}
                  size={18}
                  color={theme.colors.primaryBlue}
                />
              </View>
              <AppText size="md" weight="semibold" color="navy">
                {mod.title}
              </AppText>
            </View>
            <AppText size="sm" color="secondary" style={styles.exploreDesc}>
              {mod.description}
            </AppText>
            <Pressable
              onPress={() => navigation.navigate(mod.targetTab)}
              style={styles.exploreLink}
              hitSlop={8}
            >
              <AppText size="sm" weight="semibold" color="brand">
                {mod.cta} →
              </AppText>
            </Pressable>
          </AppCard>
        ))}
      </View>

      {/* G. Personal Management Summary */}
      <View style={styles.summaryFooter}>
        <AppText size="md" weight="semibold" color="navy" style={styles.summaryFooterTitle}>
          Your life, better organized.
        </AppText>
        <AppText size="sm" color="secondary">
          From important documents to warranties, renewals and responsibilities, MngWell helps you understand what you own, what needs attention and what comes next.
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: theme.spacing.lg,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 30,
    height: 30,
    marginRight: theme.spacing.sm,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  modeToggle: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
  },
  loadingWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  warningBanner: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.sm + 2,
    backgroundColor: theme.colors.lightBlue,
  },
  alertDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.error,
  },
  alertsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: theme.spacing.sm + 4,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  alertsPillActive: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: '#C7D7FE',
  },
  avatarButton: {
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetingBlock: {
    gap: theme.spacing.xs,
  },
  supportingText: {
    lineHeight: 20,
  },
  onboardingCard: {
    marginBottom: theme.spacing.lg,
    padding: theme.spacing.lg,
  },
  onboardingTitle: {
    marginBottom: theme.spacing.xs,
  },
  onboardingDesc: {
    marginBottom: theme.spacing.md,
  },
  stepsList: {
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.sm,
  },
  stepContent: {
    flex: 1,
  },
  stepDesc: {
    marginTop: 2,
  },
  section: {
    marginBottom: theme.spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  summaryCard: {
    width: '48.5%',
    padding: theme.spacing.md,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.xs,
  },
  summaryIconBadge: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolCard: {
    width: '48.5%',
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    ...theme.shadows.subtle,
  },
  toolCardPressed: {
    backgroundColor: theme.colors.background,
  },
  toolTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  emptyCard: {
    padding: theme.spacing.md,
  },
  emptyTitle: {
    marginBottom: theme.spacing.xs,
  },
  listCard: {
    marginBottom: theme.spacing.sm,
  },
  attentionTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  attentionInfo: {
    flex: 1,
  },
  metaText: {
    marginTop: 2,
  },
  statusBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
  },
  explanationText: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  attentionFooter: {
    alignItems: 'flex-start',
  },
  smallActionBtn: {
    height: 36,
    paddingHorizontal: theme.spacing.md,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  rowDivider: {
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  dateBox: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.md,
  },
  upcomingThumb: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    marginRight: theme.spacing.md,
  },
  compactInfo: {
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  expiryBadge: {
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.sm,
  },
  exploreCard: {
    marginBottom: theme.spacing.sm,
  },
  exploreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  exploreIconBadge: {
    width: 30,
    height: 30,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.sm,
  },
  exploreDesc: {
    marginBottom: theme.spacing.sm,
  },
  exploreLink: {
    alignSelf: 'flex-start',
  },
  summaryFooter: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  summaryFooterTitle: {
    marginBottom: theme.spacing.xs,
  },
});
