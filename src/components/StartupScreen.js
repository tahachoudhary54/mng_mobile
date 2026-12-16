import React from 'react';
import { Image, Linking, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../theme';
import AppText from './AppText';

export default function StartupScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const logoWidth = Math.min(width * 0.42, 300);

  return (
    <View style={styles.screen}>
      <Pressable
        onPress={() => Linking.openSettings().catch(() => {})}
        style={[styles.settingsButton, { top: Math.max(insets.top + 20, 56) }]}
        accessibilityRole="button"
        accessibilityLabel="Open device settings"
      >
        <Ionicons name="settings" size={32} color={theme.colors.white} />
      </Pressable>
      <View style={styles.brand}>
        <Image
          source={require('../../assets/logo.jpg')}
          resizeMode="contain"
          style={{ width: logoWidth, height: logoWidth * 0.72 }}
          accessibilityLabel="MngWell logo"
        />
        <AppText size="display" weight="bold" color="navy" style={styles.name}>
          MngWell
        </AppText>
        <AppText size="lg" color="secondary" align="center" style={styles.tagline}>
          Know what matters. Do what's next.
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.lg,
  },
  brand: {
    width: '100%',
    alignItems: 'center',
    transform: [{ translateY: -12 }],
  },
  settingsButton: {
    position: 'absolute',
    right: 24,
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#A7A9AC',
    borderWidth: 7,
    borderColor: '#E6E7E9',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#071A42',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
  },
  name: {
    marginTop: theme.spacing.lg,
    fontSize: 42,
    lineHeight: 52,
    letterSpacing: 0.2,
  },
  tagline: {
    marginTop: theme.spacing.sm,
    fontSize: 18,
    lineHeight: 26,
  },
});
