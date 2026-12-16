import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ProfileScreen from '../screens/profile/ProfileScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import ChangePasswordScreen from '../screens/profile/ChangePasswordScreen';
import SupportScreen from '../screens/profile/SupportScreen';
import InfoDocumentScreen from '../screens/profile/InfoDocumentScreen';
import PlansScreen from '../screens/profile/PlansScreen';
import PlanDetailsScreen from '../screens/profile/PlanDetailsScreen';
import BillingHistoryScreen from '../screens/profile/BillingHistoryScreen';
import InvoiceDetailsScreen from '../screens/profile/InvoiceDetailsScreen';

const Stack = createNativeStackNavigator();

export default function ProfileNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="ProfileMain"
      screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 240 }}
    >
      <Stack.Screen name="ProfileMain" component={ProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen name="Support" component={SupportScreen} />
      <Stack.Screen name="InfoDocument" component={InfoDocumentScreen} />
      <Stack.Screen name="Plans" component={PlansScreen} />
      <Stack.Screen name="PlanDetails" component={PlanDetailsScreen} />
      <Stack.Screen name="BillingHistory" component={BillingHistoryScreen} />
      <Stack.Screen name="InvoiceDetails" component={InvoiceDetailsScreen} />
    </Stack.Navigator>
  );
}

