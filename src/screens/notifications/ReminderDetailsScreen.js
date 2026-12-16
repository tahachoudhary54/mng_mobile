import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { REMINDER_DAY_OPTIONS } from '../../constants/notificationsConfig';
import {
  formatReminderSchedule,
  sendDocumentEmailReminder,
  updateDocumentReminders,
} from '../../services/notificationService';
import { theme } from '../../theme';

export default function ReminderDetailsScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const { reminder: initialReminder, planId = 'free', onUpdate } = route.params;

  const [savedReminder, setSavedReminder] = useState(initialReminder);
  const [days, setDays] = useState(
    Array.isArray(initialReminder?.days) ? initialReminder.days : [30, 7, 2]
  );
  const [channels, setChannels] = useState(() => ({
    email: Boolean(initialReminder?.channels?.email ?? true),
    inApp:
      planId === 'premium' && Boolean(initialReminder?.channels?.inApp ?? true),
    whatsapp:
      planId === 'premium' && Boolean(initialReminder?.channels?.whatsapp ?? false),
  }));
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [error, setError] = useState(null);

  const isDirty = useMemo(() => {
    const savedDays = [...(savedReminder?.days || [])].sort((a, b) => a - b);
    const currentDays = [...days].sort((a, b) => a - b);
    if (savedDays.length !== currentDays.length) return true;
    for (let i = 0; i < savedDays.length; i += 1) {
      if (savedDays[i] !== currentDays[i]) return true;
    }
    const sc = savedReminder?.channels || {};
    return (
      Boolean(sc.email) !== Boolean(channels.email) ||
      Boolean(sc.inApp) !== Boolean(channels.inApp) ||
      Boolean(sc.whatsapp) !== Boolean(channels.whatsapp)
    );
  }, [savedReminder, days, channels]);

  const toggleDay = (dayValue) => {
    setError(null);
    setDays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => b - a)
    );
  };

  const toggleChannel = (key) => {
    if (key === 'inApp' && planId !== 'premium') {
      Alert.alert(
        'Premium feature',
        'Website notifications are available on the Premium Plan.'
      );
      return;
    }
    if (key === 'whatsapp' && planId !== 'premium') {
      Alert.alert(
        'Premium feature',
        'WhatsApp reminders are available on the Premium Plan. Email reminders are available on Free.'
      );
      return;
    }
    setError(null);
    setChannels((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async () => {
    if (!token || saving) return;

    setSaving(true);
    setError(null);

    try {
      const updatedDoc = await updateDocumentReminders(
        token,
        savedReminder.documentId,
        {
          days,
          email: channels.email,
          inApp: planId === 'premium' ? channels.inApp : false,
          whatsapp: planId === 'premium' ? channels.whatsapp : false,
        }
      );

      const confirmedDays = Array.isArray(updatedDoc?.reminders?.days)
        ? updatedDoc.reminders.days.map(Number)
        : days;
      const confirmedChannels = {
        email: Boolean(updatedDoc?.reminders?.email ?? channels.email),
        inApp: Boolean(updatedDoc?.reminders?.inApp ?? channels.inApp),
        whatsapp: Boolean(updatedDoc?.reminders?.whatsapp ?? channels.whatsapp),
      };

      const anyChannel =
        confirmedChannels.email ||
        confirmedChannels.inApp ||
        confirmedChannels.whatsapp;

      const nextReminder = {
        ...savedReminder,
        days: confirmedDays,
        schedule: formatReminderSchedule(confirmedDays),
        channels: confirmedChannels,
        status:
          !anyChannel || confirmedDays.length === 0
            ? 'Paused'
            : savedReminder.document?.status || savedReminder.status,
        document: updatedDoc
          ? {
              ...savedReminder.document,
              reminders: updatedDoc.reminders,
            }
          : savedReminder.document,
      };

      setSavedReminder(nextReminder);
      setDays(confirmedDays);
      setChannels(confirmedChannels);
      onUpdate?.(nextReminder);

      Alert.alert('Saved', 'Reminder settings updated successfully.');
    } catch (err) {
      if (err?.status === 401) {
        logout?.();
        return;
      }
      setError(
        err?.message || 'Could not save reminder settings. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSendEmailNow = async () => {
    if (!token || sendingTest) return;
    setSendingTest(true);
    setError(null);

    try {
      await sendDocumentEmailReminder(token, savedReminder.documentId);
      Alert.alert(
        'Email Sent',
        'An email reminder for this document has been sent to your registered email.'
      );
    } catch (err) {
      if (err?.status === 401) {
        logout?.();
        return;
      }
      Alert.alert(
        'Could Not Send Email',
        err?.message || 'Failed to send email reminder.'
      );
    } finally {
      setSendingTest(false);
    }
  };

  const openDocument = () => {
    if (savedReminder?.document) {
      navigation.navigate('Documents', {
        screen: 'DocumentDetails',
        params: { document: savedReminder.document },
      });
    } else {
      navigation.navigate('Documents');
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
          Reminder Details
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppText size="md" weight="semibold" color="navy" style={styles.docTitle}>
          {savedReminder.documentName}
        </AppText>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Expiry Date
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {savedReminder.expiryDate || 'Not set'}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Status
          </AppText>
          <AppText size="sm" weight="semibold" color="brand">
            {savedReminder.status}
          </AppText>
        </View>
        <Pressable onPress={openDocument} style={styles.docLink}>
          <AppText size="xs" weight="semibold" color="brand">
            View Related Document →
          </AppText>
        </Pressable>
      </AppCard>

      <AppCard style={styles.card}>
        <AppText size="sm" weight="semibold" color="navy" style={styles.sectionTitle}>
          Reminder Schedule
        </AppText>
        <AppText size="xs" color="secondary" style={styles.scheduleHint}>
          Choose when MngWell should remind you before expiry.
        </AppText>
        <View style={styles.chipsWrap}>
          {REMINDER_DAY_OPTIONS.map((opt) => {
            const active = days.includes(opt.days);
            return (
              <Pressable
                key={opt.days}
                onPress={() => toggleDay(opt.days)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <AppText
                  size="xs"
                  weight="medium"
                  color={active ? 'inverse' : 'secondary'}
                >
                  {opt.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppCard style={styles.card} padded={false}>
        <View style={[styles.channelRow, styles.rowDivider]}>
          <AppText size="sm" weight="medium" color="primary">
            Email Reminders
          </AppText>
          <Switch
            value={channels.email}
            onValueChange={() => toggleChannel('email')}
            trackColor={{
              false: theme.colors.border,
              true: theme.colors.primaryBlue,
            }}
          />
        </View>

        {planId === 'premium' ? (
          <View style={[styles.channelRow, styles.rowDivider]}>
            <AppText size="sm" weight="medium" color="primary">
              Website Notifications
            </AppText>
            <Switch
              value={channels.inApp}
              onValueChange={() => toggleChannel('inApp')}
              trackColor={{
                false: theme.colors.border,
                true: theme.colors.primaryBlue,
              }}
            />
          </View>
        ) : (
          <View style={[styles.channelRow, styles.rowDivider, styles.restrictedChannelRow]}>
            <View style={styles.restrictedLabelRow}>
              <AppText size="sm" weight="medium" color="primary">
                Website Notifications
              </AppText>
              <View style={styles.premiumBadge}>
                <AppText size="xs" weight="semibold" color="brand">
                  Premium required
                </AppText>
              </View>
            </View>
            <AppText size="xs" color="muted">Unavailable on Free</AppText>
          </View>
        )}

        <View style={[styles.channelRow, planId !== 'premium' && styles.restrictedChannelRow]}>
          <View style={planId === 'premium' ? styles.premiumRow : styles.restrictedLabelRow}>
            <AppText size="sm" weight="medium" color="primary">
              WhatsApp Reminders
            </AppText>
            <View style={styles.premiumBadge}>
              <AppText size="xs" weight="semibold" color="brand">
                {planId === 'premium' ? 'Premium Active' : 'Premium required'}
              </AppText>
            </View>
          </View>
          {planId === 'premium' ? (
            <Switch
              value={channels.whatsapp}
              onValueChange={() => toggleChannel('whatsapp')}
              trackColor={{
                false: theme.colors.border,
                true: theme.colors.primaryBlue,
              }}
            />
          ) : (
            <AppText size="xs" color="muted">Unavailable on Free</AppText>
          )}
        </View>
      </AppCard>

      {error ? (
        <AppCard style={styles.errorBanner}>
          <AppText size="xs" color="error">
            {error}
          </AppText>
        </AppCard>
      ) : null}

      <PrimaryButton
        title={saving ? 'Saving...' : 'Save Reminder Settings'}
        onPress={handleSave}
        disabled={!isDirty || saving}
        style={styles.saveButton}
      />

      {savedReminder.confirmed &&
      savedReminder.expiryDateRaw &&
      savedReminder.channels?.email ? (
        <SecondaryButton
          title={sendingTest ? 'Sending Email...' : 'Send Email Reminder Now'}
          onPress={handleSendEmailNow}
          disabled={sendingTest || isDirty}
          style={styles.sendNowButton}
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
  docTitle: {
    marginBottom: theme.spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
  },
  docLink: {
    marginTop: theme.spacing.sm,
  },
  sectionTitle: {
    marginBottom: 4,
  },
  scheduleHint: {
    marginBottom: theme.spacing.sm,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 7,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  channelRow: {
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
  premiumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  restrictedChannelRow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: theme.spacing.xs,
  },
  restrictedLabelRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  premiumBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 1,
    borderRadius: theme.borderRadius.full,
  },
  errorBanner: {
    marginBottom: theme.spacing.md,
    borderColor: theme.colors.error,
  },
  saveButton: {
    marginBottom: theme.spacing.sm,
  },
  sendNowButton: {
    marginBottom: theme.spacing.lg,
  },
});
