import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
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
  createAdminAnnouncement,
  fetchAdminUsers,
} from '../../services/adminService';
import { theme } from '../../theme';

const TYPES = [
  { key: 'general', label: 'General' },
  { key: 'maintenance', label: 'Maintenance' },
  { key: 'platform_update', label: 'Platform Update' },
  { key: 'subscription', label: 'Subscription' },
];

const AUDIENCES = [
  { key: 'all', label: 'All Users' },
  { key: 'free', label: 'Free Plan' },
  { key: 'premium', label: 'Premium Plan' },
  { key: 'selected', label: 'Selected Users' },
];

export default function AdminCreateAnnouncementScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('general');
  const [audience, setAudience] = useState('all');
  const [recipientIds, setRecipientIds] = useState([]);
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (audience !== 'selected' || users.length > 0 || !token) return;
    let cancelled = false;
    setLoadingUsers(true);
    fetchAdminUsers(token, { limit: 100 })
      .then((res) => {
        if (!cancelled) setUsers(res.users);
      })
      .catch((err) => {
        if (!cancelled && (err?.status === 401 || err?.status === 403)) {
          logout?.();
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingUsers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [audience, users.length, token, logout]);

  const toggleRecipient = (userId) => {
    setErrors((p) => ({ ...p, recipients: null }));
    setRecipientIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : prev.length < 500
        ? [...prev, userId]
        : prev
    );
  };

  const validate = () => {
    const next = {};
    if (!title.trim() || title.trim().length > 140) {
      next.title = 'Title is required (max 140 characters).';
    }
    if (!message.trim() || message.trim().length > 4000) {
      next.message = 'Message is required (max 4000 characters).';
    }
    if (audience === 'selected' && recipientIds.length === 0) {
      next.recipients = 'Select at least 1 user.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePublish = () => {
    if (!token || submitting || !validate()) return;

    Alert.alert(
      'Publish In-App Announcement',
      `Publish "${title.trim()}" immediately to ${
        audience === 'selected'
          ? `${recipientIds.length} selected user(s)`
          : audience === 'all'
          ? 'all users'
          : `${audience} plan users`
      }?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Publish',
          onPress: async () => {
            setSubmitting(true);
            try {
              const res = await createAdminAnnouncement(token, {
                title: title.trim(),
                message: message.trim(),
                type,
                audience,
                recipientIds: audience === 'selected' ? recipientIds : [],
              });
              Alert.alert(
                'Announcement Published',
                `Published in-app to ${res.recipientCount} recipient(s).`,
                [{ text: 'OK', onPress: () => navigation.goBack() }]
              );
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Publish Failed',
                err?.message || 'Could not publish announcement.'
              );
            } finally {
              setSubmitting(false);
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
        <AppText size="lg" weight="bold" color="navy">
          Create Announcement
        </AppText>
      </View>

      <AppCard style={styles.noteCard}>
        <AppText size="xs" color="navy">
          Announcements are published immediately to users&apos; in-app Notifications tab. Email, push notifications, and WhatsApp are not sent from this screen.
        </AppText>
      </AppCard>

      <AppCard style={styles.card}>
        <AppTextInput
          label="Title (max 140 chars)"
          value={title}
          maxLength={140}
          onChangeText={(t) => {
            setTitle(t);
            if (errors.title) setErrors((p) => ({ ...p, title: null }));
          }}
          placeholder="e.g. Scheduled Maintenance Notice"
          error={errors.title}
        />

        <AppTextInput
          label="Message (max 4000 chars)"
          value={message}
          maxLength={4000}
          onChangeText={(t) => {
            setMessage(t);
            if (errors.message) setErrors((p) => ({ ...p, message: null }));
          }}
          multiline
          numberOfLines={5}
          inputStyle={styles.multilineInput}
          placeholder="Write the announcement details..."
          error={errors.message}
        />

        <AppText size="xs" weight="semibold" color="secondary" style={styles.label}>
          Type
        </AppText>
        <View style={styles.chipsRow}>
          {TYPES.map((t) => {
            const active = type === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setType(t.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <AppText
                  size="xs"
                  weight="medium"
                  color={active ? 'inverse' : 'secondary'}
                >
                  {t.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppText size="xs" weight="semibold" color="secondary" style={styles.label}>
          Audience
        </AppText>
        <View style={styles.chipsRow}>
          {AUDIENCES.map((a) => {
            const active = audience === a.key;
            return (
              <Pressable
                key={a.key}
                onPress={() => {
                  setAudience(a.key);
                  setErrors((p) => ({ ...p, recipients: null }));
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <AppText
                  size="xs"
                  weight="medium"
                  color={active ? 'inverse' : 'secondary'}
                >
                  {a.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {audience === 'selected' ? (
          <View>
            <SecondaryButton
              title={
                recipientIds.length > 0
                  ? `${recipientIds.length} User(s) Selected · Edit`
                  : 'Select Target Users'
              }
              onPress={() => setPickerOpen(true)}
            />
            {errors.recipients ? (
              <AppText size="xs" color="error" style={styles.errText}>
                {errors.recipients}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </AppCard>

      <View style={styles.actions}>
        <SecondaryButton
          title="Cancel"
          onPress={() => navigation.goBack()}
          style={styles.halfBtn}
        />
        <PrimaryButton
          title={submitting ? 'Publishing...' : 'Publish'}
          onPress={handlePublish}
          disabled={submitting}
          style={styles.halfBtn}
        />
      </View>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <AppCard style={styles.modalCard}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
              Select Users ({recipientIds.length} selected)
            </AppText>
            {loadingUsers ? (
              <LoadingIndicator message="Loading users..." />
            ) : (
              <ScrollView style={styles.modalList}>
                {users.map((u) => {
                  const selected = recipientIds.includes(u.id);
                  return (
                    <Pressable
                      key={u.id}
                      onPress={() => toggleRecipient(u.id)}
                      style={[styles.userRow, selected && styles.userSelected]}
                    >
                      <View style={styles.userInfo}>
                        <AppText size="sm" weight="medium" color="primary">
                          {u.name}
                        </AppText>
                        <AppText size="xs" color="secondary">
                          {u.email}
                        </AppText>
                      </View>
                      {selected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color={theme.colors.primaryBlue}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            <PrimaryButton title="Done" onPress={() => setPickerOpen(false)} />
          </AppCard>
        </View>
      </Modal>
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
  noteCard: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  multilineInput: {
    height: 112,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
  label: {
    marginBottom: 6,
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
  errText: {
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  halfBtn: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 19, 49, 0.45)',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    maxHeight: '75%',
  },
  modalTitle: {
    marginBottom: theme.spacing.sm,
  },
  modalList: {
    maxHeight: 280,
    marginBottom: theme.spacing.md,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.xs,
  },
  userSelected: {
    borderColor: theme.colors.primaryBlue,
    backgroundColor: theme.colors.lightBlue,
  },
  userInfo: {
    flex: 1,
  },
});

