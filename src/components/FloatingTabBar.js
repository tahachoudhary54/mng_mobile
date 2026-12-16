import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../theme';
import AppText from './AppText';
import { useReducedMotion } from './MotionPrimitives';

const BAR_ITEMS = [
  {
    key: 'Home',
    label: 'Home',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
  },
  {
    key: 'Smart Helper',
    label: 'MngWell AI',
    activeIcon: 'sparkles',
    inactiveIcon: 'sparkles-outline',
  },
  {
    key: 'Documents',
    label: 'Documents',
    isCenterAction: true,
  },
  {
    key: 'Notifications',
    label: 'Reminders',
    activeIcon: 'notifications',
    inactiveIcon: 'notifications-outline',
  },
  {
    key: 'Profile',
    label: 'Profile',
    activeIcon: 'person',
    inactiveIcon: 'person-outline',
  },
];

function TabItemButton({
  item,
  focused,
  badgeCount = 0,
  reducedMotion,
  onPress,
}) {
  const scaleAnim = useRef(new Animated.Value(focused ? 1 : 0.96)).current;

  useEffect(() => {
    if (reducedMotion) {
      scaleAnim.setValue(1);
      return;
    }
    Animated.spring(scaleAnim, {
      toValue: focused ? 1.04 : 1,
      friction: 8,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [focused, reducedMotion, scaleAnim]);

  if (item.isCenterAction) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.centerSlot,
          pressed && styles.centerSlotPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="My Documents"
      >
        <View style={styles.uploadButton}>
          <Ionicons name="add" size={24} color={theme.colors.white} />
        </View>
        <AppText
          size="xs"
          weight="semibold"
          style={styles.uploadLabel}
          numberOfLines={1}
        >
          {item.label}
        </AppText>
      </Pressable>
    );
  }

  const color = focused ? theme.colors.primaryBlue : theme.colors.secondaryText;
  const iconName = focused ? item.activeIcon : item.inactiveIcon;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tabSlot,
        pressed && styles.tabSlotPressed,
      ]}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={item.label}
    >
      <Animated.View
        style={[
          styles.iconWrap,
          { transform: [{ scale: scaleAnim }] },
        ]}
      >
        <Ionicons name={iconName} size={21} color={color} />
        {badgeCount > 0 ? (
          <View style={styles.badge}>
            <AppText size="xs" weight="bold" color="inverse" style={styles.badgeText}>
              {badgeCount > 9 ? '9+' : badgeCount}
            </AppText>
          </View>
        ) : null}
      </Animated.View>
      <AppText
        size="xs"
        weight={focused ? 'semibold' : 'medium'}
        style={[styles.label, { color }]}
        numberOfLines={1}
      >
        {item.label}
      </AppText>
    </Pressable>
  );
}

export default function FloatingTabBar({
  state,
  navigation,
  reminderAlertCount = 0,
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();

  const currentRoute = state.routes[state.index];
  const currentRouteName = currentRoute?.name;
  const bottomOffset = Math.max(insets.bottom, 10);
  const horizontalMargin = width >= 700 ? Math.max(24, (width - 540) / 2) : 14;

  const handlePress = (item) => {
    if (item.key === 'Documents') {
      navigation.navigate('Documents', { screen: 'DocumentsList' });
      return;
    }

    const targetRoute = state.routes.find((r) => r.name === item.key);
    if (!targetRoute) return;

    const event = navigation.emit({
      type: 'tabPress',
      target: targetRoute.key,
      canPreventDefault: true,
    });

    if (currentRouteName !== item.key && !event.defaultPrevented) {
      navigation.navigate(item.key);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: bottomOffset,
          left: horizontalMargin,
          right: horizontalMargin,
        },
      ]}
    >
      <View style={styles.bar}>
        {BAR_ITEMS.map((item) => {
          const focused = currentRouteName === item.key;

          return (
            <TabItemButton
              key={item.key}
              item={item}
              focused={focused}
              badgeCount={item.key === 'Notifications' ? reminderAlertCount : 0}
              reducedMotion={reducedMotion}
              onPress={() => handlePress(item)}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    zIndex: 50,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 64,
    backgroundColor: theme.colors.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 8,
    shadowColor: '#071A42',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 16,
    elevation: 8,
  },
  tabSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  tabSlotPressed: {
    opacity: 0.72,
  },
  centerSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 2,
  },
  centerSlotPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  uploadButton: {
    width: 44,
    height: 34,
    borderRadius: 12,
    backgroundColor: theme.colors.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
    shadowColor: theme.colors.primaryBlue,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 4,
  },
  uploadLabel: {
    fontSize: 10.5,
    lineHeight: 13,
    color: theme.colors.primaryBlue,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  label: {
    fontSize: 10.5,
    lineHeight: 13,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: theme.colors.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: theme.colors.white,
  },
  badgeText: {
    fontSize: 9,
    lineHeight: 11,
  },
});

