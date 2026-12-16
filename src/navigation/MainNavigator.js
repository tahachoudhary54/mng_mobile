import React, { useEffect, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/apiClient';
import { NOTIFICATION_ENDPOINTS } from '../config/api';
import HomeNavigator from './HomeNavigator';
import DocumentsNavigator from './DocumentsNavigator';
import SmartHelperScreen from '../screens/assistant/SmartHelperScreen';
import NotificationsNavigator from './NotificationsNavigator';
import ProfileNavigator from './ProfileNavigator';
import { theme } from '../theme';

const Tab = createBottomTabNavigator();

const TAB_ICONS = {
  Home: { active: 'home', inactive: 'home-outline' },
  Documents: { active: 'folder', inactive: 'folder-outline' },
  'Smart Helper': { active: 'sparkles', inactive: 'sparkles-outline' },
  Notifications: { active: 'notifications', inactive: 'notifications-outline' },
  Profile: { active: 'person', inactive: 'person-outline' },
};

export default function MainNavigator() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);
  const [reminderAlertCount, setReminderAlertCount] = useState(0);

  useEffect(() => {
    let active = true;
    if (!token) {
      setReminderAlertCount(0);
      return undefined;
    }
    apiRequest(NOTIFICATION_ENDPOINTS.LIST, { method: 'GET', token })
      .then((res) => {
        if (!active) return;
        const count = Array.isArray(res?.expiryReminders)
          ? res.expiryReminders.length
          : 0;
        setReminderAlertCount(count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Tab.Navigator
      initialRouteName="Home"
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
          const iconSet = TAB_ICONS[route.name];
          const iconName = focused ? iconSet.active : iconSet.inactive;
          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeNavigator} />
      <Tab.Screen name="Documents" component={DocumentsNavigator} />
      <Tab.Screen name="Smart Helper" component={SmartHelperScreen} />
      <Tab.Screen
        name="Notifications"
        component={NotificationsNavigator}
        options={{
          tabBarBadge: reminderAlertCount > 0 ? reminderAlertCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: theme.colors.primaryBlue,
            color: theme.colors.white,
            fontSize: 10,
          },
        }}
      />
      <Tab.Screen name="Profile" component={ProfileNavigator} />
    </Tab.Navigator>
  );
}
