import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import StartupScreen from '../components/StartupScreen';
import { useReducedMotion } from '../components/MotionPrimitives';
import { getOnboardingCompleted } from '../services/onboardingStorage';
import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import AdminNavigator from './AdminNavigator';
import { theme } from '../theme';

export default function RootNavigator() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const reducedMotion = useReducedMotion();
  const [minHoldDone, setMinHoldDone] = useState(false);
  const [introFinished, setIntroFinished] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);

  useEffect(() => {
    let mounted = true;
    getOnboardingCompleted()
      .then((done) => {
        if (mounted) {
          setHasCompletedOnboarding(Boolean(done));
          setOnboardingChecked(true);
        }
      })
      .catch(() => {
        if (mounted) setOnboardingChecked(true);
      });
    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const holdMs = reducedMotion ? 350 : 2250;
    const holdTimer = setTimeout(() => {
      setMinHoldDone(true);
    }, holdMs);

    return () => clearTimeout(holdTimer);
  }, [reducedMotion]);

  const authReady = !isLoading && onboardingChecked;
  const canExitIntro = minHoldDone && authReady;

  useEffect(() => {
    if (!canExitIntro || introFinished) return undefined;
    const exitDelayMs = reducedMotion ? 80 : 320;
    const doneTimer = setTimeout(() => {
      setIntroFinished(true);
    }, exitDelayMs);
    return () => clearTimeout(doneTimer);
  }, [canExitIntro, introFinished, reducedMotion]);

  return (
    <View
      style={[
        styles.root,
        introFinished && { backgroundColor: theme.colors.background },
      ]}
    >
      {authReady ? (
        <NavigationContainer>
          {!isAuthenticated ? (
            <AuthNavigator
              initialRouteName={hasCompletedOnboarding ? 'Login' : 'Onboarding'}
            />
          ) : user?.role === 'admin' ? (
            <AdminNavigator />
          ) : (
            <MainNavigator />
          )}
        </NavigationContainer>
      ) : null}

      {!introFinished ? (
        <StartupScreen
          exiting={canExitIntro}
          style={[StyleSheet.absoluteFill, styles.splashOverlay]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#061331',
  },
  splashOverlay: {
    zIndex: 100,
  },
});
