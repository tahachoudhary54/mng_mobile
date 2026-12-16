import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText, PrimaryButton, SecondaryButton, useReducedMotion } from '../../components';
import { ONBOARDING_SLIDES } from '../../constants/onboardingData';
import { setOnboardingCompleted } from '../../services/onboardingStorage';
import { theme } from '../../theme';

const AUTO_SLIDE_INTERVAL_MS = 3800;

export default function OnboardingScreen({ navigation }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const listRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const navigatingRef = useRef(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const isLast = activeIndex === ONBOARDING_SLIDES.length - 1;
  const bottomSafe = Math.max(insets.bottom, 12);
  const bottomPanelHeight = 184 + bottomSafe;
  const heroHeight = Math.max(360, height - bottomPanelHeight);

  const goToIndex = useCallback((index, animated = true) => {
    const clamped =
      ((index % ONBOARDING_SLIDES.length) + ONBOARDING_SLIDES.length) %
      ONBOARDING_SLIDES.length;
    listRef.current?.scrollToIndex({ index: clamped, animated });
    setActiveIndex(clamped);
  }, []);

  // Auto-advance smoothly through slides
  useEffect(() => {
    if (reducedMotion) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % ONBOARDING_SLIDES.length;
        listRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, AUTO_SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [reducedMotion, activeIndex]);

  const handleAuthNavigate = useCallback(
    async (targetScreen) => {
      if (navigatingRef.current) return;
      navigatingRef.current = true;
      await setOnboardingCompleted(true);
      navigation.navigate(targetScreen);
      setTimeout(() => {
        navigatingRef.current = false;
      }, 450);
    },
    [navigation]
  );

  const handleSkip = useCallback(() => {
    handleAuthNavigate('Login');
  }, [handleAuthNavigate]);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems?.length > 0 && typeof viewableItems[0].index === 'number') {
      setActiveIndex(viewableItems[0].index);
    }
  }).current;

  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  return (
    <View style={styles.root}>
      {/* Horizontal Full-Bleed Hero Pager */}
      <View style={[styles.heroArea, { height: heroHeight }]}>
        <FlatList
          ref={listRef}
          style={styles.slidePager}
          data={ONBOARDING_SLIDES}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          bounces={false}
          getItemLayout={(_, index) => ({
            length: width,
            offset: width * index,
            index,
          })}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: false }
          )}
          scrollEventThrottle={16}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          renderItem={({ item }) => (
            <View style={[styles.slideFrame, { width, height: heroHeight }]}>
              <Image
                source={item.image}
                style={[styles.heroImage, { width, height: heroHeight }]}
                resizeMode="cover"
                accessibilityLabel={item.badge}
              />

              {/* Smooth bottom-to-white linear gradient */}
              <LinearGradient
                pointerEvents="none"
                colors={[
                  'rgba(255,255,255,0)',
                  'rgba(255,255,255,0.01)',
                  'rgba(255,255,255,0.04)',
                  'rgba(255,255,255,0.08)',
                ]}
                locations={[0, 0.34, 0.76, 1]}
                style={styles.heroGradient}
              />

              {/* Overlaid Badge, Headline & Subtitle */}
              <View style={styles.heroOverlayContent}>
                <View style={styles.badgePill}>
                  <Ionicons
                    name={item.badgeIcon}
                    size={13}
                    color={theme.colors.primaryBlue}
                  />
                  <AppText size="xs" weight="bold" color="brand" style={styles.badgeText}>
                    {item.badge}
                  </AppText>
                </View>

                <AppText
                  size="xxl"
                  weight="bold"
                  color="inverse"
                  align="center"
                  style={styles.heroTitle}
                >
                  {item.title}
                </AppText>

                <AppText
                  size="sm"
                  color="inverse"
                  align="center"
                  style={styles.heroDesc}
                >
                  {item.description}
                </AppText>
              </View>
            </View>
          )}
        />

        {/* Floating Top Brand + Skip (clean transparent overlay) */}
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 18) }]}>
          <View style={styles.brandRow}>
            <Image
              source={require('../../../assets/logo.jpg')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="MngWell logo"
            />
            <AppText size="lg" weight="bold" color="navy">
              MngWell
            </AppText>
          </View>
          <Pressable
            onPress={handleSkip}
            style={({ pressed }) => [styles.skipBtn, pressed && styles.skipBtnPressed]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
          >
            <AppText size="sm" weight="semibold" color="brand">
              Skip
            </AppText>
            <Ionicons name="chevron-forward" size={14} color={theme.colors.primaryBlue} />
          </Pressable>
        </View>
      </View>

      {/* Clean White Bottom Panel */}
      <View
        style={[
          styles.bottomPanel,
          { height: bottomPanelHeight, paddingBottom: bottomSafe },
        ]}
      >
        {/* Animated Pagination Dots */}
        <View style={styles.dotsRow}>
          {ONBOARDING_SLIDES.map((slide, index) => {
            const inputRange = [
              (index - 1) * width,
              index * width,
              (index + 1) * width,
            ];
            const dotWidth = scrollX.interpolate({
              inputRange,
              outputRange: [8, 24, 8],
              extrapolate: 'clamp',
            });
            const dotOpacity = scrollX.interpolate({
              inputRange,
              outputRange: [0.3, 1, 0.3],
              extrapolate: 'clamp',
            });
            return (
              <Pressable key={slide.id} onPress={() => goToIndex(index)} hitSlop={8}>
                <Animated.View
                  style={[
                    styles.dot,
                    {
                      width: dotWidth,
                      opacity: dotOpacity,
                      backgroundColor:
                        index === activeIndex
                          ? theme.colors.primaryBlue
                          : theme.colors.secondaryText,
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>

        <PrimaryButton
          title={isLast ? 'Get Started' : 'Next'}
          rightIcon={
            <Ionicons name="arrow-forward" size={17} color={theme.colors.white} />
          }
          onPress={() => {
            if (isLast) {
              handleAuthNavigate('Signup');
            } else {
              goToIndex(activeIndex + 1);
            }
          }}
          style={styles.pillButton}
        />

        <SecondaryButton
          title="Sign Up"
          onPress={() => handleAuthNavigate('Signup')}
          style={[styles.pillButton, styles.secondaryPill]}
        />

        <Pressable
          onPress={() => handleAuthNavigate('Login')}
          style={styles.loginLink}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Log in to existing account"
        >
          <AppText size="sm" color="secondary">
            Already have an account?{' '}
            <AppText size="sm" weight="bold" color="brand">
              Log In
            </AppText>
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.white,
  },
  heroArea: {
    width: '100%',
    position: 'relative',
    backgroundColor: theme.colors.background,
  },
  slidePager: {
    flex: 1,
  },
  slideFrame: {
    position: 'relative',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    zIndex: 0,
  },
  heroGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '58%',
    zIndex: 1,
  },
  heroOverlayContent: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
    paddingHorizontal: theme.layout.screenPadding + 6,
    paddingBottom: theme.spacing.lg,
    alignItems: 'center',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: '#D6E2FF',
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: 14,
    paddingVertical: 5,
    marginBottom: theme.spacing.sm,
  },
  badgeText: {
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontSize: 28,
    lineHeight: 34,
    marginBottom: theme.spacing.xs,
    textShadowColor: 'rgba(7, 20, 48, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  heroDesc: {
    lineHeight: 20,
    maxWidth: 320,
    textShadowColor: 'rgba(7, 20, 48, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.layout.screenPadding,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logo: {
    width: 26,
    height: 26,
    borderRadius: 6,
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: '#D6E2FF',
    borderRadius: theme.borderRadius.full,
  },
  skipBtnPressed: {
    opacity: 0.65,
  },
  bottomPanel: {
    backgroundColor: theme.colors.white,
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.sm + 10,
    justifyContent: 'space-between',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: theme.spacing.xs,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  pillButton: {
    borderRadius: theme.borderRadius.full,
  },
  secondaryPill: {
    backgroundColor: theme.colors.background,
    borderColor: '#D6DCE8',
  },
  loginLink: {
    alignItems: 'center',
    paddingVertical: 4,
    transform: [{ translateY: 8 }],
  },
});
