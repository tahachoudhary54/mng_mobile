import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText, FadeSlideIn, ScreenContainer } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { theme } from '../../theme';

function buildDisplayUser(authUser) {
  const fullName = authUser?.name || authUser?.fullName || 'MngWell User';
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : fullName.slice(0, 2).toUpperCase() || 'MW';
  const planId = authUser?.planId || 'free';
  return {
    fullName,
    initials,
    email: authUser?.email || '',
    phone: authUser?.phone || 'No phone added',
    planId,
    currentPlanName: planId === 'premium' ? 'Premium' : 'Free',
    planExpiresAt: authUser?.planExpiresAt || null,
    createdAt: authUser?.createdAt || null,
  };
}

function formatPlanDate(dateValue) {
  if (!dateValue) return '';
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return String(dateValue);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function SettingsRow({ label, description, icon, onPress, isLast = false }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowDivider,
        pressed && styles.rowPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.rowIconBox}>
        <Ionicons name={icon} size={17} color={theme.colors.primaryBlue} />
      </View>
      <View style={styles.rowTextWrap}>
        <AppText size="sm" weight="semibold" color="navy">
          {label}
        </AppText>
        {description ? (
          <AppText size="xs" color="secondary" numberOfLines={1}>
            {description}
          </AppText>
        ) : null}
      </View>
      <Ionicons
        name="chevron-forward"
        size={16}
        color={theme.colors.mutedText}
      />
    </Pressable>
  );
}

