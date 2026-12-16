import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  LoadingIndicator,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchWhatsAppQR } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminWhatsAppQRScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [qrState, setQrState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadQR = useCallback(
    async ({ silent = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (!silent) setLoading(true);
      setError(null);

      try {
        const res = await fetchWhatsAppQR(token);
        setQrState(res);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load WhatsApp QR code.');
      } finally {
        setLoading(false);
      }
    },
    [token, logout]
  );

  useEffect(() => {
    loadQR();
  }, [loadQR]);

  // Poll every 4s while waiting for QR or scan completion.
  useEffect(() => {
    if (!token || qrState?.connected) return undefined;
    const timer = setInterval(() => {
      loadQR({ silent: true });
    }, 4000);
    return () => clearInterval(timer);
  }, [token, qrState?.connected, loadQR]);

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
        <View style={styles.headerText}>
          <AppText size="lg" weight="bold" color="navy">
            WhatsApp QR Link
          </AppText>
          <AppText size="xs" color="secondary">
            Scan with WhatsApp Linked Devices
          </AppText>
        </View>
      </View>

      {loading && !qrState ? (
        <LoadingIndicator message="Requesting WhatsApp QR code..." />
      ) : error && !qrState ? (
        <AppCard>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
            QR Unavailable
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadQR()}
            style={styles.retryBtn}
          />
        </AppCard>
      ) : qrState?.connected ? (
        <AppCard style={styles.centerCard}>
          <Ionicons
            name="checkmark-circle"
            size={44}
            color={theme.colors.primaryBlue}
          />
          <AppText size="md" weight="bold" color="navy" style={styles.stateTitle}>
            WhatsApp Connected
          </AppText>
          <AppText size="xs" color="secondary" style={styles.stateDesc}>
            {qrState.name ? `${qrState.name} · ` : ''}
            {qrState.phone || 'Session is active.'}
          </AppText>
        </AppCard>
      ) : qrState?.qrDataUrl ? (
        <AppCard style={styles.centerCard}>
          <Image
            source={{ uri: qrState.qrDataUrl }}
            style={styles.qrImage}
            resizeMode="contain"
          />
          <AppText size="sm" weight="semibold" color="navy" style={styles.stateTitle}>
            Status: {qrState.status || 'QR Required'}
          </AppText>
          {qrState.generatedAt ? (
            <AppText size="xs" color="muted" style={styles.stateDesc}>
              Generated: {new Date(qrState.generatedAt).toLocaleTimeString()}
            </AppText>
          ) : null}
          <SecondaryButton
            title="Refresh QR"
            onPress={() => loadQR()}
            style={styles.refreshBtn}
          />
        </AppCard>
      ) : (
        <AppCard style={styles.centerCard}>
          <LoadingIndicator
            message={
              qrState?.message ||
              'Generating QR code. This screen refreshes automatically...'
            }
          />
          <SecondaryButton
            title="Refresh Now"
            onPress={() => loadQR()}
            style={styles.refreshBtn}
          />
        </AppCard>
      )}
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
  headerText: {
    flex: 1,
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
  errTitle: {
    marginBottom: 4,
  },
  errText: {
    marginBottom: theme.spacing.sm,
  },
  retryBtn: {
    height: 36,
    alignSelf: 'flex-start',
  },
  centerCard: {
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  qrImage: {
    width: 240,
    height: 240,
    marginBottom: theme.spacing.md,
  },
  stateTitle: {
    marginTop: theme.spacing.xs,
  },
  stateDesc: {
    marginTop: 4,
    textAlign: 'center',
  },
  refreshBtn: {
    marginTop: theme.spacing.md,
    minWidth: 140,
  },
});

