import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  ScreenContainer,
} from '../../components';
import { theme } from '../../theme';

export default function InvoiceDetailsScreen({ navigation, route }) {
  const { invoice } = route.params;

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
        <AppText size="lg" weight="bold" color="navy">
          Invoice Details
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Invoice Number
          </AppText>
          <AppText size="sm" weight="semibold" color="primary">
            {invoice.invoiceNumber}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Billing Date
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {invoice.date || 'N/A'}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Plan
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {invoice.planName}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Payment Method
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {invoice.paymentMethod}
          </AppText>
        </View>
        {invoice.paymentReference ? (
          <View style={styles.infoRow}>
            <AppText size="sm" color="secondary">
              Reference
            </AppText>
            <AppText size="sm" weight="medium" color="primary">
              {invoice.paymentReference}
            </AppText>
          </View>
        ) : null}
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Status
          </AppText>
          <AppText size="sm" weight="semibold" color="brand">
            {invoice.statusLabel}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Email Delivery
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {invoice.deliveryStatus}
          </AppText>
        </View>
        <View style={styles.totalRow}>
          <AppText size="md" weight="semibold" color="navy">
            Amount
          </AppText>
          <AppText size="lg" weight="bold" color="navy">
            {invoice.amount}
          </AppText>
        </View>
      </AppCard>

      <AppCard style={styles.card}>
        <AppText size="sm" weight="semibold" color="navy" style={styles.sectionTitle}>
          Customer Information
        </AppText>
        <AppText size="sm" color="primary">
          {invoice.customerName}
        </AppText>
        {invoice.customerEmail ? (
          <AppText size="xs" color="secondary">
            {invoice.customerEmail}
          </AppText>
        ) : null}
      </AppCard>

      <AppCard style={styles.noteCard}>
        <AppText size="xs" color="navy">
          Invoices are delivered directly to your registered email address by MngWell once confirmed.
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
  card: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.lg,
  },
  noteCard: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
  },
  sectionTitle: {
    marginBottom: theme.spacing.xs,
  },
});
