import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DocumentsScreen from '../screens/documents/DocumentsScreen';
import FoldersScreen from '../screens/documents/FoldersScreen';
import FolderContentsScreen from '../screens/documents/FolderContentsScreen';
import DocumentDetailsScreen from '../screens/documents/DocumentDetailsScreen';
import DocumentUploadScreen from '../screens/documents/DocumentUploadScreen';
import OcrReviewScreen from '../screens/documents/OcrReviewScreen';
import RecordGraphScreen from '../screens/documents/RecordGraphScreen';
import WarrantyClaimScreen from '../screens/assets/WarrantyClaimScreen';
import FamilyGroupScreen from '../screens/documents/FamilyGroupScreen';
import ConsistencyScreen from '../screens/documents/ConsistencyScreen';

const Stack = createNativeStackNavigator();

export default function DocumentsNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="DocumentsList"
      screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 240 }}
    >
      <Stack.Screen name="DocumentsList" component={DocumentsScreen} />
      <Stack.Screen name="Folders" component={FoldersScreen} />
      <Stack.Screen name="FamilyGroup" component={FamilyGroupScreen} />
      <Stack.Screen name="FolderContents" component={FolderContentsScreen} />
      <Stack.Screen name="DocumentDetails" component={DocumentDetailsScreen} />
      <Stack.Screen name="DocumentUpload" component={DocumentUploadScreen} />
      <Stack.Screen name="OcrReview" component={OcrReviewScreen} />
      <Stack.Screen name="RecordGraph" component={RecordGraphScreen} />
      <Stack.Screen name="Consistency" component={ConsistencyScreen} />
      <Stack.Screen name="WarrantyClaim" component={WarrantyClaimScreen} />
    </Stack.Navigator>
  );
}
