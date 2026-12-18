import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import NeedsAttentionScreen from '../screens/dashboard/NeedsAttentionScreen';
import RenewalGuidanceScreen from '../screens/guidance/RenewalGuidanceScreen';
import GuidanceDetailsScreen from '../screens/guidance/GuidanceDetailsScreen';
import MyAssetsScreen from '../screens/assets/MyAssetsScreen';
import AssetDetailsScreen from '../screens/assets/AssetDetailsScreen';
import WarrantyClaimScreen from '../screens/assets/WarrantyClaimScreen';

const Stack = createNativeStackNavigator();

export default function HomeNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="DashboardHome"
      screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 240 }}
    >
      <Stack.Screen name="DashboardHome" component={DashboardScreen} />
      <Stack.Screen name="NeedsAttention" component={NeedsAttentionScreen} />
      <Stack.Screen name="RenewalGuidance" component={RenewalGuidanceScreen} />
      <Stack.Screen name="GuidanceDetails" component={GuidanceDetailsScreen} />
      <Stack.Screen name="MyAssets" component={MyAssetsScreen} />
      <Stack.Screen name="AssetDetails" component={AssetDetailsScreen} />
      <Stack.Screen name="WarrantyClaim" component={WarrantyClaimScreen} />
    </Stack.Navigator>
  );
}

