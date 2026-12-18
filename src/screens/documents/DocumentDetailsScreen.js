import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import IdentityPersonPicker from '../../components/documents/IdentityPersonPicker';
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
  deleteDocument,
  renewDocument,
  updateDocumentDetails,
} from '../../services/documentsService';
import { isWarrantyEligibleDocument } from '../../services/warrantyClaimService';
import { theme } from '../../theme';

const EDITABLE_STANDARD_FIELDS = [
  { key: 'fullName', label: 'Full Name', placeholder: 'Holder name' },
  { key: 'fatherName', label: "Father's Name", placeholder: "Father's name" },
  { key: 'motherName', label: "Mother's Name", placeholder: "Mother's name" },
  { key: 'mobileNumber', label: 'Mobile Number', placeholder: 'Mobile number' },
  { key: 'email', label: 'Email', placeholder: 'Email address' },
  { key: 'gender', label: 'Gender', placeholder: 'Gender' },
  { key: 'documentNumber', label: 'Document Number', placeholder: 'ID or policy number' },
  { key: 'vehicleNumber', label: 'Vehicle Number', placeholder: 'Registration number' },
  { key: 'dateOfBirth', label: 'Date of Birth (YYYY-MM-DD)', placeholder: 'YYYY-MM-DD' },
  { key: 'age', label: 'Age', placeholder: 'Age' },
  { key: 'address', label: 'Address', placeholder: 'Printed address' },
  { key: 'careOf', label: 'Care Of', placeholder: 'Care Of name' },
];

