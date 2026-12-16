import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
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
import { updateAdminPlans } from '../../services/adminService';
import { theme } from '../../theme';

const ALL_CHANNELS = [
  { key: 'email', label: 'Email' },
  { key: 'inApp', label: 'In-App' },
  { key: 'whatsapp', label: 'WhatsApp' },
];
const ALL_REMINDER_DAYS = [30, 7, 2];

export default function AdminEditPlanScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const { planId, plansMap } = route.params;
  const plan = plansMap?.[planId];

  const [name, setName] = useState(plan?.name || '');
  const [price, setPrice] = useState(
    plan?.price !== null && plan?.price !== undefined ? String(plan.price) : ''
  );
  const [durationValue, setDurationValue] = useState(
    plan?.durationValue !== null && plan?.durationValue !== undefined
      ? String(plan.durationValue)
      : ''
  );
  const [durationUnit, setDurationUnit] = useState(
    plan?.durationUnit === 'months' ? 'months' : 'years'
  );
  const [folderFileLimit, setFolderFileLimit] = useState(
    plan?.folderFileLimit !== null && plan?.folderFileLimit !== undefined
      ? String(plan.folderFileLimit)
      : ''
  );
  const [folderCountLimit, setFolderCountLimit] = useState(
    plan?.folderCountLimit !== null && plan?.folderCountLimit !== undefined
      ? String(plan.folderCountLimit)
      : ''
  );
  const [enabled, setEnabled] = useState(plan?.enabled !== false);
  const [familyFoldersAllowed, setFamilyFoldersAllowed] = useState(
    Boolean(plan?.familyFoldersAllowed)
  );
  const [whatsappRemindersAllowed, setWhatsappRemindersAllowed] = useState(
    Boolean(plan?.whatsappRemindersAllowed)
  );
  const [relationshipGraphAllowed, setRelationshipGraphAllowed] = useState(
    Boolean(plan?.relationshipGraphAllowed)
  );
  const [channelsAllowed, setChannelsAllowed] = useState(
    Array.isArray(plan?.channelsAllowed) ? plan.channelsAllowed : ['email', 'inApp']
  );
  const [reminderDaysAllowed, setReminderDaysAllowed] = useState(
    Array.isArray(plan?.reminderDaysAllowed) ? plan.reminderDaysAllowed : [30, 7, 2]
  );
  const [featuresText, setFeaturesText] = useState(
    Array.isArray(plan?.features) ? plan.features.join('\n') : ''
  );
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const toggleChannel = (ch) => {
    setChannelsAllowed((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  };

  const toggleDay = (d) => {
    setReminderDaysAllowed((prev) =>
      prev.includes(d)
        ? prev.filter((x) => x !== d)
        : [...prev, d].sort((a, b) => b - a)
    );
  };

  const validate = () => {
    const next = {};
    if (!name.trim()) next.name = 'Plan name is required.';

    if (price.trim() !== '') {
      const num = Number(price);
      if (!Number.isFinite(num) || num < 0) {
        next.price = 'Price must be a non-negative number.';
      }
    }

    if (folderFileLimit.trim() !== '') {
      const num = Number(folderFileLimit);
      if (!Number.isInteger(num) || num < 1) {
        next.folderFileLimit = 'Folder file limit must be a positive integer.';
      }
    }

    if (folderCountLimit.trim() !== '') {
      const num = Number(folderCountLimit);
      if (!Number.isInteger(num) || num < 1) {
        next.folderCountLimit = 'Folder count limit must be a positive integer.';
      }
    }

    if (planId === 'premium' && durationValue.trim() !== '') {
      const num = Number(durationValue);
      if (!Number.isInteger(num) || num < 1) {
        next.durationValue = 'Duration must be a positive whole number.';
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = () => {
    if (!token || saving || !validate()) return;

    Alert.alert(
      'Save Plan Configuration',
      `Update "${name.trim()}" in the plan catalog? Existing paid invoices and active user terms are not changed automatically.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: async () => {
            setSaving(true);
            try {
              const features = featuresText
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean);

              const updatedPlan = {
                ...plan,
                id: planId,
                name: name.trim(),
                price: price.trim() === '' ? null : Number(price),
                ...(planId === 'premium'
                  ? {
                      durationValue:
                        durationValue.trim() === '' ? null : Number(durationValue),
                      durationUnit,
                    }
                  : {}),
                folderFileLimit:
                  folderFileLimit.trim() === '' ? null : Number(folderFileLimit),
                folderCountLimit:
                  folderCountLimit.trim() === '' ? null : Number(folderCountLimit),
                enabled,
                familyFoldersAllowed,
                whatsappRemindersAllowed,
                relationshipGraphAllowed,
                channelsAllowed,
                reminderDaysAllowed,
                features,
              };

              await updateAdminPlans(token, {
                ...plansMap,
                [planId]: updatedPlan,
              });

              Alert.alert(
                'Plan Catalog Saved',
                'Plan configuration updated. Existing paid terms are not changed automatically.',
                [{ text: 'OK', onPress: () => navigation.goBack() }]
              );
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Save Failed',
                err?.message || 'Could not update plan configuration.'
              );
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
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
        <AppText size="lg" weight="bold" color="navy">
          Edit {plan?.name || planId}
        </AppText>
      </View>

      <AppCard style={styles.noticeCard}>
        <AppText size="xs" color="navy">
          Changes create a new catalog revision. Existing paid invoices and active user subscriptions are not retroactively billed or migrated.
        </AppText>
      </AppCard>

      <AppCard style={styles.card}>
        <AppTextInput
          label="Plan Name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (errors.name) setErrors((p) => ({ ...p, name: null }));
          }}
          error={errors.name}
        />

        <AppTextInput
          label={`Price (${plan?.currency || 'INR'}) — blank for unset`}
          value={price}
          onChangeText={(t) => {
            setPrice(t);
            if (errors.price) setErrors((p) => ({ ...p, price: null }));
          }}
          keyboardType="decimal-pad"
          placeholder="e.g. 1"
          error={errors.price}
        />

        {planId === 'premium' ? (
          <View style={styles.durationBlock}>
            <AppTextInput
              label="Plan Duration (blank = no expiry)"
              value={durationValue}
              onChangeText={(t) => {
                setDurationValue(t);
                if (errors.durationValue) {
                  setErrors((p) => ({ ...p, durationValue: null }));
                }
              }}
              keyboardType="number-pad"
              placeholder="e.g. 1, 6, 12"
              error={errors.durationValue}
            />
            <AppText size="xs" weight="semibold" color="secondary" style={styles.chipLabel}>
              Duration Unit
            </AppText>
            <View style={styles.chipsRow}>
              {[
                { key: 'months', label: 'Months' },
                { key: 'years', label: 'Years' },
              ].map((opt) => {
                const active = durationUnit === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setDurationUnit(opt.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <AppText
                      size="xs"
                      weight="semibold"
                      color={active ? 'inverse' : 'secondary'}
                    >
                      {opt.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <AppTextInput
          label="Folder Count Limit (blank = unlimited)"
          value={folderCountLimit}
          onChangeText={(t) => {
            setFolderCountLimit(t);
            if (errors.folderCountLimit) {
              setErrors((p) => ({ ...p, folderCountLimit: null }));
            }
          }}
          keyboardType="number-pad"
          placeholder="Unlimited"
          error={errors.folderCountLimit}
        />

        <AppTextInput
          label="Files Per Folder Limit (blank = unlimited)"
          value={folderFileLimit}
          onChangeText={(t) => {
            setFolderFileLimit(t);
            if (errors.folderFileLimit) {
              setErrors((p) => ({ ...p, folderFileLimit: null }));
            }
          }}
          keyboardType="number-pad"
          placeholder="Unlimited"
          error={errors.folderFileLimit}
        />

        <AppTextInput
          label="Features (one per line)"
          value={featuresText}
          onChangeText={setFeaturesText}
          multiline
          numberOfLines={4}
          inputStyle={styles.multilineInput}
        />
      </AppCard>

      <AppCard style={styles.card} padded={false}>
        <View style={[styles.switchRow, styles.rowDivider]}>
          <AppText size="sm" weight="medium" color="primary">
            Plan Enabled
          </AppText>
          <Switch
            value={enabled}
            onValueChange={setEnabled}
            trackColor={{ false: theme.colors.border, true: theme.colors.primaryBlue }}
          />
        </View>
        <View style={[styles.switchRow, styles.rowDivider]}>
          <AppText size="sm" weight="medium" color="primary">
            Family Folders Allowed
          </AppText>
          <Switch
            value={familyFoldersAllowed}
            onValueChange={setFamilyFoldersAllowed}
            trackColor={{ false: theme.colors.border, true: theme.colors.primaryBlue }}
          />
        </View>
        <View style={[styles.switchRow, styles.rowDivider]}>
          <AppText size="sm" weight="medium" color="primary">
            WhatsApp Reminders Allowed
          </AppText>
          <Switch
            value={whatsappRemindersAllowed}
            onValueChange={setWhatsappRemindersAllowed}
            trackColor={{ false: theme.colors.border, true: theme.colors.primaryBlue }}
          />
        </View>
        <View style={styles.switchRow}>
          <AppText size="sm" weight="medium" color="primary">
            Relationship Graph Allowed
          </AppText>
          <Switch
            value={relationshipGraphAllowed}
            onValueChange={setRelationshipGraphAllowed}
            trackColor={{ false: theme.colors.border, true: theme.colors.primaryBlue }}
          />
        </View>
      </AppCard>

      <AppCard style={styles.card}>
        <AppText size="xs" weight="semibold" color="secondary" style={styles.chipLabel}>
          Allowed Channels
        </AppText>
        <View style={styles.chipsRow}>
          {ALL_CHANNELS.map((ch) => {
            const active = channelsAllowed.includes(ch.key);
            return (
              <Pressable
                key={ch.key}
                onPress={() => toggleChannel(ch.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                {active ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={14}
                    color={theme.colors.primaryBlue}
                  />
                ) : null}
                <AppText
                  size="xs"
                  weight="semibold"
                  color={active ? 'brand' : 'secondary'}
                >
                  {ch.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppText size="xs" weight="semibold" color="secondary" style={styles.chipLabel}>
          Allowed Reminder Days
        </AppText>
        <View style={[styles.chipsRow, styles.chipsRowLast]}>
          {ALL_REMINDER_DAYS.map((d) => {
            const active = reminderDaysAllowed.includes(d);
            return (
              <Pressable
                key={d}
                onPress={() => toggleDay(d)}
                style={[styles.chip, active && styles.chipActive]}
              >
                {active ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={14}
                    color={theme.colors.primaryBlue}
                  />
                ) : null}
                <AppText
                  size="xs"
                  weight="semibold"
                  color={active ? 'brand' : 'secondary'}
                >
                  {d} days
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <View style={styles.actions}>
        <SecondaryButton
          title="Cancel"
          onPress={() => navigation.goBack()}
          style={styles.halfBtn}
        />
        <PrimaryButton
          title={saving ? 'Saving...' : 'Save'}
          onPress={handleSave}
          loading={saving}
          disabled={saving}
          style={styles.halfBtn}
        />
      </View>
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
  noticeCard: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  multilineInput: {
    height: 96,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
  durationBlock: {
    marginBottom: theme.spacing.xs,
  },
  switchRow: {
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
  chipLabel: {
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  chipsRowLast: {
    marginBottom: 0,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  halfBtn: {
    flex: 1,
  },
});

