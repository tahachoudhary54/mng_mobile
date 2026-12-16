import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';
import RemindersScreen from '../screens/notifications/RemindersScreen';
import ReminderDetailsScreen from '../screens/notifications/ReminderDetailsScreen';

const Stack = createNativeStackNavigator();

export default function NotificationsNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="NotificationsList"
      screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 240 }}
    >
      <Stack.Screen name="NotificationsList" component={NotificationsScreen} />
      <Stack.Screen name="Reminders" component={RemindersScreen} />
      <Stack.Screen name="ReminderDetails" component={ReminderDetailsScreen} />
    </Stack.Navigator>
  );
}

