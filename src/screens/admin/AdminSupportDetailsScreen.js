import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  PrimaryButton,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { updateAdminSupport } from '../../services/adminService';
import { theme } from '../../theme';

const STATUS_OPTIONS = [
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
];

export default function AdminSupportDetailsScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const [ticket, setTicket] = useState(route.params.ticket);
  const [selectedStatus, setSelectedStatus] = useState(ticket.status);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const hasChanges =
    selectedStatus !== ticket.status || note.trim().length > 0;

  const handleSave = () => {
    if (!token || saving || !hasChanges) return;

    Alert.alert(
      'Update Support Request',
      `Save changes to "${ticket.subject}" (Status: ${
        STATUS_OPTIONS.find((s) => s.key === selectedStatus)?.label || selectedStatus
      })?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: async () => {
            setSaving(true);
            try {
              const updated = await updateAdminSupport(token, ticket.id, {
                status: selectedStatus,
                note: note.trim() || undefined,
              });
              if (updated) {
                setTicket(updated);
                setSelectedStatus(updated.status);
              }
              setNote('');
              Alert.alert('Updated', 'Support request updated successfully.');
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Update Failed',
                err?.message || 'Could not update support request.'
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
          Support Request
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppText size="md" weight="bold" color="navy" style={styles.subject}>
          {ticket.subject}
        </AppText>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            From
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {ticket.name}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Email
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {ticket.email}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Status
          </AppText>
          <AppText size="sm" weight="semibold" color="brand">
            {ticket.statusLabel}
          </AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">
            Submitted
          </AppText>
          <AppText size="sm" weight="medium" color="primary">
            {ticket.createdAt || '—'}
          </AppText>
        </View>
        {ticket.updatedAt ? (
          <View style={styles.infoRow}>
            <AppText size="sm" color="secondary">
              Updated
            </AppText>
            <AppText size="sm" weight="medium" color="primary">
              {ticket.updatedAt}
            </AppText>
          </View>
        ) : null}
      </AppCard>

      <AppCard style={styles.card}>
        <AppText size="sm" weight="bold" color="navy" style={styles.sectionTitle}>
          Message
        </AppText>
        <AppText size="sm" color="primary" style={styles.messageText}>
          {ticket.message}
        </AppText>
      </AppCard>

      {ticket.internalNotes?.length > 0 ? (
        <AppCard style={styles.card}>
          <AppText size="sm" weight="bold" color="navy" style={styles.sectionTitle}>
            Internal Notes ({ticket.internalNotes.length})
          </AppText>
          {ticket.internalNotes.map((n) => (
            <View key={n.id} style={styles.noteItem}>
              <AppText size="xs" weight="semibold" color="secondary">
                {n.adminName}
                {n.createdAt ? ` · ${n.createdAt}` : ''}
              </AppText>
              <AppText size="sm" color="primary">
                {n.body}
              </AppText>
            </View>
          ))}
        </AppCard>
      ) : null}

      <AppCard style={styles.card}>
        <AppText size="sm" weight="bold" color="navy" style={styles.sectionTitle}>
          Update Status & Internal Note
        </AppText>
        <View style={styles.chipsRow}>
          {STATUS_OPTIONS.map((opt) => {
            const active = selectedStatus === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setSelectedStatus(opt.key)}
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

        <AppTextInput
          label="Add Internal Note (Optional)"
          value={note}
          maxLength={4000}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          inputStyle={styles.multilineInput}
          placeholder="Internal admin note (not emailed to user)"
        />

        <PrimaryButton
          title={saving ? 'Saving...' : 'Save Update'}
          onPress={handleSave}
          disabled={!hasChanges || saving}
        />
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
  subject: {
    marginBottom: theme.spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  messageText: {
    lineHeight: 20,
  },
  noteItem: {
    paddingVertical: theme.spacing.xs,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
    gap: 2,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  chip: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  multilineInput: {
    height: 80,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
});