export default function ProfileScreen({ navigation }) {
  const { user: authUser, logout, refreshUser } = useAuth();
  const { width } = useWindowDimensions();
  const [user, setUser] = useState(() => buildDisplayUser(authUser));

  useEffect(() => {
    setUser(buildDisplayUser(authUser));
  }, [authUser]);

  useFocusEffect(
    useCallback(() => {
      refreshUser?.();
    }, [refreshUser])
  );

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of MngWell?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: () => {
          logout();
        },
      },
    ]);
  };

  const isWide = width >= 860;
  const isPremium = user.planId === 'premium';

  const openEditProfile = () => {
    navigation.navigate('EditProfile', {
      user,
      onSave: (updated) => setUser(updated),
    });
  };

  const openPlans = () => {
    navigation.navigate('Plans', {
      currentPlanId: authUser?.planId || 'free',
    });
  };

  const IdentityAndPlanColumn = (
    <View style={isWide ? styles.wideLeftCol : null}>
      {/* User Identity Card */}
      <FadeSlideIn duration={240} offset={8}>
        <View style={styles.identityCard}>
          <View style={styles.identityTop}>
            <View style={styles.avatar}>
              <AppText size="xl" weight="bold" color="inverse">
                {user.initials}
              </AppText>
            </View>
            <View style={styles.identityInfo}>
              <View style={styles.nameBadgeRow}>
                <AppText
                  size="lg"
                  weight="bold"
                  color="navy"
                  numberOfLines={1}
                  style={styles.fullName}
                >
                  {user.fullName}
                </AppText>
                <View style={styles.planPill}>
                  <AppText size="xs" weight="bold" color="brand">
                    {user.currentPlanName}
                  </AppText>
                </View>
              </View>
              {user.email ? (
                <AppText size="xs" color="secondary" numberOfLines={1}>
                  {user.email}
                </AppText>
              ) : null}
              <AppText size="xs" color="secondary" numberOfLines={1}>
                {user.phone}
              </AppText>
            </View>
          </View>

          <View style={styles.identityFooter}>
            {user.createdAt ? (
              <AppText size="xs" color="muted" numberOfLines={1}>
                Member since {formatPlanDate(user.createdAt)}
              </AppText>
            ) : (
              <View />
            )}
            <Pressable
              onPress={openEditProfile}
              style={({ pressed }) => [
                styles.editProfileBtn,
                pressed && styles.editProfileBtnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Edit Profile"
            >
              <Ionicons
                name="pencil-outline"
                size={14}
                color={theme.colors.primaryBlue}
              />
              <AppText size="xs" weight="semibold" color="brand">
                Edit Profile
              </AppText>
            </Pressable>
          </View>
        </View>
      </FadeSlideIn>

      {/* Subscription Card */}
      <FadeSlideIn delay={40} duration={240} offset={8}>
        <View style={styles.subscriptionCard}>
          <View style={styles.subTopRow}>
            <View style={styles.subTitleRow}>
              <View style={styles.subIconBox}>
                <Ionicons
                  name="card-outline"
                  size={17}
                  color={theme.colors.primaryBlue}
                />
              </View>
              <View>
                <AppText size="sm" weight="bold" color="navy">
                  {user.currentPlanName} Plan
                </AppText>
                <AppText size="xs" color="secondary">
                  {user.planExpiresAt
                    ? `Active · Valid until ${formatPlanDate(user.planExpiresAt)}`
                    : 'Active subscription'}
                </AppText>
              </View>
            </View>

            <Pressable
              onPress={openPlans}
              style={({ pressed }) => [
                styles.planActionBtn,
                pressed && styles.planActionBtnPressed,
              ]}
              accessibilityRole="button"
            >
              <AppText size="xs" weight="semibold" color="inverse">
                {isPremium ? 'Manage' : 'Upgrade'}
              </AppText>
            </Pressable>
          </View>
        </View>
      </FadeSlideIn>
    </View>
  );

  const SettingsSectionsColumn = (
    <View style={isWide ? styles.wideRightCol : null}>
      {/* Account */}
      <AppText size="xs" weight="bold" color="secondary" style={styles.sectionLabel}>
        ACCOUNT
      </AppText>
      <View style={styles.sectionCard}>
        <SettingsRow
          label="Edit Profile"
          description="Update your name, email, and phone"
          icon="person-outline"
          onPress={openEditProfile}
        />
        <SettingsRow
          label="Password & Security"
          description="Change your account password"
          icon="lock-closed-outline"
          isLast
          onPress={() => navigation.navigate('ChangePassword')}
        />
      </View>

      {/* Preferences */}
      <AppText size="xs" weight="bold" color="secondary" style={styles.sectionLabel}>
        PREFERENCES
      </AppText>
      <View style={styles.sectionCard}>
        <SettingsRow
          label="Notification Settings"
          description="Alerts, announcements, and channels"
          icon="notifications-outline"
          onPress={() => navigation.navigate('Notifications')}
        />
        <SettingsRow
          label="Reminder Settings"
          description="Per-document expiry schedules"
          icon="alarm-outline"
          isLast
          onPress={() =>
            navigation.navigate('Notifications', { screen: 'Reminders' })
          }
        />
      </View>

      {/* Subscription & Billing */}
      <AppText size="xs" weight="bold" color="secondary" style={styles.sectionLabel}>
        SUBSCRIPTION &amp; BILLING
      </AppText>
      <View style={styles.sectionCard}>
        <SettingsRow
          label="My Plan"
          description="Explore plans and subscription status"
          icon="card-outline"
          onPress={openPlans}
        />
        <SettingsRow
          label="Billing History"
          description="View invoices and payment records"
          icon="receipt-outline"
          isLast
          onPress={() => navigation.navigate('BillingHistory')}
        />
      </View>

      {/* Support & Legal */}
      <AppText size="xs" weight="bold" color="secondary" style={styles.sectionLabel}>
        SUPPORT &amp; LEGAL
      </AppText>
      <View style={styles.sectionCard}>
        <SettingsRow
          label="Help & Support"
          description="Contact MngWell support"
          icon="help-circle-outline"
          onPress={() => navigation.navigate('Support')}
        />
        <SettingsRow
          label="Privacy Policy"
          icon="shield-checkmark-outline"
          onPress={() =>
            navigation.navigate('InfoDocument', { pageKey: 'privacy' })
          }
        />
        <SettingsRow
          label="Terms & Conditions"
          icon="document-text-outline"
          onPress={() =>
            navigation.navigate('InfoDocument', { pageKey: 'terms' })
          }
        />
        <SettingsRow
          label="About MngWell"
          icon="information-circle-outline"
          isLast
          onPress={() =>
            navigation.navigate('InfoDocument', { pageKey: 'about' })
          }
        />
      </View>

      {/* Separated Log Out */}
      <Pressable
        onPress={handleLogout}
        style={({ pressed }) => [
          styles.logoutButton,
          pressed && styles.logoutButtonPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Log Out"
      >
        <Ionicons name="log-out-outline" size={18} color={theme.colors.error} />
        <AppText size="sm" weight="bold" color="error">
          Log Out
        </AppText>
      </Pressable>
    </View>
  );

  return (
    <ScreenContainer scrollable edges={['top']}>
      <View style={[styles.container, isWide && styles.containerWide]}>
        {/* Page Header */}
        <View style={styles.header}>
          <AppText size="xxl" weight="bold" color="navy" style={styles.pageTitle}>
            My Account
          </AppText>
          <AppText size="sm" color="secondary">
            Manage your profile and preferences.
          </AppText>
        </View>

        {isWide ? (
          <View style={styles.wideSplit}>
            {IdentityAndPlanColumn}
            {SettingsSectionsColumn}
          </View>
        ) : (
          <>
            {IdentityAndPlanColumn}
            {SettingsSectionsColumn}
          </>
        )}
      </View>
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
    marginBottom: 16,
  },
  pageTitle: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    marginBottom: 2,
  },
  wideSplit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  wideLeftCol: {
    flex: 0.95,
  },
  wideRightCol: {
    flex: 1.25,
  },
  identityCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 16,
    marginBottom: 12,
    ...theme.shadows.subtle,
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: theme.colors.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityInfo: {
    flex: 1,
    gap: 2,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  fullName: {
    flexShrink: 1,
  },
  planPill: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  identityFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: theme.colors.lightBlue,
  },
  editProfileBtnPressed: {
    opacity: 0.85,
  },
  subscriptionCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D6E2FF',
    padding: 14,
    marginBottom: 18,
  },
  subTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  subTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  subIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planActionBtn: {
    backgroundColor: theme.colors.primaryBlue,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 9,
  },
  planActionBtnPressed: {
    backgroundColor: theme.colors.secondaryBlue,
  },
  sectionLabel: {
    fontSize: 11,
    letterSpacing: 0.6,
    marginBottom: 7,
    marginLeft: 2,
  },
  sectionCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  rowPressed: {
    backgroundColor: theme.colors.background,
  },
  rowIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  rowTextWrap: {
    flex: 1,
    marginRight: 8,
  },
  logoutButton: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  logoutButtonPressed: {
    opacity: 0.85,
  },
});
