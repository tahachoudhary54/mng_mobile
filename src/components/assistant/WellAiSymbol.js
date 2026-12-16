import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { theme } from '../../theme';

/**
 * Official MngWell AI logo (Powered by MngWell).
 */
export default function WellAiSymbol({ size = 30 }) {
  const radius = Math.round(size * 0.24);

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: radius,
        },
      ]}
    >
      <Image
        source={require('../../../assets/well-ai-logo.jpg')}
        style={styles.image}
        resizeMode="contain"
        accessibilityLabel="MngWell AI logo"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
