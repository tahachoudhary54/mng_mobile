import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  disconnectWhatsApp,
  fetchWhatsAppStatus,
  reconnectWhatsApp,
  sendWhatsAppTest,
} from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminWhatsAppScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('');
  const [testError, setTestError] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    setStatusData(null);
    setError(null);
    setTestPhone('');
    setTestMessage('');
    setTestError('');
    setLoading(Boolean(token));
  }, [token]);

  const loadStatus = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (!statusData) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchWhatsAppStatus(token);
        setStatusData(res);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load WhatsApp status.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, statusData]
  );

  useFocusEffect(
    useCallback(() => {
      loadStatus();
    }, [loadStatus])
  );

  const handleReconnect = () => {
    if (!token || actionBusy) return;
    Alert.alert(
      'Reconnect WhatsApp',
      'Reconnect the WhatsApp socket? You can also reset the session if a new QR scan is needed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reconnect',
          onPress: async () => {
            setActionBusy(true);
            try {
              const next = await reconnectWhatsApp(token, false);
              setStatusData(next);
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert('Reconnect Failed', err?.message || 'Could not reconnect.');
            } finally {
              setActionBusy(false);
            }
          },
        },
        {
          text: 'Reset & Reconnect',
          style: 'destructive',
          onPress: async () => {
            setActionBusy(true);
            try {
              const next = await reconnectWhatsApp(token, true);
              setStatusData(next);
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert('Reset Failed', err?.message || 'Could not reset session.');
            } finally {
              setActionBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleDisconnect = () => {
    if (!token || actionBusy) return;
    Alert.alert(
      'Disconnect WhatsApp',
      'This will log out and disconnect the active WhatsApp session. Automated WhatsApp reminders will stop until re-linked.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            setActionBusy(true);
            try {
              const next = await disconnectWhatsApp(token, true);
              setStatusData(next);
              Alert.alert('Disconnected', 'WhatsApp session has been disconnected.');
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert('Disconnect Failed', err?.message || 'Could not disconnect.');
            } finally {
              setActionBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleSendTest = async () => {
    if (!token || sendingTest) return;
    const trimmedPhone = testPhone.trim();
    if (!trimmedPhone || trimmedPhone.replace(/\D/g, '').length < 10) {
      setTestError('Enter a valid recipient phone number (with country code or 10 digits).');
      return;
    }

    setTestError('');
    setSendingTest(true);
    try {
      const res = await sendWhatsAppTest(token, {
        phone: trimmedPhone,
        message: testMessage,
      });
      Alert.alert(
        'Test Message Sent',
        `Delivered to ${res.recipient || trimmedPhone}${
          res.messageId ? ` (ID: ${res.messageId})` : ''
        }.`
      );
      setTestMessage('');
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        logout?.();
        return;
      }
      Alert.alert(
        'Test Message Failed',
        err?.message || 'Could not send WhatsApp test message.'
      );
    } finally {
      setSendingTest(false);
    }
  };

  const isConnected = statusData?.status === 'connected';

  return (
    <ScreenContainer
      scrollable
      edges={['top', 'bottom']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadStatus({ isRefresh: true })}
          tintColor={theme.colors.primaryBlue}
        />
      }
    >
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
            WhatsApp Management
          </AppText>
          <AppText size="xs" color="secondary">
            Manage Baileys connection, QR link, logs, and reminders
          </AppText>
        </View>
      </View>

      {loading && !statusData ? (
        <LoadingIndicator message="Checking WhatsApp connection..." />
      ) : error && !statusData ? (
        <AppCard>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
            Unable to load status
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadStatus()}
            style={styles.retryBtn}
          />
        </AppCard>
      ) : (
        <>
          {/* Connection Status Card */}
          <AppCard style={styles.card}>
            <View style={styles.statusHeader}>
              <AppText size="md" weight="bold" color="navy">
                Connection Status
              </AppText>
              <View
                style={[
                  styles.statusBadge,
                  isConnected ? styles.connectedBadge : styles.otherBadge,
                ]}
              >
                <AppText
                  size="xs"
                  weight="semibold"
                  color={isConnected ? 'brand' : 'secondary'}
                >
                  {String(statusData?.status || 'unknown').toUpperCase()}
                </AppText>
              </View>
            </View>

            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Service Enabled
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {statusData?.enabled ? 'Yes' : 'No'}
              </AppText>
            </View>
            <View style={styles.infoRow}>
              <AppText size="sm" color="secondary">
                Operational
              </AppText>
              <AppText size="sm" weight="medium" color="primary">
                {statusData?.operational ? 'Operational' : 'Not Operational'}
              </AppText>
            </View>
            {statusData?.name ? (
              <View style={styles.infoRow}>
                <AppText size="sm" color="secondary">
                  Account Name
                </AppText>
                <AppText size="sm" weight="medium" color="primary">
                  {statusData.name}
                </AppText>
              </View>
            ) : null}
            {statusData?.phone ? (
              <View style={styles.infoRow}>
                <AppText size="sm" color="secondary">
                  Linked Number
                </AppText>
                <AppText size="sm" weight="medium" color="primary">
                  {statusData.phone}
                </AppText>
              </View>
            ) : null}
            {statusData?.lastError ? (
              <AppText size="xs" color="error" style={styles.lastError}>
                Last error: {statusData.lastError}
              </AppText>
            ) : null}

            <View style={styles.actionsGrid}>
              <PrimaryButton
                title="QR Connection"
                onPress={() => navigation.navigate('AdminWhatsAppQR')}
                style={styles.halfBtn}
              />
              <SecondaryButton
                title={actionBusy ? 'Working...' : 'Reconnect'}
                onPress={handleReconnect}
                disabled={actionBusy}
                style={styles.halfBtn}
              />
            </View>
            <SecondaryButton
              title="Disconnect WhatsApp"
              onPress={handleDisconnect}
              disabled={actionBusy}
              style={styles.disconnectBtn}
            />
          </AppCard>

          {/* Navigation Links */}
          <AppCard padded={false} style={styles.card}>
            <Pressable
              onPress={() => navigation.navigate('AdminWhatsAppLogs')}
              style={[styles.navRow, styles.rowDivider]}
            >
              <View style={styles.navLeft}>
                <Ionicons
                  name="document-text-outline"
                  size={18}
                  color={theme.colors.primaryBlue}
                />
                <AppText size="sm" weight="medium" color="primary">
                  WhatsApp Delivery Logs
                </AppText>
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.secondaryText}
              />
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate('AdminWhatsAppReminders')}
              style={styles.navRow}
            >
              <View style={styles.navLeft}>
                <Ionicons
                  name="alarm-outline"
                  size={18}
                  color={theme.colors.primaryBlue}
                />
                <AppText size="sm" weight="medium" color="primary">
                  Upcoming Automated Reminders
                </AppText>
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.secondaryText}
              />
            </Pressable>
          </AppCard>

          {/* Send Test Message */}
          <AppCard style={styles.card}>
            <AppText size="md" weight="bold" color="navy" style={styles.sectionTitle}>
              Send Test Message
            </AppText>
            <AppTextInput
              label="Recipient Phone Number"
              value={testPhone}
              onChangeText={(t) => {
                setTestPhone(t);
                if (testError) setTestError('');
              }}
              keyboardType="phone-pad"
              placeholder="+919876543210"
              error={testError}
            />
            <AppTextInput
              label="Message (Optional)"
              value={testMessage}
              onChangeText={setTestMessage}
              multiline
              numberOfLines={3}
              inputStyle={styles.multilineInput}
              placeholder="Leave blank to send default MngWell test message"
            />
            <PrimaryButton
              title={sendingTest ? 'Sending...' : 'Send Test Message'}
              onPress={handleSendTest}
              disabled={sendingTest || !isConnected}
            />
            {!isConnected ? (
              <AppText size="xs" color="muted" style={styles.connectHint}>
                Connect WhatsApp before sending a test message.
              </AppText>
            ) : null}
          </AppCard>
        </>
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
  card: {
    marginBottom: theme.spacing.md,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
  },
  connectedBadge: {
    backgroundColor: theme.colors.lightBlue,
  },
  otherBadge: {
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  lastError: {
    marginTop: theme.spacing.xs,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
  disconnectBtn: {
    borderColor: theme.colors.error,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  rowDivider: {
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  multilineInput: {
    height: 80,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
  connectHint: {
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
});

