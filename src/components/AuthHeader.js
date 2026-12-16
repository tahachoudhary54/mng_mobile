import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { theme } from '../theme';
import AppText from './AppText';

const LOGO_ASPECT_RATIO = 682 / 1024;
const LOGO_WIDTH = 36;
const LOGO_HEIGHT = Math.round(LOGO_WIDTH * LOGO_ASPECT_RATIO);

export default function AuthHeader({ style }) {
  return (
    <View style={[styles.container, style]}>
      <Image
        source={require('../../assets/logo.jpg')}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="MngWell logo"
      />
      <AppText size="lg" weight="bold" color="navy" style={styles.brandName}>
        MngWell
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  logo: {
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
    borderRadius: 6,
    marginRight: 10,
  },
  brandName: {
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
});

