import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../theme';

import AdminHomeScreen from '../screens/admin/AdminHomeScreen';
import AdminUsersScreen from '../screens/admin/AdminUsersScreen';
import AdminUserDetailsScreen from '../screens/admin/AdminUserDetailsScreen';
import AdminInvoicesScreen from '../screens/admin/AdminInvoicesScreen';
import AdminInvoiceDetailsScreen from '../screens/admin/AdminInvoiceDetailsScreen';
import AdminCreateInvoiceScreen from '../screens/admin/AdminCreateInvoiceScreen';
import AdminPlansScreen from '../screens/admin/AdminPlansScreen';
import AdminEditPlanScreen from '../screens/admin/AdminEditPlanScreen';
import AdminGuidesScreen from '../screens/admin/AdminGuidesScreen';
import AdminGuideDetailsScreen from '../screens/admin/AdminGuideDetailsScreen';
import AdminCreateGuideScreen from '../screens/admin/AdminCreateGuideScreen';
import AdminEditGuideScreen from '../screens/admin/AdminEditGuideScreen';
import AdminAnnouncementsScreen from '../screens/admin/AdminAnnouncementsScreen';
import AdminAnnouncementDetailsScreen from '../screens/admin/AdminAnnouncementDetailsScreen';
import AdminCreateAnnouncementScreen from '../screens/admin/AdminCreateAnnouncementScreen';
import AdminWhatsAppScreen from '../screens/admin/AdminWhatsAppScreen';
import AdminWhatsAppQRScreen from '../screens/admin/AdminWhatsAppQRScreen';
import AdminWhatsAppLogsScreen from '../screens/admin/AdminWhatsAppLogsScreen';
import AdminWhatsAppRemindersScreen from '../screens/admin/AdminWhatsAppRemindersScreen';
import AdminSupportScreen from '../screens/admin/AdminSupportScreen';
import AdminSupportDetailsScreen from '../screens/admin/AdminSupportDetailsScreen';
import AdminActivityLogsScreen from '../screens/admin/AdminActivityLogsScreen';
import AdminSettingsScreen from '../screens/admin/AdminSettingsScreen';
import AdminEditProfileScreen from '../screens/admin/AdminEditProfileScreen';
import AdminChangePasswordScreen from '../screens/admin/AdminChangePasswordScreen';

const Tab = createBottomTabNavigator();
const OverviewStack = createNativeStackNavigator();
const UsersStack = createNativeStackNavigator();
const InvoicesStack = createNativeStackNavigator();
const SupportStack = createNativeStackNavigator();
const SettingsStack = createNativeStackNavigator();

function AdminOverviewNavigator() {
  return (
    <OverviewStack.Navigator
      initialRouteName="AdminHome"
      screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 240 }}
    >
      <OverviewStack.Screen name="AdminHome" component={AdminHomeScreen} />
      <OverviewStack.Screen name="AdminUsers" component={AdminUsersScreen} />
      <OverviewStack.Screen name="AdminUserDetails" component={AdminUserDetailsScreen} />
      <OverviewStack.Screen name="AdminInvoices" component={AdminInvoicesScreen} />
      <OverviewStack.Screen name="AdminInvoiceDetails" component={AdminInvoiceDetailsScreen} />
      <OverviewStack.Screen name="AdminCreateInvoice" component={AdminCreateInvoiceScreen} />
      <OverviewStack.Screen name="AdminPlans" component={AdminPlansScreen} />
      <OverviewStack.Screen name="AdminEditPlan" component={AdminEditPlanScreen} />
      <OverviewStack.Screen name="AdminGuides" component={AdminGuidesScreen} />
      <OverviewStack.Screen name="AdminGuideDetails" component={AdminGuideDetailsScreen} />
      <OverviewStack.Screen name="AdminCreateGuide" component={AdminCreateGuideScreen} />
      <OverviewStack.Screen name="AdminEditGuide" component={AdminEditGuideScreen} />
      <OverviewStack.Screen name="AdminAnnouncements" component={AdminAnnouncementsScreen} />
      <OverviewStack.Screen name="AdminAnnouncementDetails" component={AdminAnnouncementDetailsScreen} />
      <OverviewStack.Screen name="AdminCreateAnnouncement" component={AdminCreateAnnouncementScreen} />
      <OverviewStack.Screen name="AdminWhatsApp" component={AdminWhatsAppScreen} />
      <OverviewStack.Screen name="AdminWhatsAppQR" component={AdminWhatsAppQRScreen} />
      <OverviewStack.Screen name="AdminWhatsAppLogs" component={AdminWhatsAppLogsScreen} />
      <OverviewStack.Screen name="AdminWhatsAppReminders" component={AdminWhatsAppRemindersScreen} />
      <OverviewStack.Screen name="AdminSupport" component={AdminSupportScreen} />
      <OverviewStack.Screen name="AdminSupportDetails" component={AdminSupportDetailsScreen} />
      <OverviewStack.Screen name="AdminActivityLogs" component={AdminActivityLogsScreen} />
      <OverviewStack.Screen name="AdminSettings" component={AdminSettingsScreen} />
      <OverviewStack.Screen name="AdminEditProfile" component={AdminEditProfileScreen} />
      <OverviewStack.Screen name="AdminChangePassword" component={AdminChangePasswordScreen} />
    </OverviewStack.Navigator>
  );
}

