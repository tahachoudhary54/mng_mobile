import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCard, AppText } from '../index';
import { SUGGESTED_QUESTIONS } from '../../constants/assistantConfig';
import { theme } from '../../theme';

export default function SuggestedQuestions({ onSelect }) {
  return (
    <View style={styles.container}>
      <View style={styles.iconBadge}>
        <Ionicons name="sparkles" size={26} color={theme.colors.primaryBlue} />
      </View>

      <AppText size="xl" weight="bold" color="navy" align="center">
        How can I help you today?
      </AppText>
      <AppText
        size="sm"
        color="secondary"
        align="center"
        style={styles.description}
      >
        Ask me about your documents, upcoming expirations, warranties or important responsibilities.
      </AppText>

      <View style={styles.list}>
        {SUGGESTED_QUESTIONS.map((question) => (
          <Pressable key={question} onPress={() => onSelect(question)}>
            <AppCard style={styles.questionCard}>
              <AppText size="sm" weight="medium" color="primary">
                {question}
              </AppText>
            </AppCard>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: theme.spacing.lg,
    alignItems: 'center',
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  description: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
    maxWidth: 300,
  },
  list: {
    width: '100%',
    gap: theme.spacing.sm,
  },
  questionCard: {
    paddingVertical: 12,
    paddingHorizontal: theme.spacing.md,
  },
});

