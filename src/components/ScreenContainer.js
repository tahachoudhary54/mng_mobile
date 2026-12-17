import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from './MotionPrimitives';
import { theme } from '../theme';

export default function ScreenContainer({
  children,
  scrollable = false,
  padded = true,
  edges = ['top', 'bottom'],
  entrance = 'up',
  style,
  contentContainerStyle,
  refreshControl,
  scrollProps,
}) {
  const isFocused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const shouldAnimate = !reducedMotion && entrance !== 'none';

  const opacity = useRef(new Animated.Value(shouldAnimate ? 0 : 1)).current;
  const translate = useRef(
    new Animated.Value(shouldAnimate ? (entrance === 'side' ? 18 : 14) : 0)
  ).current;

  useEffect(() => {
    if (!shouldAnimate) {
      opacity.setValue(1);
      translate.setValue(0);
      return undefined;
    }

    if (!isFocused) {
      opacity.setValue(0);
      translate.setValue(entrance === 'side' ? 18 : 14);
      return undefined;
    }

    opacity.setValue(0);
    translate.setValue(entrance === 'side' ? 18 : 14);

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translate, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [isFocused, shouldAnimate, entrance, opacity, translate]);

  const animatedStyle = shouldAnimate
    ? {
        opacity,
        transform:
          entrance === 'side'
            ? [{ translateX: translate }]
            : [{ translateY: translate }],
      }
    : null;

  const innerContent = scrollable ? (
    <ScrollView
      {...scrollProps}
      contentContainerStyle={[
        styles.scrollContent,
        padded && styles.padded,
        contentContainerStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl ?? scrollProps?.refreshControl}
    >
      <Animated.View style={[styles.animatedInner, animatedStyle]}>
        {children}
      </Animated.View>
    </ScrollView>
  ) : (
    <Animated.View style={[styles.content, padded && styles.padded, style, animatedStyle]}>
      {children}
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={edges}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {innerContent}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  animatedInner: {
    flexGrow: 1,
  },
  padded: {
    paddingHorizontal: theme.layout.screenPadding,
    paddingVertical: theme.spacing.md,
  },
});

