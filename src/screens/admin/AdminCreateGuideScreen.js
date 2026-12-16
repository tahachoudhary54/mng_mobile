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
import { createAdminGuide } from '../../services/adminService';
import { theme } from '../../theme';

function isValidHttpsUrl(value) {
  try {
    return new URL(String(value).trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AdminCreateGuideScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [authority, setAuthority] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [requiredDocsText, setRequiredDocsText] = useState('');
  const [officialLabel, setOfficialLabel] = useState('Official portal');
  const [officialUrl, setOfficialUrl] = useState('');
  const [fees, setFees] = useState('');
  const [processing, setProcessing] = useState('');
  const [notes, setNotes] = useState('');
  const [lastVerifiedAt, setLastVerifiedAt] = useState('');
  const [published, setPublished] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const next = {};
    const cleanSlug = slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-');

    if (!cleanSlug) next.slug = 'Guide slug is required (e.g. passport).';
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
    if (!token || submitting || !validate()) return;

    Alert.alert(
      'Create Renewal Guide',
      `Create "${title.trim()}"${published ? ' and publish to users' : ' as a draft'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create',
          onPress: async () => {
            setSubmitting(true);
            try {
              const steps = stepsText
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
              const requiredDocuments = requiredDocsText
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
              const officialLinks = officialUrl.trim()
                ? [{ label: officialLabel.trim() || 'Official portal', url: officialUrl.trim() }]
                : [];

              const created = await createAdminGuide(token, {
                slug: slug.trim(),
                title: title.trim(),
                category: category.trim(),
                authority: authority.trim(),
                steps,
                requiredDocuments,
                officialLinks,
                fees: fees.trim(),
                processing: processing.trim(),
                notes: notes.trim(),
                lastVerifiedAt: lastVerifiedAt.trim() || null,
                published,
              });

              if (created) {
                navigation.replace('AdminGuideDetails', { guide: created });
              } else {
                navigation.goBack();
              }
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Could Not Create Guide',
                err?.message || 'Unable to create guide right now.'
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
          Create Renewal Guide
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppTextInput
          label="Title"
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            if (!slug.trim()) {
              setSlug(t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
            }
            if (errors.title) setErrors((p) => ({ ...p, title: null }));
          }}
          placeholder="e.g. Indian Passport Renewal"
          error={errors.title}
        />

        <AppTextInput
          label="Slug (unique ID)"
          value={slug}
          onChangeText={(t) => {
            setSlug(t);
            if (errors.slug) setErrors((p) => ({ ...p, slug: null }));
          }}
          autoCapitalize="none"
          placeholder="e.g. passport"
          error={errors.slug}
        />

        <AppTextInput
          label="Category"
          value={category}
          onChangeText={(t) => {
            setCategory(t);
            if (errors.category) setErrors((p) => ({ ...p, category: null }));
          }}
          placeholder="e.g. passport, driving-licence, puc"
          error={errors.category}
        />

        <AppTextInput
          label="Issuing Authority (Optional)"
          value={authority}
          onChangeText={setAuthority}
          placeholder="e.g. Passport Seva, MEA"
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
          label="Required Documents (one per line, optional)"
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
          placeholder="Official portal"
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
          placeholder="https://..."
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

        <AppTextInput
          label="Fees (Optional)"
          value={fees}
          onChangeText={setFees}
        />

        <AppTextInput
          label="Processing Time (Optional)"
          value={processing}
          onChangeText={setProcessing}
        />

        <AppTextInput
          label="Notes (Optional)"
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={2}
          inputStyle={styles.smallMultiline}
        />

        <View style={styles.switchRow}>
          <View style={styles.switchLabelWrap}>
            <AppText size="sm" weight="medium" color="primary">
              Publish Immediately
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
          title={submitting ? 'Saving...' : 'Create Guide'}
          onPress={handleSave}
          disabled={submitting}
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

