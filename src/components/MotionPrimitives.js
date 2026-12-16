import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { theme } from '../theme';
import AppText from './AppText';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduced(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (enabled) => {
        if (mounted) setReduced(Boolean(enabled));
      }
    );

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

export function FadeSlideIn({
  children,
  delay = 0,
  duration = 280,
  offset = 10,
  style,
}) {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : offset)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return undefined;
    }

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [reducedMotion, delay, duration, opacity, translateY]);

  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}

export function AnimatedCounter({ value, style, size = 'xxl', weight = 'bold', color = 'navy' }) {
  const target = Number.parseInt(String(value ?? '0'), 10);
  const isNumeric = Number.isFinite(target) && /^\d+$/.test(String(value ?? '').trim());
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(() =>
    isNumeric && !reducedMotion ? '0' : String(value ?? '0')
  );

  useEffect(() => {
    if (!isNumeric || reducedMotion) {
      setDisplay(String(value ?? '0'));
      return undefined;
    }
    if (target === 0) {
      setDisplay('0');
      return undefined;
    }

    let rafId = null;
    const duration = 420;
    const start = Date.now();

    const tick = () => {
      const elapsed = Date.now() - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(eased * target);
      setDisplay(String(current));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [value, target, isNumeric, reducedMotion]);

  return (
    <AppText size={size} weight={weight} color={color} style={style}>
      {display}
    </AppText>
  );
}

export function SkeletonBlock({ width = '100%', height = 16, radius = theme.borderRadius.md, style }) {
  const reducedMotion = useReducedMotion();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (reducedMotion) {
      pulse.setValue(0.65);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.9,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, pulse]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        { width, height, borderRadius: radius, opacity: pulse },
        style,
      ]}
    />
  );
}

export function DashboardSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <SkeletonBlock width="45%" height={22} style={styles.mbSm} />
      <SkeletonBlock width="75%" height={14} style={styles.mbLg} />

      <View style={styles.gridRow}>
        <View style={styles.halfCard}>
          <SkeletonBlock width={32} height={32} radius={8} style={styles.mbSm} />
          <SkeletonBlock width="60%" height={14} style={styles.mbXs} />
          <SkeletonBlock width="45%" height={12} />
        </View>
        <View style={styles.halfCard}>
          <SkeletonBlock width={32} height={32} radius={8} style={styles.mbSm} />
          <SkeletonBlock width="60%" height={14} style={styles.mbXs} />
          <SkeletonBlock width="45%" height={12} />
        </View>
      </View>

      <View style={styles.fullCard}>
        <SkeletonBlock width="40%" height={16} style={styles.mbSm} />
        <SkeletonBlock width="90%" height={13} style={styles.mbXs} />
        <SkeletonBlock width="70%" height={13} />
      </View>

      <View style={styles.fullCard}>
        <SkeletonBlock width="50%" height={16} style={styles.mbSm} />
        <SkeletonBlock width="85%" height={13} style={styles.mbXs} />
        <SkeletonBlock width="60%" height={13} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: '#E5E9F2',
  },
  skeletonWrap: {
    paddingTop: theme.spacing.md,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  halfCard: {
    width: '48.5%',
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
  },
  fullCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  mbXs: { marginBottom: 6 },
  mbSm: { marginBottom: 10 },
  mbLg: { marginBottom: 20 },
});

