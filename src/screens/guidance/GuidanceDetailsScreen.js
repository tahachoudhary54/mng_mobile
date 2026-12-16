import React, { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCard, AppText, ScreenContainer } from '../../components';
import { theme } from '../../theme';

export default function GuidanceDetailsScreen({ navigation, route }) {
  const { guidance, relatedDocuments = [] } = route.params;
  const [checklist, setChecklist] = useState(guidance?.checklist || []);

  const toggleItem = (id) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      )
    );
  };

  const handleOpenLink = async (url) => {
    if (!url || !/^https?:\/\//i.test(url)) {
      Alert.alert('Invalid Link', 'This external link cannot be opened.');
      return;
    }
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Cannot Open Link', 'No browser available to open this URL.');
      }
    } catch {
      Alert.alert('Cannot Open Link', 'Failed to open the external portal.');
    }
  };

  return (
    <ScreenContainer scrollable edges={['top']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.deepNavy} />
        </Pressable>
        <AppText
          size="lg"
          weight="bold"
          color="navy"
          style={styles.headerTitle}
          numberOfLines={1}
        >
          {guidance.title}
        </AppText>
      </View>

      <AppCard style={styles.disclaimerCard}>
        <AppText size="xs" color="navy">
          {guidance.disclaimer}
        </AppText>
        {guidance.authority ? (
          <AppText size="xs" weight="semibold" color="navy" style={styles.authorityText}>
            Authority: {guidance.authority}
          </AppText>
        ) : null}
        {guidance.lastUpdated ? (
          <AppText size="xs" color="secondary" style={styles.updatedText}>
            Last verified: {guidance.lastUpdated}
          </AppText>
        ) : null}
      </AppCard>

      {guidance.requiredDocuments?.length > 0 ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
            Required Documents
          </AppText>
          {guidance.requiredDocuments.map((doc) => (
            <View key={doc} style={styles.bulletRow}>
              <AppText size="sm" color="brand">
                •
              </AppText>
              <AppText size="sm" color="primary" style={styles.bulletText}>
                {doc}
              </AppText>
            </View>
          ))}
        </AppCard>
      ) : null}

      {guidance.steps?.length > 0 ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
            Step-by-Step Process
          </AppText>
          {guidance.steps.map((step, index) => (
            <View key={`${index}-${step}`} style={styles.stepRow}>
              <View style={styles.stepNum}>
                <AppText size="xs" weight="bold" color="brand">
                  {index + 1}
                </AppText>
              </View>
              <AppText size="sm" color="primary" style={styles.bulletText}>
                {step}
              </AppText>
            </View>
          ))}
        </AppCard>
      ) : null}

      {guidance.fees || guidance.processing || guidance.notes ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
            Additional Details
          </AppText>
          {guidance.fees ? (
            <View style={styles.metaBlock}>
              <AppText size="xs" weight="semibold" color="secondary">
                Fees
              </AppText>
              <AppText size="sm" color="primary">
                {guidance.fees}
              </AppText>
            </View>
          ) : null}
          {guidance.processing ? (
            <View style={styles.metaBlock}>
              <AppText size="xs" weight="semibold" color="secondary">
                Processing
              </AppText>
              <AppText size="sm" color="primary">
                {guidance.processing}
              </AppText>
            </View>
          ) : null}
          {guidance.notes ? (
            <View style={styles.metaBlock}>
              <AppText size="xs" weight="semibold" color="secondary">
                Notes
              </AppText>
              <AppText size="sm" color="primary">
                {guidance.notes}
              </AppText>
            </View>
          ) : null}
        </AppCard>
      ) : null}

      {checklist.length > 0 ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
            Preparation Checklist
          </AppText>
          <AppText size="xs" color="muted" style={styles.checklistNote}>
            Local session checklist (not saved to your account)
          </AppText>
          {checklist.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => toggleItem(item.id)}
              style={styles.checkRow}
            >
              <View style={[styles.checkbox, item.done && styles.checkboxDone]}>
                {item.done ? (
                  <Ionicons name="checkmark" size={14} color={theme.colors.white} />
                ) : null}
              </View>
              <AppText
                size="sm"
                color={item.done ? 'muted' : 'primary'}
                style={[styles.bulletText, item.done && styles.doneText]}
              >
                {item.label}
              </AppText>
            </Pressable>
          ))}
        </AppCard>
      ) : null}

      {guidance.officialLinks?.length > 0 ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
            Official Resources
          </AppText>
          {guidance.officialLinks.map((link) => (
            <Pressable
              key={link.url}
              onPress={() => handleOpenLink(link.url)}
              style={styles.linkRow}
            >
              <AppText size="sm" weight="medium" color="brand" style={styles.bulletText}>
                {link.label}
              </AppText>
              <Ionicons
                name="open-outline"
                size={16}
                color={theme.colors.primaryBlue}
              />
            </Pressable>
          ))}
        </AppCard>
      ) : null}

      {relatedDocuments.length > 0 ? (
        <AppCard style={styles.card}>
          <AppText size="xs" color="secondary" style={styles.relatedLabel}>
            Related MngWell Records
          </AppText>
          {relatedDocuments.map((doc) => (
            <Pressable
              key={doc.id}
              onPress={() =>
                navigation.navigate('Documents', {
                  screen: 'DocumentDetails',
                  params: { document: doc },
                })
              }
              style={styles.relatedRow}
            >
              <AppText size="sm" weight="semibold" color="primary" style={styles.bulletText}>
                {doc.name}
              </AppText>
              <AppText size="xs" weight="semibold" color="brand">
                View Record →
              </AppText>
            </Pressable>
          ))}
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
  },
  disclaimerCard: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
    marginBottom: theme.spacing.md,
  },
  authorityText: {
    marginTop: 4,
  },
  updatedText: {
    marginTop: 2,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  checklistNote: {
    marginBottom: theme.spacing.xs,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  bulletText: {
    flex: 1,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaBlock: {
    marginBottom: theme.spacing.sm,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: theme.borderRadius.sm,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  doneText: {
    textDecorationLine: 'line-through',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  relatedLabel: {
    marginBottom: theme.spacing.xs,
  },
  relatedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
});
