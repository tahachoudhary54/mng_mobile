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

export default function RootNavigator() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const reducedMotion = useReducedMotion();
  const [introFinished, setIntroFinished] = useState(false);
  const [exitingIntro, setExitingIntro] = useState(false);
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
    const exitDelayMs = reducedMotion ? 80 : 320;

    const fadeTimer = setTimeout(() => {
      setExitingIntro(true);
    }, holdMs);

    const doneTimer = setTimeout(() => {
      setIntroFinished(true);
    }, holdMs + exitDelayMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [reducedMotion]);

  const authReady = !isLoading && onboardingChecked;

  return (
    <View style={styles.root}>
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
          exiting={authReady && exitingIntro}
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
