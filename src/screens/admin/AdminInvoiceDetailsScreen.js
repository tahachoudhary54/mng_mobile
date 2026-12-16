import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  downloadAdminInvoicePdf,
  updateAdminInvoiceStatus,
} from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminInvoiceDetailsScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const [invoice, setInvoice] = useState(route.params.invoice);
  const [paymentReference, setPaymentReference] = useState(
    invoice.paymentReference || ''
  );
  const [updating, setUpdating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handleStatusUpdate = (nextStatus) => {
    if (!token || updating) return;

    if (nextStatus === 'paid' && !paymentReference.trim()) {
      Alert.alert(
        'Payment Reference Required',
        'Enter a verified payment reference before marking this invoice paid.'
      );
      return;
    }

    const labelMap = {
      paid: 'Mark as Paid',
      overdue: 'Mark Overdue',
      cancelled: 'Cancel Invoice',
    };

    Alert.alert(
      labelMap[nextStatus] || 'Update Invoice',
      `Set invoice ${invoice.invoiceNumber} status to "${nextStatus}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: nextStatus === 'cancelled' ? 'destructive' : 'default',
          onPress: async () => {
            setUpdating(true);
            try {
              const updated = await updateAdminInvoiceStatus(token, invoice.id, {
                status: nextStatus,
                paymentReference:
                  nextStatus === 'paid' ? paymentReference.trim() : undefined,
              });
              if (updated) {
                setInvoice((prev) => ({
                  ...prev,
                  ...updated,
                  customerName: prev.customerName,
                  customerEmail: prev.customerEmail,
                }));
              }
              Alert.alert(
                'Invoice Updated',
                `Invoice status updated to ${nextStatus}.`
              );
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Update Failed',
                err?.message || 'Could not update invoice status.'
              );
            } finally {
              setUpdating(false);
            }
          },
        },
      ]
    );
  };

  const handleDownloadPdf = async () => {
    if (!token || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const res = await downloadAdminInvoicePdf(
        token,
        invoice.id,
        invoice.invoiceNumber
      );
      if (!res.shared) {
        Alert.alert(
          'PDF Downloaded',
          'Invoice PDF saved locally. Sharing is unavailable on this device.'
        );
      }
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        logout?.();
        return;
      }
      Alert.alert(
        'Download Failed',
        err?.message || 'Could not download invoice PDF.'
      );
    } finally {
      setDownloadingPdf(false);
    }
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
          {invoice.invoiceNumber}
        </AppText>
      </View>

      {/* Summary */}
      <AppCard style={styles.card}>
        <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
          Invoice Summary
        </AppText>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Invoice Status
          </AppText>
          <AppText size="sm" weight="semibold" color="brand">
            {String(invoice.status).toUpperCase()}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Payment Status
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {invoice.paymentStatus}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Plan / Service
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {invoice.planId === 'free' ? 'Free Plan' : 'Premium Plan'} ({invoice.service})
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Description
          </AppText>
          <AppText size="sm" weight="medium" color="primary" style={styles.rightVal}>
            {invoice.description}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Invoice Date
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {invoice.invoiceDate || '—'}
          </AppText>
        </View>
        {invoice.dueDate ? (
          <View style={styles.infoRow}>
            <AppText size="sm" color="secondary">
              Due Date
            </AppText>
            <AppText size="sm" weight="medium" color="primary">
              {invoice.dueDate}
            </AppText>
          </View>
        ) : null}
        {invoice.paidAt ? (
          <View style={styles.infoRow}>
            <AppText size="sm" color="secondary">
              Paid On
            </AppText>
            <AppText size="sm" weight="medium" color="primary">
              {invoice.paidAt}
            </AppText>
          </View>
        ) : null}
        <View style={styles.totalRow}>
          <AppText size="md" weight="semibold" color="navy">
            Total ({invoice.currency})
          </AppText>
          <AppText size="lg" weight="bold" color="navy">
            {invoice.amountLabel}
          </AppText>
        </View>
      </AppCard>

      {/* Customer */}
      <AppCard style={styles.card}>
        <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
          Customer
        </AppText>
        <AppText size="sm" weight="medium" color="primary">
          {invoice.customerName}
        </AppText>
        {invoice.customerEmail ? (
          <AppText size="xs" color="secondary">
            {invoice.customerEmail}
          </AppText>
        ) : null}
      </AppCard>

      {/* PDF Access */}
      <SecondaryButton
        title={downloadingPdf ? 'Preparing PDF...' : 'Download / Share Invoice PDF'}
        onPress={handleDownloadPdf}
        disabled={downloadingPdf}
        style={styles.pdfBtn}
      />

      {/* Payment Verification & Status Actions */}
      {invoice.status !== 'paid' ? (
        <AppCard style={styles.card}>
          <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
            Update Invoice / Payment
          </AppText>
          <AppTextInput
            label="Verified Payment Reference"
            value={paymentReference}
            onChangeText={setPaymentReference}
            placeholder="e.g. pay_... or bank UTR"
          />
          <PrimaryButton
            title={updating ? 'Updating...' : 'Mark Paid & Activate Plan'}
            onPress={() => handleStatusUpdate('paid')}
            disabled={updating}
            style={styles.actionBtn}
          />
          <View style={styles.secondaryActions}>
            <SecondaryButton
              title="Mark Overdue"
              onPress={() => handleStatusUpdate('overdue')}
              disabled={updating}
              style={styles.halfBtn}
            />
            <SecondaryButton
              title="Cancel Invoice"
              onPress={() => handleStatusUpdate('cancelled')}
              disabled={updating}
              style={[styles.halfBtn, styles.cancelBtn]}
            />
          </View>
        </AppCard>
      ) : invoice.paymentReference ? (
        <AppCard style={styles.card}>
          <AppText size="xs" color="secondary">
            Payment Reference
          </AppText>
          <AppText size="sm" weight="semibold" color="primary">
            {invoice.paymentReference}
          </AppText>
        </AppCard>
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
    gap: theme.spacing.md,
  },
  rightVal: {
    flex: 1,
    textAlign: 'right',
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
  pdfBtn: {
    marginBottom: theme.spacing.md,
  },
  actionBtn: {
    marginBottom: theme.spacing.sm,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
  cancelBtn: {
    borderColor: theme.colors.error,
  },
});

