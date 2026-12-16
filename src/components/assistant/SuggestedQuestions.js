import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText, FadeSlideIn } from '../index';
import WellAiSymbol from './WellAiSymbol';
import { theme } from '../../theme';

const SUGGESTED_PROMPTS = [
  'Which documents need attention?',
  'What is expiring soon?',
  'Check my active warranties.',
];

export default function SuggestedQuestions({ onSelect }) {
  return (
    <FadeSlideIn duration={240} offset={8} style={styles.container}>
      <View style={styles.symbolWrap}>
        <WellAiSymbol size={76} />
      </View>

      <AppText size="xxl" weight="bold" color="navy" align="center" style={styles.headline}>
        Your records, understood.
      </AppText>
      <AppText
        size="sm"
        color="secondary"
        align="center"
        style={styles.description}
      >
        Ask MngWell AI about your documents, warranties, expirations and important responsibilities.
      </AppText>

      <View style={styles.promptsWrap}>
        {SUGGESTED_PROMPTS.map((prompt) => (
          <Pressable
            key={prompt}
            onPress={() => onSelect(prompt)}
            style={({ pressed }) => [
              styles.promptChip,
              pressed && styles.promptChipPressed,
            ]}
            accessibilityRole="button"
          >
            <AppText size="sm" weight="medium" color="primary" style={styles.promptText}>
              {prompt}
            </AppText>
            <Ionicons
              name="arrow-forward"
              size={15}
              color={theme.colors.primaryBlue}
            />
          </Pressable>
        ))}
      </View>
    </FadeSlideIn>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 32,
    paddingBottom: 16,
    alignItems: 'center',
  },
  symbolWrap: {
    marginBottom: 16,
  },
  headline: {
    fontSize: 25,
    lineHeight: 31,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  description: {
    maxWidth: 320,
    lineHeight: 20,
    marginBottom: 28,
  },
  promptsWrap: {
    width: '100%',
    maxWidth: 420,
    gap: 10,
  },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 10,
  },
  promptChipPressed: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: '#C7D8FE',
  },
  promptText: {
    flex: 1,
  },
});
