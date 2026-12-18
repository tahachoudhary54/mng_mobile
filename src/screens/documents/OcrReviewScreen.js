import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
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
import ExtractedFieldInput from '../../components/documents/ExtractedFieldInput';
import IdentityPersonPicker from '../../components/documents/IdentityPersonPicker';
import { useAuth } from '../../context/AuthContext';
import { createFolder, fetchFoldersList, notifyDocumentsChanged } from '../../services/documentsService';
import { fetchNotifications, fetchReminders, updateDocumentReminders } from '../../services/notificationService';
import { REMINDER_DAY_OPTIONS } from '../../constants/notificationsConfig';
import { uploadAndSaveDocument } from '../../services/uploadService';
import { theme } from '../../theme';

const STANDARD_OPTIONAL_FIELDS = [
  { key: 'expiryDate', label: 'Expiry Date (YYYY-MM-DD)' },
  { key: 'fullName', label: 'Full Name' },
  { key: 'fatherName', label: "Father's Name" },
  { key: 'motherName', label: "Mother's Name" },
  { key: 'mobileNumber', label: 'Mobile Number' },
  { key: 'email', label: 'Email' },
  { key: 'gender', label: 'Gender' },
  { key: 'documentNumber', label: 'Document Number' },
  { key: 'vehicleNumber', label: 'Vehicle Number' },
  { key: 'dateOfBirth', label: 'Date of Birth (YYYY-MM-DD)' },
  { key: 'careOf', label: 'Care Of' },
  { key: 'age', label: 'Age' },
  { key: 'address', label: 'Address' },
];
const IDENTITY_RELATIONS = [
  ['unknown', 'Ask later'], ['self', 'Self'], ['father', 'Father'], ['mother', 'Mother'],
  ['brother', 'Brother'], ['sister', 'Sister'], ['other', 'Other'],
];