export default function DocumentDetailsScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const { document: initialDoc, onUpdate, onDelete } = route.params;
  const [doc, setDoc] = useState(initialDoc);

  useEffect(() => {
    if (route?.params?.document) {
      setDoc(route.params.document);
    }
  }, [route?.params?.document]);
  const [deleting, setDeleting] = useState(false);

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editTitle, setEditTitle] = useState(initialDoc.name || '');

  const [renewModalVisible, setRenewModalVisible] = useState(false);
  const [renewTitle, setRenewTitle] = useState('');
  const [renewExpiryDate, setRenewExpiryDate] = useState('');
  const [renewError, setRenewError] = useState('');
  const [renewing, setRenewing] = useState(false);
  const [editExpiryDate, setEditExpiryDate] = useState(initialDoc.expiryDate || '');
  const [showExpiryInput, setShowExpiryInput] = useState(Boolean(initialDoc.expiryDate));
  const [editFields, setEditFields] = useState([]);
  const [identityRelation, setIdentityRelation] = useState('unknown');
  const [identityPersonId, setIdentityPersonId] = useState('new');
  const [addingCustom, setAddingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customValue, setCustomValue] = useState('');

  const openEditModal = () => {
    const raw = doc.rawExtractedFields || {};
    const initialFields = [];

    for (const spec of EDITABLE_STANDARD_FIELDS) {
      if (spec.key === 'careOf') {
        const careOfField = raw.careOf
          ? { value: raw.careOf }
          : (raw.customFields || []).find((field) =>
              ['care of', 'careof', 'c/o'].includes(String(field?.name || '').trim().toLowerCase())
            );
        if (careOfField) {
          initialFields.push({
            key: 'careOf',
            label: 'Care Of',
            placeholder: spec.placeholder,
            value: String(careOfField.value || ''),
            isCustom: true,
          });
        }
        continue;
      }
      const val = raw[spec.key];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        initialFields.push({
          key: spec.key,
          label: spec.label,
          placeholder: spec.placeholder,
          value: String(val),
          isCustom: false,
        });
      }
    }

    if (Array.isArray(raw.customFields)) {
      raw.customFields.forEach((cf, idx) => {
        if (cf?.name && !['care of', 'careof', 'c/o'].includes(String(cf.name).trim().toLowerCase())) {
          initialFields.push({
            key: `custom-${idx}-${cf.name}`,
            label: String(cf.name),
            placeholder: 'Enter value',
            value: String(cf.value || ''),
            isCustom: true,
          });
        }
      });
    }

    setEditTitle(doc.name || '');
    setIdentityRelation(doc.identityGroup?.relation || 'unknown');
    setIdentityPersonId(doc.identityGroup?.personId ? String(doc.identityGroup.personId) : 'new');
    setEditExpiryDate(doc.expiryDate || '');
    setShowExpiryInput(Boolean(doc.expiryDate));
    setEditFields(initialFields);
    setAddingCustom(false);
    setCustomName('');
    setCustomValue('');
    setEditModalVisible(true);
  };

  const handleEditFieldChange = (key, value) => {
    setEditFields((prev) =>
      prev.map((f) => (f.key === key ? { ...f, value } : f))
    );
  };

  const handleRemoveEditField = (key) => {
    setEditFields((prev) => prev.filter((f) => f.key !== key));
  };

  const handleAddStandardEditField = (spec) => {
    setEditFields((prev) => [
      ...prev,
      {
        key: spec.key,
        label: spec.label,
        placeholder: spec.placeholder,
        value: '',
        isCustom: spec.key === 'careOf',
      },
    ]);
  };

  const handleAddCustomEditField = () => {
    const trimmed = customName.trim();
    if (!trimmed) {
      Alert.alert('Validation', 'Enter a field name.');
      return;
    }
    setEditFields((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        label: trimmed,
        placeholder: 'Enter value',
        value: customValue.trim(),
        isCustom: true,
      },
    ]);
    setAddingCustom(false);
    setCustomName('');
    setCustomValue('');
  };

  const handleSaveEdit = async () => {
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      Alert.alert('Validation', 'Document title cannot be empty.');
      return;
    }
    const trimmedExpiry = showExpiryInput ? editExpiryDate.trim() : '';
    if (trimmedExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedExpiry)) {
      Alert.alert('Validation', 'Use YYYY-MM-DD format for expiry date (or leave blank).');
      return;
    }

    const nextExtracted = {};
    EDITABLE_STANDARD_FIELDS.forEach((spec) => {
      if (spec.key === 'careOf') return;
      const found = editFields.find((f) => f.key === spec.key);
      if (spec.key === 'age') {
        const num = found ? Number(found.value) : NaN;
        nextExtracted.age = found && found.value.trim() && Number.isFinite(num) ? num : null;
      } else {
        nextExtracted[spec.key] = found ? found.value.trim() : '';
      }
    });
    nextExtracted.customFields = editFields
      .filter((f) => (f.isCustom || f.key === 'careOf') && f.value.trim())
      .map((f) => ({ name: f.key === 'careOf' ? 'Care Of' : f.label, value: f.value.trim() }));

    setSavingEdit(true);
    try {
      const folderMap = new Map([[doc.folderId, doc.folderName]]);
      const updated = await updateDocumentDetails(
        token,
        doc.id,
        {
          title: trimmedTitle,
          expiryDate: trimmedExpiry || null,
          extractedFields: nextExtracted,
          identityGroup: identityRelation === 'unknown'
            ? { relation: 'unknown' }
              : ['brother', 'sister', 'other'].includes(identityRelation)
                ? identityPersonId === 'new'
                  ? { relation: identityRelation, createPerson: true }
                  : { relation: identityRelation, personId: identityPersonId }
              : { relation: identityRelation },
        },
        folderMap
      );
      setDoc(updated);
      onUpdate?.(updated);
      setEditModalVisible(false);
      Alert.alert('Saved', 'Document details updated.');
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        await logout();
        return;
      }
      Alert.alert('Update Failed', err?.message || 'Could not update document.');
    } finally {
      setSavingEdit(false);
    }
  };

  const isArchived = doc.status === 'Archived' || doc.rawStatus === 'archived';

  const openRenewModal = () => {
    setRenewTitle(`${doc.name} (Renewed)`);
    setRenewExpiryDate('');
    setRenewError('');
    setRenewModalVisible(true);
  };

  const executeRenew = async () => {
    if (renewing) return;
    setRenewing(true);
    setRenewError('');
    try {
      const folderMap = new Map([[doc.folderId, doc.folderName]]);
      const { renewedDocument } = await renewDocument(
        token,
        doc.id,
        {
          newTitle: renewTitle.trim() || `${doc.name} (Renewed)`,
          newExpiryDate: renewExpiryDate.trim(),
        },
        folderMap
      );
      const archivedDoc = {
        ...doc,
        status: 'Archived',
        rawStatus: 'archived',
      };
      setDoc(archivedDoc);
      onUpdate?.(archivedDoc);
      setRenewModalVisible(false);

      if (renewedDocument) {
        Alert.alert(
          'Document Renewed',
          `"${doc.name}" has been archived and "${renewedDocument.name}" is now active.`,
          [
            { text: 'Stay Here', style: 'cancel' },
            {
              text: 'View Renewed Copy',
              onPress: () =>
                navigation.replace('DocumentDetails', {
                  document: renewedDocument,
                  onUpdate,
                  onDelete,
                }),
            },
          ]
        );
      } else {
        Alert.alert('Document Renewed', 'Old copy archived and new copy created.');
      }
    } catch (err) {
      if (err?.status === 401) {
        setRenewModalVisible(false);
        await logout();
        return;
      }
      setRenewError(err?.message || 'Could not renew document. Please try again.');
    } finally {
      setRenewing(false);
    }
  };

  const handleRenewSubmit = () => {
    if (renewing) return;
    const trimmedExpiry = renewExpiryDate.trim();
    if (!trimmedExpiry) {
      setRenewError('New expiry date is required (YYYY-MM-DD).');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedExpiry)) {
      setRenewError('Use YYYY-MM-DD format for the new expiry date.');
      return;
    }
    setRenewError('');
    Alert.alert(
      'Confirm Renewal',
      `This will archive "${doc.name}" and create a new active copy expiring on ${trimmedExpiry}. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Renew & Archive', onPress: executeRenew },
      ]
    );
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Document',
      `Are you sure you want to permanently delete "${doc.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteDocument(token, doc.id);
              onDelete?.(doc.id);
              navigation.goBack();
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                await logout();
                return;
              }
              Alert.alert('Delete Failed', err?.message || 'Could not delete document.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScreenContainer scrollable edges={['top']}>
      {/* Header */}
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
          {doc.name}
        </AppText>
      </View>

      {doc.sharedReadOnly ? <AppCard style={styles.sectionCard}>
        <AppText size="sm" weight="semibold" color="navy">Shared with you by {doc.sharedBy || 'a family member'}</AppText>
        <AppText size="xs" color="secondary">View-only access. The original paper remains in its owner’s account.</AppText>
      </AppCard> : null}

      {/* Document Preview */}
      <AppCard style={styles.previewCard}>
        {doc.fileUrl && doc.fileType === 'IMAGE' ? (
          <Image
            source={{ uri: doc.fileUrl }}
            style={styles.previewImage}
            resizeMode="contain"
          />
        ) : (
          <>
            <View style={styles.previewIcon}>
              <Ionicons
                name={doc.fileType === 'IMAGE' ? 'image-outline' : 'document-text-outline'}
                size={36}
                color={theme.colors.primaryBlue}
              />
            </View>
            <AppText size="sm" weight="semibold" color="primary">
              {doc.fileType} Document
            </AppText>
            <AppText size="xs" color="secondary" style={styles.previewHint}>
              {doc.fileUrl ? 'Tap below to open file' : 'No file attached to this record'}
            </AppText>
          </>
        )}
        {doc.fileUrl ? (
          <Pressable
            onPress={() => Linking.openURL(doc.fileUrl).catch(() => {})}
            style={styles.openFileLink}
          >
            <AppText size="xs" weight="semibold" color="brand">
              Open Original File →
            </AppText>
          </Pressable>
        ) : null}
      </AppCard>

      {/* Document Information */}
      <AppCard style={styles.sectionCard}>
        <AppText size="md" weight="semibold" color="navy" style={styles.cardTitle}>
          Document Information
        </AppText>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">Type</AppText>
          <AppText size="sm" weight="medium" color="primary">{doc.docType || doc.category}</AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">Category</AppText>
          <AppText size="sm" weight="medium" color="primary">{doc.category}</AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">Status</AppText>
          <AppText size="sm" weight="semibold" color="brand">{doc.status}</AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">Folder</AppText>
          <AppText size="sm" weight="medium" color="primary">{doc.folderName}</AppText>
        </View>
        <View style={styles.infoRow}>
          <AppText size="sm" color="secondary">Date Added</AppText>
          <AppText size="sm" weight="medium" color="primary">{doc.addedLabel}</AppText>
        </View>
        {doc.expiryLabel ? (
          <View style={styles.infoRow}>
            <AppText size="sm" color="secondary">Expiry Date</AppText>
            <AppText size="sm" weight="medium" color="primary">{doc.expiryLabel}</AppText>
          </View>
        ) : null}
      </AppCard>

      {/* Extracted Information */}
      {doc.extractedFields?.length > 0 ? (
        <AppCard style={styles.sectionCard}>
          <AppText size="md" weight="semibold" color="navy" style={styles.cardTitle}>
            Extracted Information
          </AppText>
          {doc.extractedFields.map((field) => (
            <View key={field.label} style={styles.infoRow}>
              <AppText size="sm" color="secondary">{field.label}</AppText>
              <AppText size="sm" weight="medium" color="primary" style={styles.fieldValue}>
                {field.value}
              </AppText>
            </View>
          ))}
        </AppCard>
      ) : null}

      {/* Available Actions */}
      {!doc.sharedReadOnly ? <View style={styles.actionsSection}>
        {!isArchived && isWarrantyEligibleDocument(doc) ? (
          <PrimaryButton
            title="Start Warranty Claim"
            onPress={() =>
              navigation.navigate('WarrantyClaim', {
                documentId: doc.id || doc._id,
                document: doc,
              })
            }
            style={styles.actionBtn}
          />
        ) : null}
        <PrimaryButton
          title="Edit Document Information"
          onPress={openEditModal}
          style={styles.actionBtn}
        />
        {!isArchived ? (
          <SecondaryButton
            title="Renew & Archive Old Copy"
            onPress={openRenewModal}
            style={styles.actionBtn}
          />
        ) : null}
        <SecondaryButton
          title={deleting ? 'Deleting...' : 'Delete Document'}
          onPress={handleDelete}
          disabled={deleting}
          textStyle={styles.deleteText}
        />
      </View> : null}

      {/* Edit Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setEditModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
                Edit Document Information
              </AppText>
              <AppTextInput
                label="Document Name"
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Document title"
              />

              <AppText size="sm" weight="semibold" color="navy" style={styles.modalTitle}>Document belongs to</AppText>
              <View style={styles.identityChoices}>
                {[
                  ['unknown', 'Ask later'], ['self', 'Self'], ['father', 'Father'], ['mother', 'Mother'],
                  ['brother', 'Brother'], ['sister', 'Sister'], ['other', 'Other'],
                ].map(([id, label]) => (
                  <Pressable key={id} onPress={() => { setIdentityRelation(id); if (doc.identityGroup?.relation !== id) setIdentityPersonId('new'); }} style={[styles.identityChoice, identityRelation === id && styles.identityChoiceSelected]}>
                    <AppText size="xs" weight="semibold" color={identityRelation === id ? 'brand' : 'secondary'}>{label}</AppText>
                  </Pressable>
                ))}
              </View>
              <IdentityPersonPicker token={token} relation={identityRelation} value={identityPersonId} onChange={setIdentityPersonId} />

              {showExpiryInput ? (
                <View style={styles.editFieldRow}>
                  <View style={styles.editFieldWrap}>
                    <AppTextInput
                      label="Expiry Date (YYYY-MM-DD)"
                      value={editExpiryDate}
                      onChangeText={setEditExpiryDate}
                      placeholder="2027-01-15"
                    />
                  </View>
                  <Pressable
                    onPress={() => {
                      setShowExpiryInput(false);
                      setEditExpiryDate('');
                    }}
                    style={styles.removeBtn}
                    accessibilityLabel="Remove Expiry Date"
                  >
                    <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
                  </Pressable>
                </View>
              ) : null}

              {editFields.map((field) => (
                <View key={field.key} style={styles.editFieldRow}>
                  <View style={styles.editFieldWrap}>
                    <AppTextInput
                      label={field.label}
                      value={field.value}
                      onChangeText={(t) => handleEditFieldChange(field.key, t)}
                      placeholder={field.placeholder}
                    />
                  </View>
                  <Pressable
                    onPress={() => handleRemoveEditField(field.key)}
                    style={styles.removeBtn}
                    accessibilityLabel={`Remove ${field.label}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
                  </Pressable>
                </View>
              ))}

              {/* Add missing standard or custom field */}
              <View style={styles.addDetailSection}>
                <AppText size="xs" weight="semibold" color="secondary" style={styles.addDetailLabel}>
                  Add Detail
                </AppText>
                <View style={styles.addChipsWrap}>
                  {!showExpiryInput ? (
                    <Pressable
                      onPress={() => setShowExpiryInput(true)}
                      style={styles.addChip}
                    >
                      <AppText size="xs" weight="medium" color="brand">
                        + Expiry Date
                      </AppText>
                    </Pressable>
                  ) : null}
                  {EDITABLE_STANDARD_FIELDS.filter(
                    (s) => !editFields.some((f) => f.key === s.key)
                  ).map((spec) => (
                    <Pressable
                      key={spec.key}
                      onPress={() => handleAddStandardEditField(spec)}
                      style={styles.addChip}
                    >
                      <AppText size="xs" weight="medium" color="brand">
                        + {spec.label.replace(' (YYYY-MM-DD)', '')}
                      </AppText>
                    </Pressable>
                  ))}
                  <Pressable
                    onPress={() => setAddingCustom((v) => !v)}
                    style={styles.addChip}
                  >
                    <AppText size="xs" weight="medium" color="brand">
                      + Custom Field
                    </AppText>
                  </Pressable>
                </View>

                {addingCustom ? (
                  <View style={styles.customBox}>
                    <AppTextInput
                      label="Field Name"
                      value={customName}
                      onChangeText={setCustomName}
                      placeholder="e.g. Membership Plan"
                    />
                    <AppTextInput
                      label="Value"
                      value={customValue}
                      onChangeText={setCustomValue}
                      placeholder="e.g. Annual"
                    />
                    <SecondaryButton
                      title="Add Custom Field"
                      onPress={handleAddCustomEditField}
                    />
                  </View>
                ) : null}
              </View>
              <View style={styles.modalActions}>
                <SecondaryButton
                  title="Cancel"
                  onPress={() => setEditModalVisible(false)}
                  style={styles.modalBtn}
                />
                <PrimaryButton
                  title="Save"
                  onPress={handleSaveEdit}
                  loading={savingEdit}
                  disabled={savingEdit}
                  style={styles.modalBtn}
                />
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Renew & Archive Old Copy Modal */}
      <Modal
        visible={renewModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!renewing) setRenewModalVisible(false);
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (!renewing) setRenewModalVisible(false);
          }}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
                Renew & Archive Old Copy
              </AppText>
              <AppText size="xs" color="secondary" style={styles.renewHint}>
                Confirming renewal will archive "{doc.name}" ({doc.docType}) and create a new active document with your updated expiry date.
              </AppText>
              <View style={styles.renewSummaryBox}>
                <View style={styles.renewSummaryRow}>
                  <AppText size="xs" color="secondary">Current Status</AppText>
                  <AppText size="xs" weight="semibold" color="primary">{doc.status}</AppText>
                </View>
                {doc.expiryLabel ? (
                  <View style={styles.renewSummaryRow}>
                    <AppText size="xs" color="secondary">Current Expiry</AppText>
                    <AppText size="xs" weight="semibold" color="primary">{doc.expiryLabel}</AppText>
                  </View>
                ) : null}
              </View>
              <AppTextInput
                label="New Document Title"
                value={renewTitle}
                onChangeText={setRenewTitle}
                placeholder={`${doc.name} (Renewed)`}
              />
              <AppTextInput
                label="New Expiry Date (YYYY-MM-DD) *"
                value={renewExpiryDate}
                onChangeText={(text) => {
                  setRenewExpiryDate(text);
                  if (renewError) setRenewError('');
                }}
                placeholder="YYYY-MM-DD"
                autoCapitalize="none"
                error={renewError}
              />
              <View style={styles.modalActions}>
                <SecondaryButton
                  title="Cancel"
                  onPress={() => setRenewModalVisible(false)}
                  disabled={renewing}
                  style={styles.modalBtn}
                />
                <PrimaryButton
                  title={renewing ? 'Renewing...' : 'Renew & Archive'}
                  onPress={handleRenewSubmit}
                  loading={renewing}
                  disabled={renewing}
                  style={styles.modalBtn}
                />
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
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
  previewCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.background,
  },
  previewIcon: {
    width: 64,
    height: 64,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
  },
  previewHint: {
    marginTop: 2,
  },
  openFileLink: {
    marginTop: theme.spacing.sm,
    paddingVertical: 4,
  },
  sectionCard: {
    marginBottom: theme.spacing.md,
  },
  cardTitle: {
    marginBottom: theme.spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  fieldValue: {
    flex: 1,
    textAlign: 'right',
  },
  actionsSection: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  actionBtn: {
    marginBottom: 0,
  },
  deleteText: {
    color: theme.colors.error,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 26, 66, 0.45)',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    maxHeight: '85%',
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.lg,
  },
  modalTitle: {
    marginBottom: theme.spacing.md,
  },
  renewHint: {
    marginBottom: theme.spacing.md,
    lineHeight: 18,
  },
  renewSummaryBox: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    gap: 4,
  },
  renewSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  editFieldRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.xs,
  },
  editFieldWrap: {
    flex: 1,
  },
  identityChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: theme.spacing.md,
  },
  identityChoice: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: theme.colors.white,
  },
  identityChoiceSelected: {
    borderColor: theme.colors.primaryBlue,
    backgroundColor: theme.colors.lightBlue,
  },
  removeBtn: {
    marginTop: 28,
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.errorLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addDetailSection: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  addDetailLabel: {
    marginBottom: 6,
  },
  addChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  addChip: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
  },
  customBox: {
    marginTop: theme.spacing.sm,
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  modalBtn: {
    flex: 1,
  },
});
