import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { AppCard, AppText, LoadingIndicator, useReducedMotion } from '../index';
import { OCR_STAGES } from '../../constants/mockOcrData';
import { theme } from '../../theme';
import DocumentPreview from './DocumentPreview';

export default function OcrProcessingView({ file }) {
  const reducedMotion = useReducedMotion();
  const scanAnim = useRef(new Animated.Value(0)).current;
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setStageIndex((prev) =>
        prev < OCR_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 650);

    if (reducedMotion) {
      return () => clearInterval(interval);
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
      clearInterval(interval);
    };
  }, [scanAnim, reducedMotion]);

  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 190],
  });

  return (
    <View style={styles.container}>
      <View style={styles.previewWrapper}>
        <DocumentPreview file={file} />
        <Animated.View
          pointerEvents="none"
          style={[styles.scanLine, { transform: [{ translateY }] }]}
        />
      </View>

      <AppCard style={styles.statusCard}>
        <LoadingIndicator size="small" />
        <AppText size="md" weight="semibold" color="navy" align="center">
          Reading your document
        </AppText>
        <AppText
          size="sm"
          color="brand"
          align="center"
          style={styles.stageText}
        >
          {OCR_STAGES[stageIndex]}
        </AppText>
        <View style={styles.dotsRow}>
          {OCR_STAGES.map((stage, idx) => (
            <View
              key={stage}
              style={[
                styles.dot,
                idx <= stageIndex && styles.dotActive,
              ]}
            />
          ))}
        </View>
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
  },
  previewWrapper: {
    position: 'relative',
    overflow: 'hidden',
  },
  scanLine: {
    position: 'absolute',
    left: theme.spacing.md,
    right: theme.spacing.md,
    height: 3,
    backgroundColor: theme.colors.primaryBlue,
    borderRadius: theme.borderRadius.full,
  },
  statusCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
  },
  stageText: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.border,
  },
  dotActive: {
    backgroundColor: theme.colors.primaryBlue,
  },
});

