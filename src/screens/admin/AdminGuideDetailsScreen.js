import React, { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { deleteAdminGuide } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminGuideDetailsScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const [guide, setGuide] = useState(route.params.guide);
  const [deleting, setDeleting] = useState(false);

  const handleOpenLink = async (url) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Cannot Open Link', 'Unable to open this URL.');
      }
    } catch {
      Alert.alert('Cannot Open Link', 'Failed to open external link.');
    }
  };

  const handleDelete = () => {
    if (!token || deleting) return;
    Alert.alert(
      'Archive & Remove Guide',
      `Archive "${guide.title}"? This will unpublish the guide and remove it from user-facing Renewal Guidance.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive Guide',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAdminGuide(token, guide.id);
              Alert.alert('Guide Archived', 'The renewal guide has been archived.', [
                { text: 'OK', onPress: () => navigation.goBack() },
              ]);
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Archive Failed',
                err?.message || 'Could not archive this guide.'
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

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
        <AppText
          size="lg"
          weight="bold"
          color="navy"
          style={styles.headerTitle}
          numberOfLines={1}
        >
          {guide.title}
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Status
          </AppText>
          <AppText size="sm" weight="semibold" color="brand">
            {guide.published ? 'Published' : 'Draft'}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Slug
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {guide.slug}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Category
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {guide.category}
          </AppText>
        </View>
        {guide.authority ? (
          <View style={styles.infoRow}>
            <AppText size="sm" color="secondary">
              Authority
            </AppText>
            <AppText size="sm" weight="medium" color="primary" style={styles.rightVal}>
              {guide.authority}
            </AppText>
          </View>
        ) : null}
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Last Verified
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {guide.lastVerifiedAt || 'Not set'}
          </AppText>
        </View>
      </AppCard>

      {guide.requiredDocuments?.length > 0 ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
            Required Documents
          </AppText>
          {guide.requiredDocuments.map((doc) => (
            <View key={doc} style={styles.bulletRow}>
              <AppText size="sm" color="brand">
                •
              </AppText>
              <AppText size="sm" color="primary" style={styles.flexText}>
                {doc}
              </AppText>
            </View>
          ))}
        </AppCard>
      ) : null}

      <AppCard style={styles.card}>
        <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
          Steps ({guide.steps?.length || 0})
        </AppText>
        {guide.steps?.length > 0 ? (
          guide.steps.map((step, idx) => (
            <View key={`${idx}-${step}`} style={styles.stepRow}>
              <View style={styles.stepNum}>
                <AppText size="xs" weight="bold" color="brand">
                  {idx + 1}
                </AppText>
              </View>
              <AppText size="sm" color="primary" style={styles.flexText}>
                {step}
              </AppText>
            </View>
          ))
        ) : (
          <AppText size="xs" color="secondary">
            No steps added yet.
          </AppText>
        )}
      </AppCard>

      {guide.fees || guide.processing || guide.notes ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
            Additional Details
          </AppText>
          {guide.fees ? (
            <View style={styles.metaBlock}>
              <AppText size="xs" weight="semibold" color="secondary">
                Fees
              </AppText>
              <AppText size="sm" color="primary">
                {guide.fees}
              </AppText>
            </View>
          ) : null}
          {guide.processing ? (
            <View style={styles.metaBlock}>
              <AppText size="xs" weight="semibold" color="secondary">
                Processing
              </AppText>
              <AppText size="sm" color="primary">
                {guide.processing}
              </AppText>
            </View>
          ) : null}
          {guide.notes ? (
            <View style={styles.metaBlock}>
              <AppText size="xs" weight="semibold" color="secondary">
                Notes
              </AppText>
              <AppText size="sm" color="primary">
                {guide.notes}
              </AppText>
            </View>
          ) : null}
        </AppCard>
      ) : null}

      {guide.officialLinks?.length > 0 ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
            Official Sources
          </AppText>
          {guide.officialLinks.map((link) => (
            <Pressable
              key={link.url}
              onPress={() => handleOpenLink(link.url)}
              style={styles.linkRow}
            >
              <AppText size="sm" weight="medium" color="brand" style={styles.flexText}>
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

      <PrimaryButton
        title="Edit Guide"
        onPress={() =>
          navigation.navigate('AdminEditGuide', {
            guide,
            onUpdated: (updated) => setGuide(updated),
          })
        }
        style={styles.editBtn}
      />

      <SecondaryButton
        title={deleting ? 'Archiving...' : 'Archive Guide'}
        onPress={handleDelete}
        disabled={deleting}
        style={styles.deleteBtn}
      />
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
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.md,
  },
  rightVal: {
    flex: 1,
    textAlign: 'right',
  },
  bulletRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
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
  flexText: {
    flex: 1,
  },
  metaBlock: {
    marginBottom: theme.spacing.sm,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  editBtn: {
    marginBottom: theme.spacing.sm,
  },
  deleteBtn: {
    borderColor: theme.colors.error,
    marginBottom: theme.spacing.lg,
  },
});

