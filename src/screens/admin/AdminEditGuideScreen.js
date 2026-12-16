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
import { updateAdminGuide } from '../../services/adminService';
import { theme } from '../../theme';

function isValidHttpsUrl(value) {
  try {
    return new URL(String(value).trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AdminEditGuideScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const { guide, onUpdated } = route.params;

  const primaryLink = guide?.officialLinks?.[0] || {
    label: 'Official portal',
    url: '',
  };
  const extraLinks = Array.isArray(guide?.officialLinks)
    ? guide.officialLinks.slice(1)
    : [];

  const [title, setTitle] = useState(guide?.title || '');
  const [category, setCategory] = useState(guide?.category || '');
  const [authority, setAuthority] = useState(guide?.authority || '');
  const [stepsText, setStepsText] = useState(
    Array.isArray(guide?.steps) ? guide.steps.join('\n') : ''
  );
  const [requiredDocsText, setRequiredDocsText] = useState(
    Array.isArray(guide?.requiredDocuments)
      ? guide.requiredDocuments.join('\n')
      : ''
  );
  const [officialLabel, setOfficialLabel] = useState(
    primaryLink.label || 'Official portal'
  );
  const [officialUrl, setOfficialUrl] = useState(primaryLink.url || '');
  const [fees, setFees] = useState(guide?.fees || '');
  const [processing, setProcessing] = useState(guide?.processing || '');
  const [notes, setNotes] = useState(guide?.notes || '');
  const [lastVerifiedAt, setLastVerifiedAt] = useState(
    guide?.lastVerifiedAt || ''
  );
  const [published, setPublished] = useState(Boolean(guide?.published));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const next = {};
    if (!title.trim()) next.title = 'Guide title is required.';
    if (!category.trim()) next.category = 'Category is required.';

    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (officialUrl.trim() && !isValidHttpsUrl(officialUrl)) {
      next.officialUrl = 'Official source URL must start with https://.';
    }

    if (published) {
      if (steps.length === 0) {
        next.steps = 'Add at least one step before publishing.';
      }
      if (!officialLabel.trim() || !isValidHttpsUrl(officialUrl)) {
        next.officialUrl = 'Add a valid HTTPS official source URL and label before publishing.';
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(lastVerifiedAt.trim())) {
        next.lastVerifiedAt = 'Enter last-verified date (YYYY-MM-DD) before publishing.';
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = () => {
    if (!token || saving || !validate()) return;

    Alert.alert('Save Guide Changes', `Save updates to "${title.trim()}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Save',
        onPress: async () => {
          setSaving(true);
          try {
            const steps = stepsText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
            const requiredDocuments = requiredDocsText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
            const primary = officialUrl.trim()
              ? [
                  {
                    label: officialLabel.trim() || 'Official portal',
                    url: officialUrl.trim(),
                  },
                ]
              : [];

            const updated = await updateAdminGuide(token, guide.id, {
              title: title.trim(),
              category: category.trim(),
              authority: authority.trim(),
              steps,
              requiredDocuments,
              officialLinks: [...primary, ...extraLinks],
              fees: fees.trim(),
              processing: processing.trim(),
              notes: notes.trim(),
              lastVerifiedAt: lastVerifiedAt.trim() || null,
              published,
            });

            if (updated) {
              onUpdated?.(updated);
            }
            Alert.alert('Guide Updated', 'Renewal guide changes saved.', [
              { text: 'OK', onPress: () => navigation.goBack() },
            ]);
          } catch (err) {
            if (err?.status === 401 || err?.status === 403) {
              logout?.();
              return;
            }
            Alert.alert(
              'Save Failed',
              err?.message || 'Could not update guide right now.'
            );
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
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
          Edit {guide?.title}
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppTextInput
          label="Title"
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            if (errors.title) setErrors((p) => ({ ...p, title: null }));
          }}
          error={errors.title}
        />

        <AppTextInput
          label="Category"
          value={category}
          onChangeText={(t) => {
            setCategory(t);
            if (errors.category) setErrors((p) => ({ ...p, category: null }));
          }}
          error={errors.category}
        />

        <AppTextInput
          label="Issuing Authority"
          value={authority}
          onChangeText={setAuthority}
        />

        <AppTextInput
          label="Steps (one step per line)"
          value={stepsText}
          onChangeText={(t) => {
            setStepsText(t);
            if (errors.steps) setErrors((p) => ({ ...p, steps: null }));
          }}
          multiline
          numberOfLines={4}
          inputStyle={styles.multilineInput}
          error={errors.steps}
        />

        <AppTextInput
          label="Required Documents (one per line)"
          value={requiredDocsText}
          onChangeText={setRequiredDocsText}
          multiline
          numberOfLines={3}
          inputStyle={styles.multilineInput}
        />

        <AppTextInput
          label="Official Source Label"
          value={officialLabel}
          onChangeText={setOfficialLabel}
        />

        <AppTextInput
          label="Official Source URL (HTTPS)"
          value={officialUrl}
          onChangeText={(t) => {
            setOfficialUrl(t);
            if (errors.officialUrl) setErrors((p) => ({ ...p, officialUrl: null }));
          }}
          autoCapitalize="none"
          keyboardType="url"
          error={errors.officialUrl}
        />

        <AppTextInput
          label="Last Verified Date (YYYY-MM-DD)"
          value={lastVerifiedAt}
          onChangeText={(t) => {
            setLastVerifiedAt(t);
            if (errors.lastVerifiedAt) setErrors((p) => ({ ...p, lastVerifiedAt: null }));
          }}
          placeholder="YYYY-MM-DD"
          error={errors.lastVerifiedAt}
        />

        <AppTextInput label="Fees" value={fees} onChangeText={setFees} />
        <AppTextInput
          label="Processing Time"
          value={processing}
          onChangeText={setProcessing}
        />
        <AppTextInput
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={2}
          inputStyle={styles.smallMultiline}
        />

        <View style={styles.switchRow}>
          <View style={styles.switchLabelWrap}>
            <AppText size="sm" weight="medium" color="primary">
              Published
            </AppText>
            <AppText size="xs" color="secondary">
              Requires steps, HTTPS link, and verified date
            </AppText>
          </View>
          <Switch
            value={published}
            onValueChange={setPublished}
            trackColor={{ false: theme.colors.border, true: theme.colors.primaryBlue }}
          />
        </View>
      </AppCard>

      <View style={styles.actions}>
        <SecondaryButton
          title="Cancel"
          onPress={() => navigation.goBack()}
          style={styles.halfBtn}
        />
        <PrimaryButton
          title={saving ? 'Saving...' : 'Save Changes'}
          onPress={handleSave}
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
  multilineInput: {
    height: 96,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
  smallMultiline: {
    height: 68,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  switchLabelWrap: {
    flex: 1,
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

