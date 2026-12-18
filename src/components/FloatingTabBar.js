import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../theme';
import AppText from './AppText';
import { useReducedMotion } from './MotionPrimitives';
import { QUICK_ACCESS_ITEMS } from '../constants/dashboardConfig';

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

const QUICK_ACCESS_BUTTON_BOTTOM = 76;
const QUICK_ACCESS_ARC_STEP = 58;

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
  const [quickAccessOpen, setQuickAccessOpen] = useState(false);
  const [quickAccessOffset, setQuickAccessOffset] = useState({ x: 0, y: 0 });
  const quickAccessItemAnims = useRef(
    QUICK_ACCESS_ITEMS.map(() => new Animated.Value(0)),
  ).current;
  const quickAccessPosition = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const offsetRef = useRef(quickAccessOffset);
  const dragOriginRef = useRef(quickAccessOffset);
  const didDragRef = useRef(false);
  const dragBoundsRef = useRef(null);
  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onStartShouldSetPanResponderCapture: () => true,
    onMoveShouldSetPanResponder: (_, gesture) =>
      Math.abs(gesture.dx) > 2 || Math.abs(gesture.dy) > 2,
    onMoveShouldSetPanResponderCapture: (_, gesture) =>
      Math.abs(gesture.dx) > 2 || Math.abs(gesture.dy) > 2,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: () => {
      dragOriginRef.current = offsetRef.current;
      didDragRef.current = false;
    },
    onPanResponderMove: (_, gesture) => {
      const bounds = dragBoundsRef.current;
      if (!bounds) return;
      if (Math.abs(gesture.dx) > 2 || Math.abs(gesture.dy) > 2) didDragRef.current = true;
      const next = {
        x: Math.max(bounds.minX, Math.min(bounds.maxX, dragOriginRef.current.x + gesture.dx)),
        y: Math.max(bounds.minY, Math.min(bounds.maxY, dragOriginRef.current.y + gesture.dy)),
      };
      offsetRef.current = next;
      quickAccessPosition.setValue(next);
    },
    onPanResponderRelease: () => {
      if (didDragRef.current) {
        setQuickAccessOffset({ ...offsetRef.current });
        setTimeout(() => { didDragRef.current = false; }, 250);
      } else {
        setQuickAccessOpen((open) => !open);
      }
    },
    onPanResponderTerminate: () => { didDragRef.current = false; },
  })).current;

  useEffect(() => {
    if (reducedMotion) {
      quickAccessItemAnims.forEach((anim) => anim.setValue(quickAccessOpen ? 1 : 0));
      return;
    }
    const animations = quickAccessItemAnims.map((anim, index) =>
      Animated.spring(anim, {
        toValue: quickAccessOpen ? 1 : 0,
        friction: 8,
        tension: 100,
        useNativeDriver: true,
        delay: (quickAccessOpen ? index : QUICK_ACCESS_ITEMS.length - index - 1) * 55,
      }),
    );
    Animated.parallel(animations).start();
  }, [quickAccessItemAnims, quickAccessOpen, reducedMotion]);

  const currentRoute = state.routes[state.index];
  const currentRouteName = currentRoute?.name;
  const focusedNestedRouteName = getFocusedRouteNameFromRoute(currentRoute);
  const isFamilyGroupScreen = currentRouteName === 'Documents' && focusedNestedRouteName === 'FamilyGroup';
  const bottomOffset = Math.max(insets.bottom, 10);
  const horizontalMargin = width >= 700 ? Math.max(24, (width - 540) / 2) : 14;
  const wrapperWidth = width - horizontalMargin * 2;
  const centerBottom = bottomOffset + QUICK_ACCESS_BUTTON_BOTTOM + 27;
  const defaultCenterY = height - centerBottom;
  // Keep the button itself inside the usable screen. The menu may open above
  // or beside it, so dragging the closed button is not constrained by menu bounds.
  const dragMinY = insets.top + 27 - defaultCenterY;
  const dragMaxY = height - bottomOffset - 64 - 27 - defaultCenterY;
  dragBoundsRef.current = {
    minX: 29 - (wrapperWidth - 31),
    maxX: wrapperWidth - 29 - (wrapperWidth - 31),
    minY: dragMinY,
    maxY: Math.max(dragMinY, dragMaxY),
  };
  const menuCenterY = defaultCenterY + quickAccessOffset.y;
  const menuTopLimit = insets.top + 26;
  const menuBottomLimit = height - bottomOffset - 64 - 26;
  const menuVerticalShift = menuCenterY - 116 - 26 < menuTopLimit
    ? menuTopLimit - (menuCenterY - 116 - 26)
    : menuCenterY + 116 + 26 > menuBottomLimit
      ? menuBottomLimit - (menuCenterY + 116 + 26)
      : 0;

  useEffect(() => {
    if (isFamilyGroupScreen) setQuickAccessOpen(false);
  }, [isFamilyGroupScreen]);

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

  const handleQuickAccess = (item) => {
    setQuickAccessOpen(false);
    if (item.targetTab === 'Documents') {
      navigation.navigate('Documents', { screen: 'DocumentsList' });
    } else if (item.targetTab === 'Notifications') {
      navigation.navigate('Notifications', { screen: 'NotificationsList' });
    } else if (item.targetTab === 'RenewalGuidance' || item.targetTab === 'MyAssets') {
      navigation.navigate('Home', { screen: item.targetTab });
    } else {
      navigation.navigate(item.targetTab);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          top: 0,
          bottom: 0,
          left: horizontalMargin,
          right: horizontalMargin,
        },
      ]}
    >
      {!isFamilyGroupScreen && <>
      <View
        pointerEvents={quickAccessOpen ? 'box-none' : 'none'}
        accessibilityElementsHidden={!quickAccessOpen}
        importantForAccessibility={quickAccessOpen ? 'auto' : 'no-hide-descendants'}
        style={StyleSheet.absoluteFill}
      >
        {QUICK_ACCESS_ITEMS.map((item, index) => {
          const progress = quickAccessItemAnims[index];
          const t = index / Math.max(QUICK_ACCESS_ITEMS.length - 1, 1);
          const buttonCenterX = wrapperWidth - 31;
          // Keep the wider shortcut cards on the side with more room, curving
          // the middle of the vertical menu farther away from the button.
          const leftSpace = buttonCenterX - 27;
          const rightSpace = wrapperWidth - buttonCenterX - 27;
          const opensLeft = leftSpace >= rightSpace;
          const availableSideSpace = Math.max(leftSpace, rightSpace);
          const fanCardWidth = Math.min(112, availableSideSpace * 0.68);
          const curveReach = Math.min(44, Math.max(0, availableSideSpace - fanCardWidth - 6));
          const curveOffsetX = Math.sin(Math.PI * t) * curveReach;
          const verticalOffset = (index - (QUICK_ACCESS_ITEMS.length - 1) / 2) * QUICK_ACCESS_ARC_STEP;
          const buttonGap = 6;
          const targetLeft = opensLeft
            ? buttonCenterX - 27 - buttonGap - fanCardWidth - curveOffsetX
            : buttonCenterX + 27 + buttonGap + curveOffsetX;
          const targetBottom = centerBottom - verticalOffset - menuVerticalShift - 26;
          const startX = opensLeft
            ? 27 + buttonGap + fanCardWidth / 2 + curveOffsetX
            : -(27 + buttonGap + fanCardWidth / 2 + curveOffsetX);
          const startY = -(verticalOffset + menuVerticalShift);
          return (
            <Animated.View
              key={item.id}
              pointerEvents={quickAccessOpen ? 'auto' : 'none'}
              style={[
                styles.fanItemPosition,
                { left: targetLeft, bottom: targetBottom, width: fanCardWidth, transform: [
                  { translateX: Animated.add(quickAccessPosition.x, progress.interpolate({ inputRange: [0, 1], outputRange: [startX, 0] })) },
                  { translateY: Animated.add(quickAccessPosition.y, progress.interpolate({ inputRange: [0, 1], outputRange: [startY, 0] })) },
                  { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) },
                ], opacity: progress },
              ]}
            >
              <Pressable
                onPress={() => handleQuickAccess(item)}
                style={({ pressed }) => [styles.fanAction, pressed && styles.fanActionPressed]}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.title}`}
              >
                <View style={styles.fanIcon}>
                  <Ionicons name={item.icon} size={18} color={theme.colors.primaryBlue} />
                </View>
                <AppText size="xs" weight="semibold" color="navy" numberOfLines={2} style={styles.fanLabel}>
                  {item.title}
                </AppText>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>

      <Animated.View
        {...panResponder.panHandlers}
        accessible
        accessibilityRole="button"
        accessibilityState={{ expanded: quickAccessOpen }}
        accessibilityLabel={quickAccessOpen ? 'Close Quick Access' : 'Open Quick Access'}
        onAccessibilityTap={() => setQuickAccessOpen((open) => !open)}
        style={[
          styles.quickAccessButtonPosition,
          {
            right: 4,
            bottom: bottomOffset + QUICK_ACCESS_BUTTON_BOTTOM,
            transform: [
              { translateX: quickAccessPosition.x },
              { translateY: quickAccessPosition.y },
            ],
          },
        ]}
      >
        <View style={styles.quickAccessButton} pointerEvents="none">
          <Ionicons
            name={quickAccessOpen ? 'close' : 'menu-outline'}
            size={24}
            color={theme.colors.white}
          />
        </View>
      </Animated.View>
      </>}

      <View style={[styles.bar, { bottom: bottomOffset }]}>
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
    overflow: 'visible',
  },
  quickAccessButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryBlue,
    borderWidth: 3,
    borderColor: theme.colors.white,
    elevation: 10,
    shadowColor: '#071A42',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.24,
    shadowRadius: 9,
  },
  quickAccessButtonPosition: {
    position: 'absolute',
    zIndex: 2,
  },
  quickAccessButtonPressed: {
    transform: [{ scale: 0.94 }],
  },
  fanItemPosition: {
    position: 'absolute',
    height: 52,
  },
  fanAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 7,
    borderRadius: 15,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    elevation: 7,
    shadowColor: '#071A42',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  fanActionPressed: {
    backgroundColor: theme.colors.lightBlue,
    transform: [{ scale: 0.94 }],
  },
  fanIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fanLabel: {
    flex: 1,
    fontSize: 10,
    lineHeight: 12,
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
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

