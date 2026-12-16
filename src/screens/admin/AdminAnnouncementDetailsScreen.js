import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCard, AppText, ScreenContainer } from '../../components';
import { theme } from '../../theme';

export default function AdminAnnouncementDetailsScreen({ navigation, route }) {
  const { announcement } = route.params;

  return (
    <ScreenContainer scrollable edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.deepNavy} />
        </Pressable>
        <AppText size="lg" weight="bold" color="navy" style={styles.headerTitle} numberOfLines={1}>
          Announcement Details
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppText size="md" weight="bold" color="navy" style={styles.title}>
          {announcement.title}
        </AppText>
        <AppText size="sm" color="primary" style={styles.message}>
          {announcement.message}
        </AppText>
      </AppCard>

      <AppCard style={styles.card}>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Type
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {announcement.typeLabel}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Audience
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {announcement.audienceLabel}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            In-App Recipients
          </AppText>
          <AppText size="sm" weight="semibold" color="brand">
            {announcement.sentCount}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Published
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {announcement.publishedAt || '—'}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Created By
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {announcement.createdByName}
          </AppText>
        </View>
      </AppCard>

      <AppCard style={styles.noteCard}>
        <AppText size="xs" color="navy">
          Announcements are stored and displayed in users&apos; in-app Notifications tab. Editing or deleting published announcements is not supported by the backend.
        </AppText>
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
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
  card: {
    marginBottom: theme.spacing.md,
  },
  title: {
    marginBottom: theme.spacing.sm,
  },
  message: {
    lineHeight: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  noteCard: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
});

