import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCard, AppText, PrimaryButton, ScreenContainer } from '../../components';
import { isWarrantyEligibleDocument } from '../../services/warrantyClaimService';
import { theme } from '../../theme';

export default function AssetDetailsScreen({ navigation, route }) {
  const { asset } = route.params;
  const relatedDocs = Array.isArray(asset?.relatedDocuments)
    ? asset.relatedDocuments
    : [];
  const primaryDoc = asset?.primaryDocument || relatedDocs[0] || null;
  const canStartWarrantyClaim =
    isWarrantyEligibleDocument(primaryDoc) ||
    asset?.category === 'Electronics' ||
    Boolean(asset?.warrantyEnd);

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
          {asset.name}
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
          Asset Information
        </AppText>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Category
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {asset.category}
          </AppText>
        </View>
        {asset.details ? (
          <View style={styles.infoRow}>
            <AppText size="sm" color="secondary">
              Details
            </AppText>
            <AppText size="sm" weight="medium" color="primary">
              {asset.details}
            </AppText>
          </View>
        ) : null}
      </AppCard>

      <AppCard style={styles.card}>
        <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
          Warranty & Validity
        </AppText>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Status
          </AppText>
          <AppText size="sm" weight="semibold" color="brand">
            {asset.warrantyStatus}
          </AppText>
        </View>
        {asset.warrantyEnd ? (
          <View style={styles.infoRow}>
            <AppText size="sm" color="secondary">
              Expiry / Valid Until
            </AppText>
            <AppText size="sm" weight="medium" color="primary">
              {asset.warrantyEnd}
            </AppText>
          </View>
        ) : null}
      </AppCard>

      <AppCard style={styles.card}>
        <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
          Related Documents
        </AppText>
        {relatedDocs.length === 0 ? (
          <AppText size="sm" color="secondary">
            No related documents linked yet.
          </AppText>
        ) : (
          relatedDocs.map((doc) => (
            <Pressable
              key={doc.id}
              onPress={() =>
                navigation.navigate('Documents', {
                  screen: 'DocumentDetails',
                  params: { document: doc },
                })
              }
              style={styles.docRow}
            >
              <AppText size="sm" weight="medium" color="primary" style={styles.docName}>
                {doc.name}
              </AppText>
              <AppText size="xs" weight="semibold" color="brand">
                View →
              </AppText>
            </Pressable>
          ))
        )}
      </AppCard>

      {canStartWarrantyClaim && primaryDoc ? (
        <PrimaryButton
          title="Start Warranty Claim"
          onPress={() =>
            navigation.navigate('WarrantyClaim', {
              documentId: primaryDoc.id || primaryDoc._id,
              document: primaryDoc,
            })
          }
          style={styles.claimButton}
        />
      ) : null}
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
    gap: theme.spacing.sm,
  },
  docRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  docName: {
    flex: 1,
  },
  claimButton: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
});