export default function OcrReviewScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const {
    file,
    folders: initialFolders = [],
    documentInfo,
    extractedFields = [],
    extractedCount = 0,
    expiryCalculation = null,
    ocrFailed = false,
  } = route.params || {};

  const [fields, setFields] = useState(extractedFields);
  const [folders, setFolders] = useState(initialFolders);
  const [planId, setPlanId] = useState('free');
  const [selectedFolderId, setSelectedFolderId] = useState(
    documentInfo?.folderId || folders[0]?.id || ''
  );
  const [identityRelation, setIdentityRelation] = useState('unknown');
  const [identityPersonId, setIdentityPersonId] = useState('new');
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [savedDoc, setSavedDoc] = useState(null);
  const [foldersLoading, setFoldersLoading] = useState(true);
  const [folderError, setFolderError] = useState('');
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const creatingFolderRef = useRef(false);
  const [reminderStep, setReminderStep] = useState(false);
  const [reminderDays, setReminderDays] = useState([30, 7, 2]);
  const [reminderChannels, setReminderChannels] = useState({ email: true, inApp: true, whatsapp: false });
  const [reminderSaving, setReminderSaving] = useState(false);
  const reminderSavingRef = useRef(false);
  const [reminderSaved, setReminderSaved] = useState(false);
  const [reminderError, setReminderError] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customValue, setCustomValue] = useState('');
  const [customError, setCustomError] = useState('');

  const loadFolders = useCallback(async () => {
    if (!token) return;
    setFoldersLoading(true);
    setFolderError('');
    try {
      const result = await fetchFoldersList(token);
      setFolders(result.folders);
      setPlanId(result.planId || 'free');
      setSelectedFolderId((current) =>
        result.folders.some((folder) => folder.id === current)
          ? current
          : result.folders[0]?.id || ''
      );
    } catch (err) {
      if (err?.status === 401) await logout();
      else setFolderError(err?.message || 'Could not load folders. Try again.');
    } finally {
      setFoldersLoading(false);
    }
  }, [token, logout]);

  useEffect(() => { loadFolders(); }, [loadFolders]);

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name || creatingFolderRef.current) return;
    creatingFolderRef.current = true;
    setCreatingFolder(true);
    setFolderError('');
    try {
      const folder = await createFolder(token, { name });
      const result = await fetchFoldersList(token);
      setFolders(result.folders);
      setSelectedFolderId(folder.id);
      setNewFolderName('');
      setFolderModalOpen(false);
    } catch (err) {
      if (err?.status === 401) await logout();
      else setFolderError(err?.message || 'Could not create folder. Try again.');
    } finally {
      creatingFolderRef.current = false;
      setCreatingFolder(false);
    }
  };

  const availableStandardFields = useMemo(() => {
    const existingKeys = new Set(fields.map((f) => f.key));
    const existingLabels = new Set(fields.map((f) => String(f.label || '').trim().toLowerCase()));
    return STANDARD_OPTIONAL_FIELDS.filter(
      (s) => !existingKeys.has(s.key) && !existingLabels.has(s.label.toLowerCase())
    );
  }, [fields]);

  const handleFieldChange = (key, value) => {
    setFields((prev) =>
      prev.map((f) => (f.key === key ? { ...f, value } : f))
    );
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
    if (saveError) setSaveError('');
  };

  const handleRemoveField = (key) => {
    setFields((prev) => prev.filter((f) => f.key !== key));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  };

  const handleAddStandardField = (spec) => {
    setFields((prev) => [
      ...prev,
      { key: spec.key, label: spec.label, value: '', required: false },
    ]);
    setAddModalOpen(false);
  };

  const handleAddCustomField = () => {
    const trimmedName = customName.trim();
    if (!trimmedName) {
      setCustomError('Enter a field name.');
      return;
    }
    setFields((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        label: trimmedName,
        value: customValue.trim(),
        required: false,
        isCustom: true,
      },
    ]);
    setCustomName('');
    setCustomValue('');
    setCustomError('');
    setAddModalOpen(false);
  };

  const getFieldValue = (key) =>
    String(fields.find((f) => f.key === key)?.value || '').trim();

  const handleConfirm = async () => {
    if (savingRef.current) return;
    setSaveError('');

    const nextErrors = {};
    fields.forEach((field) => {
      if (field.required && !String(field.value || '').trim()) {
        nextErrors[field.key] = `${field.label} is required.`;
      }
    });

    const expiryValue = getFieldValue('expiryDate');
    if (expiryValue && !/^\d{4}-\d{2}-\d{2}$/.test(expiryValue)) {
      nextErrors.expiryDate = 'Use YYYY-MM-DD format (or leave blank).';
    }

    const dobValue = getFieldValue('dateOfBirth');
    if (dobValue && !/^\d{4}-\d{2}-\d{2}$/.test(dobValue)) {
      nextErrors.dateOfBirth = 'Use YYYY-MM-DD format (or leave blank).';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (foldersLoading) return;
    if (!selectedFolderId) {
      setFolderError('Create a folder before saving this document.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const folderMap = new Map(folders.map((f) => [f.id, f.name]));
      const customFields = fields
        .filter((f) => (f.isCustom || f.key === 'careOf') && String(f.value || '').trim())
        .map((f) => ({ name: f.key === 'careOf' ? 'Care Of' : f.label, value: String(f.value).trim() }));

      const created = await uploadAndSaveDocument(token, {
        file,
        folderId: selectedFolderId,
        title: getFieldValue('title') || documentInfo?.name || 'Document',
        docType: getFieldValue('docType') || documentInfo?.category || 'Other',
        expiryDate: expiryValue,
        fieldValues: {
          fullName: getFieldValue('fullName'),
          fatherName: getFieldValue('fatherName'),
          motherName: getFieldValue('motherName'),
          mobileNumber: getFieldValue('mobileNumber'),
          email: getFieldValue('email'),
          gender: getFieldValue('gender'),
          documentNumber: getFieldValue('documentNumber'),
          vehicleNumber: getFieldValue('vehicleNumber'),
          dateOfBirth: dobValue,
          age: getFieldValue('age'),
          address: getFieldValue('address'),
        },
        customFields,
        folderMap,
        identityGroup: {
          relation: identityRelation,
          ...(['brother', 'sister', 'other'].includes(identityRelation)
            ? identityPersonId === 'new' ? { createPerson: true } : { personId: identityPersonId }
            : {}),
        },
      });
      setSavedDoc(created);
      setReminderDays(created.reminders?.days || [30, 7, 2]);
      setReminderChannels({
        email: created.reminders?.email ?? true,
        inApp: false,
        whatsapp: created.reminders?.whatsapp ?? false,
      });
      notifyDocumentsChanged({ type: 'created', id: created.id });
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        if (err?.status === 401) {
          await logout();
          return;
        }
      }
      setSaveError(err?.message || 'Could not save document. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleSaveReminder = async () => {
    if (!savedDoc || reminderSavingRef.current) return;
    reminderSavingRef.current = true;
    setReminderSaving(true);
    setReminderError('');
    try {
      const updated = await updateDocumentReminders(token, savedDoc.id, {
        days: reminderDays,
        email: reminderChannels.email,
        inApp: reminderChannels.inApp,
        whatsapp: planId === 'premium' ? Boolean(reminderChannels.whatsapp) : undefined,
      });
      if (!updated) throw new Error('Reminder settings were not returned. Please try again.');
      setSavedDoc((current) => ({ ...current, reminders: updated.reminders }));
      await Promise.all([
        fetchReminders(token).catch(() => null),
        fetchNotifications(token).catch(() => null),
      ]);
      setReminderSaved(true);
      notifyDocumentsChanged({ type: 'reminders-updated', id: savedDoc.id });
    } catch (err) {
      if (err?.status === 401) await logout();
      else setReminderError(err?.message || 'Could not save reminder settings. Please try again.');
    } finally {
      reminderSavingRef.current = false;
      setReminderSaving(false);
    }
  };

  const toggleReminderDay = (day) => setReminderDays((current) =>
    current.includes(day) ? current.filter((value) => value !== day) : [...current, day].sort((a, b) => b - a)
  );

  const finish = () => navigation.replace('DocumentDetails', { document: savedDoc });

  if (savedDoc) {
    if (reminderStep && !reminderSaved) {
      return (
        <ScreenContainer scrollable edges={['top']}>
          <View style={styles.header}>
            <Pressable onPress={() => setReminderStep(false)} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Back to saved document">
              <Ionicons name="arrow-back" size={20} color={theme.colors.deepNavy} />
            </Pressable>
            <View style={styles.headerText}>
              <AppText size="lg" weight="bold" color="navy">Set a Reminder</AppText>
              <AppText size="xs" color="secondary">{savedDoc.name}</AppText>
            </View>
          </View>
          <AppCard style={styles.card}>
            <AppText size="sm" weight="semibold" color="navy">Expiry date</AppText>
            <AppText size="sm" color="secondary" style={styles.expiryText}>{savedDoc.expiryDate || 'Not set'}</AppText>
            <AppText size="xs" color="secondary" style={styles.reminderHint}>Choose when MngWell should remind you before expiry.</AppText>
            {REMINDER_DAY_OPTIONS.map((option) => {
              const active = reminderDays.includes(option.days);
              return <Pressable key={option.days} onPress={() => toggleReminderDay(option.days)} style={[styles.reminderOption, active && styles.reminderOptionActive]}>
                <Ionicons name={active ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={active ? theme.colors.primaryBlue : theme.colors.mutedText} />
                <AppText size="sm" weight={active ? 'semibold' : 'medium'} color={active ? 'brand' : 'primary'}>{option.label}</AppText>
              </Pressable>;
            })}
            <Pressable onPress={() => setReminderChannels((current) => ({ ...current, email: !current.email }))} style={styles.reminderOption}>
              <Ionicons name={reminderChannels.email ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={reminderChannels.email ? theme.colors.primaryBlue : theme.colors.mutedText} />
              <AppText size="sm" color="primary">Email reminders</AppText>
            </Pressable>
            {planId === 'premium' ? (
              <Pressable onPress={() => setReminderChannels((current) => ({ ...current, inApp: !current.inApp }))} style={styles.reminderOption}>
                <Ionicons name={reminderChannels.inApp ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={reminderChannels.inApp ? theme.colors.primaryBlue : theme.colors.mutedText} />
                <AppText size="sm" color="primary">Website notifications</AppText>
              </Pressable>
            ) : (
              <View style={[styles.reminderOption, styles.reminderOptionUnavailable]} accessibilityState={{ disabled: true }}>
                <Ionicons name="lock-closed-outline" size={18} color={theme.colors.mutedText} />
                <AppText size="sm" color="muted" style={styles.unavailableLabel}>Website notifications · Premium</AppText>
              </View>
            )}
            {planId === 'premium' ? <Pressable onPress={() => setReminderChannels((current) => ({ ...current, whatsapp: !current.whatsapp }))} style={styles.reminderOption}>
              <Ionicons name={reminderChannels.whatsapp ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={reminderChannels.whatsapp ? theme.colors.primaryBlue : theme.colors.mutedText} />
              <AppText size="sm" color="primary">WhatsApp reminders · Premium</AppText>
            </Pressable> : null}
            {reminderError ? <View style={styles.errorBanner}><AppText size="xs" color="error">{reminderError}</AppText></View> : null}
            <PrimaryButton title="Save Reminder" onPress={handleSaveReminder} loading={reminderSaving} disabled={reminderSaving} style={styles.confirmBtn} />
            <SecondaryButton title="Skip for now" onPress={finish} disabled={reminderSaving} />
          </AppCard>
        </ScreenContainer>
      );
    }
    return (
      <ScreenContainer edges={['top']}>
        <View style={styles.successContainer}>
          <View style={styles.successIcon}>
            <Ionicons
              name="checkmark-circle"
              size={52}
              color={theme.colors.primaryBlue}
            />
          </View>
          <AppText size="xl" weight="bold" color="navy" align="center">
            {reminderSaved ? 'Reminder Saved' : 'Document Saved'}
          </AppText>
          <AppText
            size="sm"
            color="secondary"
            align="center"
            style={styles.successDesc}
          >
            {reminderSaved
              ? `Reminder settings for ${savedDoc.name} are saved.`
              : `${savedDoc.name} (${savedDoc.docType}) has been saved to ${savedDoc.folderName}.${savedDoc.expiryDate ? '' : ' Add an expiry date later to set a reminder.'}`}
          </AppText>
          {!reminderSaved && savedDoc.expiryDate ? <PrimaryButton title="Set Reminder" onPress={() => setReminderStep(true)} style={styles.returnBtn} /> : null}
          <PrimaryButton
            title={reminderSaved ? 'View Document Details' : savedDoc.expiryDate ? 'Done' : 'Done'}
            onPress={finish}
            style={styles.returnBtn}
          />
          <SecondaryButton
            title="Return to My Documents"
            onPress={() => navigation.navigate('DocumentsList')}
            style={styles.secondaryReturnBtn}
          />
        </View>
      </ScreenContainer>
    );
  }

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
        <View style={styles.headerText}>
          <AppText size="lg" weight="bold" color="navy">
            Review Extracted Details
          </AppText>
          <AppText size="xs" color="secondary">
            Verify or edit the information below before saving
          </AppText>
        </View>
      </View>

      <View style={styles.statusBanner}>
        <AppText size="xs" color="brand">
          {ocrFailed
            ? 'OCR could not read this file. Enter any details manually below before saving.'
            : extractedCount > 0
            ? `MngWell extracted ${extractedCount} ${
                extractedCount === 1 ? 'field' : 'fields'
              }. Review and edit before saving.`
            : 'No readable fields were detected automatically. Enter details below before saving.'}
        </AppText>
      </View>

      {saveError ? (
        <View style={styles.errorBanner}>
          <AppText size="xs" color="error">
            {saveError}
          </AppText>
        </View>
      ) : null}

      <AppCard style={styles.card}>
        <View style={styles.folderSection}>
          <AppText size="sm" weight="medium" color="primary" style={styles.folderLabel}>
            Save to Folder
          </AppText>
          {foldersLoading ? <LoadingIndicator size="small" message="Loading folders…" style={styles.folderLoading} /> : null}
          {!foldersLoading && folderError ? <AppText size="xs" color="error" style={styles.folderError}>{folderError}</AppText> : null}
          {!foldersLoading && folders.length === 0 ? <AppText size="xs" color="secondary" style={styles.folderEmpty}>No folders yet. Create one to save this document.</AppText> : null}
          {!foldersLoading && folders.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {folders.map((folder) => {
                const active = selectedFolderId === folder.id;
                return (
                  <Pressable
                    key={folder.id}
                    onPress={() => setSelectedFolderId(folder.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <AppText
                      size="xs"
                      weight="medium"
                      color={active ? 'inverse' : 'secondary'}
                    >
                      {folder.name}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <Pressable onPress={() => { setFolderError(''); setFolderModalOpen(true); }} style={styles.addFolderBtn}>
            <Ionicons name="add-circle-outline" size={18} color={theme.colors.primaryBlue} />
            <AppText size="sm" weight="semibold" color="brand">Add Folder</AppText>
          </Pressable>
        </View>

        <View style={styles.folderSection}>
          <AppText size="sm" weight="medium" color="primary" style={styles.folderLabel}>Document belongs to</AppText>
          <AppText size="xs" color="secondary">This helps compare only records for the same person. You can assign an unclear record later.</AppText>
          <View style={styles.chipsRow}>
            {IDENTITY_RELATIONS.map(([id, label]) => (
              <Pressable key={id} onPress={() => { setIdentityRelation(id); setIdentityPersonId('new'); }} style={[styles.chip, identityRelation === id && styles.chipActive]}>
                <AppText size="xs" weight="medium" color={identityRelation === id ? 'inverse' : 'secondary'}>{label}</AppText>
              </Pressable>
            ))}
          </View>
          <IdentityPersonPicker token={token} relation={identityRelation} value={identityPersonId} onChange={setIdentityPersonId} />
        </View>

        {fields.map((field) => (
          <View key={field.key} style={styles.fieldRow}>
            <View style={styles.fieldInputWrap}>
              <ExtractedFieldInput
                label={field.label}
                value={field.value}
                required={field.required}
                onChangeText={(text) => handleFieldChange(field.key, text)}
                error={errors[field.key]}
              />
              {field.key === 'expiryDate' && expiryCalculation?.isCalculated && field.value ? (
                <AppText size="xs" color="brand" style={{ marginTop: 4 }}>
                  Calculated from {expiryCalculation.baseDateType === 'startDate' ? 'Start Date' : 'Paid Date'} ({expiryCalculation.baseDate}) + {expiryCalculation.duration} — please confirm
                </AppText>
              ) : null}
            </View>
            {!field.required && field.key !== 'docType' ? (
              <Pressable
                onPress={() => handleRemoveField(field.key)}
                style={styles.removeFieldBtn}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${field.label}`}
              >
                <Ionicons
                  name="trash-outline"
                  size={18}
                  color={theme.colors.error}
                />
              </Pressable>
            ) : null}
          </View>
        ))}

        <Pressable
          onPress={() => setAddModalOpen(true)}
          style={styles.addDetailBtn}
        >
          <Ionicons name="add-circle-outline" size={18} color={theme.colors.primaryBlue} />
          <AppText size="sm" weight="semibold" color="brand">
            Add detail
          </AppText>
        </Pressable>

        <PrimaryButton
          title="Confirm & Save Document"
          onPress={handleConfirm}
          loading={saving}
          disabled={saving || foldersLoading || !selectedFolderId}
          style={styles.confirmBtn}
        />
        <SecondaryButton
          title="Back"
          onPress={() => navigation.goBack()}
          disabled={saving}
        />
      </AppCard>

      <Modal visible={folderModalOpen} transparent animationType="slide" onRequestClose={() => setFolderModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <AppCard style={styles.modalCard}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>Create Folder</AppText>
            <AppTextInput label="Folder name" value={newFolderName} onChangeText={setNewFolderName} placeholder="e.g. Insurance" autoCapitalize="words" />
            {folderError ? <AppText size="xs" color="error" style={styles.folderError}>{folderError}</AppText> : null}
            <View style={styles.modalActions}>
              <SecondaryButton title="Cancel" onPress={() => setFolderModalOpen(false)} disabled={creatingFolder} style={styles.modalBtn} />
              <PrimaryButton title="Create Folder" onPress={handleCreateFolder} loading={creatingFolder} disabled={!newFolderName.trim() || creatingFolder} style={styles.modalBtn} />
            </View>
          </AppCard>
        </View>
      </Modal>

      <Modal
        visible={addModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <AppCard style={styles.modalCard}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
              Add Detail
            </AppText>

            {availableStandardFields.length > 0 ? (
              <View style={styles.standardSection}>
                <AppText size="xs" weight="semibold" color="secondary" style={styles.modalSub}>
                  Standard Fields
                </AppText>
                <View style={styles.standardChips}>
                  {availableStandardFields.map((spec) => (
                    <Pressable
                      key={spec.key}
                      onPress={() => handleAddStandardField(spec)}
                      style={styles.standardChip}
                    >
                      <AppText size="xs" weight="medium" color="brand">
                        + {spec.label.replace(' (YYYY-MM-DD)', '')}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            <AppText size="xs" weight="semibold" color="secondary" style={styles.modalSub}>
              Or Add Custom Detail
            </AppText>
            <AppTextInput
              label="Field Name"
              value={customName}
              onChangeText={(t) => {
                setCustomName(t);
                if (customError) setCustomError('');
              }}
              placeholder="e.g. Membership Plan"
              error={customError}
            />
            <AppTextInput
              label="Value"
              value={customValue}
              onChangeText={setCustomValue}
              placeholder="e.g. Annual Gold"
            />
            <View style={styles.modalActions}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setAddModalOpen(false)}
                style={styles.modalBtn}
              />
              <PrimaryButton
                title="Add Field"
                onPress={handleAddCustomField}
                style={styles.modalBtn}
              />
            </View>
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
  statusBanner: {
    backgroundColor: theme.colors.lightBlue,
    borderWidth: 1,
    borderColor: '#C7D7FE',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm + 2,
    marginBottom: theme.spacing.md,
  },
  errorBanner: {
    backgroundColor: theme.colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm + 2,
    marginBottom: theme.spacing.md,
  },
  card: {
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  folderSection: {
    marginBottom: theme.spacing.md,
  },
  folderLoading: {
    padding: theme.spacing.sm,
  },
  folderEmpty: {
    marginBottom: theme.spacing.sm,
  },
  folderError: {
    marginBottom: theme.spacing.sm,
  },
  addFolderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
  },
  folderLabel: {
    marginBottom: theme.spacing.xs,
  },
  chipsRow: {
    gap: theme.spacing.xs,
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs + 2,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.xs,
  },
  fieldInputWrap: {
    flex: 1,
  },
  removeFieldBtn: {
    marginTop: 28,
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.errorLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addDetailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    marginBottom: theme.spacing.md,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 19, 49, 0.45)',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    padding: theme.spacing.lg,
  },
  modalTitle: {
    marginBottom: theme.spacing.sm,
  },
  standardSection: {
    marginBottom: theme.spacing.md,
  },
  modalSub: {
    marginBottom: theme.spacing.xs,
  },
  standardChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  standardChip: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
  },
  modalActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  modalBtn: {
    flex: 1,
  },
  confirmBtn: {
    marginBottom: theme.spacing.sm,
  },
  expiryText: {
    marginTop: theme.spacing.xs,
  },
  reminderHint: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  reminderOption: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.xs,
  },
  reminderOptionActive: {
    backgroundColor: theme.colors.lightBlue,
  },
  reminderOptionUnavailable: {
    backgroundColor: theme.colors.background,
  },
  unavailableLabel: {
    flex: 1,
  },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  successDesc: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xl,
  },
  returnBtn: {
    width: '100%',
    marginBottom: theme.spacing.sm,
  },
  secondaryReturnBtn: {
    width: '100%',
  },
});
