import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AppText from './AppText';
import { useReducedMotion } from './MotionPrimitives';

const SPLASH_NAVY = '#061331';
const LOGO_ASPECT_RATIO = 682 / 1024;

export default function StartupScreen({ exiting = false, style }) {
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const logoWidth = Math.min(width * 0.38, 176);
  const logoHeight = Math.round(logoWidth * LOGO_ASPECT_RATIO);

  const logoOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const logoScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.75)).current;
  const brandOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const brandTranslateY = useRef(new Animated.Value(reducedMotion ? 0 : 10)).current;
  const taglineOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const taglineTranslateY = useRef(new Animated.Value(reducedMotion ? 0 : 8)).current;
  const containerOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reducedMotion) {
      logoOpacity.setValue(1);
      logoScale.setValue(1);
      brandOpacity.setValue(1);
      brandTranslateY.setValue(0);
      taglineOpacity.setValue(1);
      taglineTranslateY.setValue(0);
      return undefined;
    }

    const anim = Animated.parallel([
      // 400–1200 ms: Logo reveal and restrained scale (0.75 -> 1.0)
      Animated.timing(logoOpacity, {
        toValue: 1,
        delay: 400,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoScale, {
        toValue: 1,
        delay: 400,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // 900–1600 ms: Brand name reveal
      Animated.timing(brandOpacity, {
        toValue: 1,
        delay: 900,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(brandTranslateY, {
        toValue: 0,
        delay: 900,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // 1300–1900 ms: Tagline reveal
      Animated.timing(taglineOpacity, {
        toValue: 1,
        delay: 1300,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(taglineTranslateY, {
        toValue: 0,
        delay: 1300,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    anim.start();
    return () => anim.stop();
  }, [
    reducedMotion,
    logoOpacity,
    logoScale,
    brandOpacity,
    brandTranslateY,
    taglineOpacity,
    taglineTranslateY,
  ]);

  useEffect(() => {
    if (!exiting) return undefined;
    const fadeOut = Animated.timing(containerOpacity, {
      toValue: 0,
      duration: reducedMotion ? 80 : 320,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    });
    fadeOut.start();
    return () => fadeOut.stop();
  }, [exiting, reducedMotion, containerOpacity]);

  return (
    <Animated.View
      pointerEvents={exiting ? 'none' : 'auto'}
      style={[styles.screen, { opacity: containerOpacity }, style]}
    >
      <StatusBar style="light" backgroundColor={SPLASH_NAVY} translucent />
      <View style={styles.composition}>
        <View style={styles.logoStage}>
          <Animated.View
            style={{
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            }}
          >
            <Image
              source={require('../../assets/logo.jpg')}
              resizeMode="contain"
              style={[
                styles.logoImage,
                { width: logoWidth, height: logoHeight },
              ]}
              accessibilityLabel="MngWell logo"
            />
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.brandBlock,
            {
              opacity: brandOpacity,
              transform: [{ translateY: brandTranslateY }],
            },
          ]}
        >
          <AppText size="display" weight="bold" style={styles.brandName}>
            MngWell
          </AppText>
        </Animated.View>

        <Animated.View
          style={[
            styles.taglineBlock,
            {
              opacity: taglineOpacity,
              transform: [{ translateY: taglineTranslateY }],
            },
          ]}
        >
          <AppText size="md" align="center" style={styles.tagline}>
            Know what matters. Do what&apos;s next.
          </AppText>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SPLASH_NAVY,
    paddingHorizontal: 24,
  },
  composition: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  logoImage: {
    borderRadius: 20,
  },
  brandBlock: {
    alignItems: 'center',
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: 0.4,
  },
  taglineBlock: {
    marginTop: 8,
    alignItems: 'center',
  },
  tagline: {
    color: '#B8C8EB',
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0.2,
  },
});