function AdminUsersNavigator() {
  return (
    <UsersStack.Navigator screenOptions={{ headerShown: false }}>
      <UsersStack.Screen name="AdminUsers" component={AdminUsersScreen} />
      <UsersStack.Screen name="AdminUserDetails" component={AdminUserDetailsScreen} />
    </UsersStack.Navigator>
  );
}

function AdminInvoicesNavigator() {
  return (
    <InvoicesStack.Navigator screenOptions={{ headerShown: false }}>
      <InvoicesStack.Screen name="AdminInvoices" component={AdminInvoicesScreen} />
      <InvoicesStack.Screen name="AdminInvoiceDetails" component={AdminInvoiceDetailsScreen} />
      <InvoicesStack.Screen name="AdminCreateInvoice" component={AdminCreateInvoiceScreen} />
    </InvoicesStack.Navigator>
  );
}

function AdminSupportNavigator() {
  return (
    <SupportStack.Navigator screenOptions={{ headerShown: false }}>
      <SupportStack.Screen name="AdminSupport" component={AdminSupportScreen} />
      <SupportStack.Screen name="AdminSupportDetails" component={AdminSupportDetailsScreen} />
    </SupportStack.Navigator>
  );
}

function AdminSettingsNavigator() {
  return (
    <SettingsStack.Navigator screenOptions={{ headerShown: false }}>
      <SettingsStack.Screen name="AdminSettings" component={AdminSettingsScreen} />
      <SettingsStack.Screen name="AdminEditProfile" component={AdminEditProfileScreen} />
      <SettingsStack.Screen name="AdminChangePassword" component={AdminChangePasswordScreen} />
    </SettingsStack.Navigator>
  );
}

const ADMIN_TAB_ICONS = {
  Overview: { active: 'grid', inactive: 'grid-outline' },
  Users: { active: 'people', inactive: 'people-outline' },
  Invoices: { active: 'receipt', inactive: 'receipt-outline' },
  Support: { active: 'help-buoy', inactive: 'help-buoy-outline' },
  Settings: { active: 'settings', inactive: 'settings-outline' },
};

export default function AdminNavigator() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);

  return (
    <Tab.Navigator
      initialRouteName="Overview"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primaryBlue,
        tabBarInactiveTintColor: theme.colors.secondaryText,
        tabBarAllowFontScaling: false,
        tabBarStyle: {
          backgroundColor: theme.colors.white,
          borderTopColor: theme.colors.border,
          borderTopWidth: theme.layout.borderWidth,
          height: 56 + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: 6,
        },
        tabBarItemStyle: {
          paddingHorizontal: 2,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: theme.typography.fontWeight.medium,
        },
        tabBarIcon: ({ focused, color }) => {
          const iconSet = ADMIN_TAB_ICONS[route.name];
          const iconName = focused ? iconSet.active : iconSet.inactive;
          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Overview" component={AdminOverviewNavigator} />
      <Tab.Screen name="Users" component={AdminUsersNavigator} />
      <Tab.Screen name="Invoices" component={AdminInvoicesNavigator} />
      <Tab.Screen name="Support" component={AdminSupportNavigator} />
      <Tab.Screen name="Settings" component={AdminSettingsNavigator} />
    </Tab.Navigator>
  );
}
