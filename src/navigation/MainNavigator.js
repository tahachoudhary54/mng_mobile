import React, { useEffect, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/apiClient';
import { NOTIFICATION_ENDPOINTS } from '../config/api';
import FloatingTabBar from '../components/FloatingTabBar';
import HomeNavigator from './HomeNavigator';
import DocumentsNavigator from './DocumentsNavigator';
import SmartHelperScreen from '../screens/assistant/SmartHelperScreen';
import NotificationsNavigator from './NotificationsNavigator';
import ProfileNavigator from './ProfileNavigator';
import { theme } from '../theme';
import { LanguageProvider } from '../context/LanguageContext';

const Tab = createBottomTabNavigator();

export default function MainNavigator() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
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

  const bottomClearance = 82 + Math.max(insets.bottom, 10);

  return (
    <LanguageProvider>
      <Tab.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerShown: false,
          animation: 'shift',
          sceneStyle: {
            backgroundColor: theme.colors.background,
            paddingBottom: bottomClearance,
          },
        }}
        tabBar={(props) => (
          <FloatingTabBar
            {...props}
            reminderAlertCount={reminderAlertCount}
          />
        )}
      >
        <Tab.Screen name="Home" component={HomeNavigator} />
        <Tab.Screen name="Documents" component={DocumentsNavigator} />
        <Tab.Screen name="Smart Helper" component={SmartHelperScreen} />
        <Tab.Screen name="Notifications" component={NotificationsNavigator} />
        <Tab.Screen name="Profile" component={ProfileNavigator} />
      </Tab.Navigator>
    </LanguageProvider>
  );
}
