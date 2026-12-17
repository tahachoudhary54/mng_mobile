import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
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
  CLAIM_STATUSES,
  assessWarrantyClaim,
  createWarrantyClaim,
  fetchWarrantyClaimsOverview,
  generateClaimLetter,
  updateWarrantyClaim,
  uploadSupportingAttachment,
} from '../../services/warrantyClaimService';
import { createActionCooldown, isValidIsoDate } from '../../utils/validation';
import { theme } from '../../theme';

const canTriggerAiAction = createActionCooldown(2000);

const STEPS = [
  { key: 'details', label: '1. Product & Issue' },
  { key: 'assessment', label: '2. AI Assessment' },
  { key: 'letter', label: '3. Letter & Track' },
];

function formatShortDate(value) {
  if (!value) return 'Not set';
  const str = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : String(value);
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default function WarrantyClaimScreen({ navigation, route }) {
  const { token } = useAuth();
  const initialDocument = route?.params?.document || null;
  const initialDocumentId =
    route?.params?.documentId || initialDocument?.id || initialDocument?._id || null;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeStep, setActiveStep] = useState('details');

  const [eligibleDocs, setEligibleDocs] = useState([]);
  const [claims, setClaims] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(
    initialDocumentId ? String(initialDocumentId) : ''
  );
  const [activeClaimId, setActiveClaimId] = useState('');

  // Form fields
  const [brand, setBrand] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [attachments, setAttachments] = useState([]);

  // Assessment, letter, checklist, support & status
  const [retrievedDocs, setRetrievedDocs] = useState([]);
  const [assessmentResult, setAssessmentResult] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [manufacturerSupport, setManufacturerSupport] = useState(null);
  const [claimLetter, setClaimLetter] = useState('');
  const [claimStatus, setClaimStatus] = useState('Draft');
  const [activityLog, setActivityLog] = useState([]);

  // Action loading states
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [assessing, setAssessing] = useState(false);
  const [generatingLetter, setGeneratingLetter] = useState(false);
  const [savingClaim, setSavingClaim] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const selectedDoc = useMemo(() => {
    const found = eligibleDocs.find((d) => String(d._id || d.id) === String(selectedDocId));
    if (found) return found;
    if (initialDocument && String(initialDocument.id || initialDocument._id) === String(selectedDocId)) {
      return initialDocument;
    }
    return null;
  }, [eligibleDocs, initialDocument, selectedDocId]);

  const hydrateFromClaim = useCallback((claim) => {
    if (!claim) {
      setActiveClaimId('');
      setBrand('');
      setModelNumber('');
      setSerialNumber('');
      setPurchaseDate('');
      setIssueDescription('');
      setAttachments([]);
      setAssessmentResult(null);
      setChecklist([]);
      setManufacturerSupport(null);
      setClaimLetter('');
      setClaimStatus('Draft');
      setActivityLog([]);
      return;
    }

    setActiveClaimId(String(claim._id || claim.id || ''));
    setBrand(claim.brand || '');
    setModelNumber(claim.modelNumber || '');
    setSerialNumber(claim.serialNumber || '');
    setPurchaseDate(claim.purchaseDate ? String(claim.purchaseDate).slice(0, 10) : '');
    setIssueDescription(claim.issueDescription || '');
    setAttachments(Array.isArray(claim.attachments) ? claim.attachments : []);
    setAssessmentResult(claim.assessment || null);
    setChecklist(Array.isArray(claim.checklist) ? claim.checklist : []);
    setManufacturerSupport(claim.manufacturerSupport || null);
    setClaimLetter(claim.claimLetter || '');
    setClaimStatus(claim.status || 'Draft');
    setActivityLog(Array.isArray(claim.activityLog) ? claim.activityLog : []);
  }, []);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const { claims: fetchedClaims, eligibleDocuments } =
        await fetchWarrantyClaimsOverview(token);
      setClaims(fetchedClaims);
      setEligibleDocs(eligibleDocuments);

      let targetDocId = selectedDocId;
      if (!targetDocId && eligibleDocuments.length > 0) {
        targetDocId = String(eligibleDocuments[0]._id || eligibleDocuments[0].id);
        setSelectedDocId(targetDocId);
      }

      if (targetDocId) {
        const matchingClaim = fetchedClaims.find(
          (c) => String(c.documentId) === String(targetDocId)
        );
        if (matchingClaim) {
          hydrateFromClaim(matchingClaim);
        } else {
          const docMatch = eligibleDocuments.find(
            (d) => String(d._id || d.id) === String(targetDocId)
          );
          if (docMatch?.extractedFields?.documentNumber) {
            setSerialNumber(String(docMatch.extractedFields.documentNumber));
          }
        }
      }
    } catch (err) {
      setError(err?.message || 'Unable to load warranty claim data.');
    } finally {
      setLoading(false);
    }
  }, [hydrateFromClaim, selectedDocId, token]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSelectProduct = (doc) => {
    const nextId = String(doc._id || doc.id);
    setSelectedDocId(nextId);
    setError('');
    setRetrievedDocs([]);

    const existingClaim = claims.find((c) => String(c.documentId) === nextId);
    if (existingClaim) {
      hydrateFromClaim(existingClaim);
    } else {
      hydrateFromClaim(null);
      if (doc?.extractedFields?.documentNumber) {
        setSerialNumber(String(doc.extractedFields.documentNumber));
      }
    }
  };

  const handleAttachPhoto = async () => {
    if (!selectedDocId) {
      Alert.alert('Select Product', 'Please select a warranty product first.');
      return;
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permission Required',
          'Allow photo library access to attach supporting product photos.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setUploadingAttachment(true);
      setError('');

      const uploaded = await uploadSupportingAttachment(token, {
        file: {
          uri: asset.uri,
          name: asset.fileName || `issue_photo_${Date.now()}.jpg`,
          mimeType: asset.mimeType || 'image/jpeg',
          size: asset.fileSize || 0,
        },
        productTitle: selectedDoc?.title || selectedDoc?.name || 'Warranty Product',
        folderId: selectedDoc?.folderId || null,
      });

      if (uploaded?.fileUrl) {
        setAttachments((prev) => [...prev, uploaded]);
      }
    } catch (err) {
      Alert.alert('Upload Failed', err?.message || 'Unable to upload supporting photo.');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleAttachDocument = async () => {
    if (!selectedDocId) {
      Alert.alert('Select Product', 'Please select a warranty product first.');
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const file = result.assets[0];
      setUploadingAttachment(true);
      setError('');

      const uploaded = await uploadSupportingAttachment(token, {
        file: {
          uri: file.uri,
          name: file.name || `supporting_doc_${Date.now()}.pdf`,
          mimeType: file.mimeType || 'application/pdf',
          size: file.size || 0,
        },
        productTitle: selectedDoc?.title || selectedDoc?.name || 'Warranty Product',
        folderId: selectedDoc?.folderId || null,
      });

      if (uploaded?.fileUrl) {
        setAttachments((prev) => [...prev, uploaded]);
      }
    } catch (err) {
      Alert.alert('Upload Failed', err?.message || 'Unable to upload supporting document.');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleRunAssessment = async () => {
    if (!selectedDocId) {
      Alert.alert('Select Product', 'Please select a warranty product first.');
      return;
    }
    if (purchaseDate && !isValidIsoDate(purchaseDate)) {
      setError('Purchase date must be in YYYY-MM-DD format.');
      return;
    }
    if (String(issueDescription || '').length > 4000) {
      setError('Issue description must be 4000 characters or fewer.');
      return;
    }
    if (!canTriggerAiAction()) {
      setError('Please wait a moment before running another AI assessment.');
      return;
    }
    setAssessing(true);
    setError('');
    try {
      const res = await assessWarrantyClaim(token, {
        documentId: selectedDocId,
        issueDescription,
        brand,
        modelNumber,
        serialNumber,
        purchaseDate,
      });

      setAssessmentResult({
        verified: res?.verified || null,
        ai: res?.ai || null,
      });
      if (Array.isArray(res?.checklist)) {
        setChecklist(res.checklist);
      }
      if (res?.manufacturerSupport) {
        setManufacturerSupport(res.manufacturerSupport);
      }
      if (Array.isArray(res?.retrievedDocuments)) {
        setRetrievedDocs(res.retrievedDocuments);
      }
      setActiveStep('assessment');
    } catch (err) {
      setError(err?.message || 'AI assessment could not be completed. You can still save a draft.');
    } finally {
      setAssessing(false);
    }
  };

  const handleGenerateLetter = async () => {
    if (!selectedDocId) {
      Alert.alert('Select Product', 'Please select a warranty product first.');
      return;
    }
    if (purchaseDate && !isValidIsoDate(purchaseDate)) {
      setError('Purchase date must be in YYYY-MM-DD format.');
      return;
    }
    if (!canTriggerAiAction()) {
      setError('Please wait a moment before generating another claim letter.');
      return;
    }
    setGeneratingLetter(true);
    setError('');
    try {
      const res = await generateClaimLetter(token, {
        documentId: selectedDocId,
        brand,
        modelNumber,
        serialNumber,
        purchaseDate,
        issueDescription,
      });
      setClaimLetter(res?.letter || '');
      if (res?.manufacturerSupport) {
        setManufacturerSupport(res.manufacturerSupport);
      }
      setActiveStep('letter');
    } catch (err) {
      setError(err?.message || 'Unable to generate claim letter right now.');
    } finally {
      setGeneratingLetter(false);
    }
  };

  const handleSaveClaim = async (targetStatus = claimStatus, confirmSubmit = false) => {
    if (!selectedDocId) {
      Alert.alert('Select Product', 'Please select a warranty product first.');
      return null;
    }
    setSavingClaim(true);
    setError('');
    try {
      let saved = null;
      if (activeClaimId) {
        saved = await updateWarrantyClaim(token, activeClaimId, {
          brand,
          modelNumber,
          serialNumber,
          purchaseDate: purchaseDate || null,
          issueDescription,
          claimLetter,
          checklist,
          attachments,
          assessment: assessmentResult,
          status: targetStatus,
          confirmSubmit,
        });
      } else {
        saved = await createWarrantyClaim(token, {
          documentId: selectedDocId,
          productTitle: selectedDoc?.title || selectedDoc?.name || 'Warranty Product',
          brand,
          modelNumber,
          serialNumber,
          purchaseDate: purchaseDate || null,
          issueDescription,
          attachments,
          assessment: assessmentResult,
          claimLetter,
          checklist,
          manufacturerSupport,
          status: targetStatus,
          confirmSubmit,
        });
      }

      if (saved) {
        hydrateFromClaim(saved);
        setClaims((prev) => {
          const exists = prev.some((c) => String(c._id) === String(saved._id));
          return exists
            ? prev.map((c) => (String(c._id) === String(saved._id) ? saved : c))
            : [saved, ...prev];
        });
        Alert.alert('Saved', 'Your warranty claim has been saved and synced.');
      }
      return saved;
    } catch (err) {
      if (err?.code === 'DUPLICATE_ACTIVE_DRAFT' && err?.data?.existingClaimId) {
        setActiveClaimId(String(err.data.existingClaimId));
        Alert.alert(
          'Existing Draft Found',
          'An active draft already exists for this product. Reloading your saved draft.'
        );
        await loadOverview();
      } else {
        setError(err?.message || 'Unable to save warranty claim.');
      }
      return null;
    } finally {
      setSavingClaim(false);
    }
  };

  const applyStatusChange = async (nextStatus, confirmSubmit = false) => {
    if (!activeClaimId) {
      await handleSaveClaim(nextStatus, confirmSubmit);
      return;
    }
    setUpdatingStatus(true);
    setError('');
    try {
      const updated = await updateWarrantyClaim(token, activeClaimId, {
        status: nextStatus,
        confirmSubmit,
      });
      if (updated) {
        hydrateFromClaim(updated);
        setClaims((prev) =>
          prev.map((c) => (String(c._id) === String(updated._id) ? updated : c))
        );
      }
    } catch (err) {
      setError(err?.message || 'Failed to update claim status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSelectStatus = (nextStatus) => {
    if (nextStatus === claimStatus || updatingStatus) return;

    if (nextStatus === 'Submitted') {
      Alert.alert(
        'Confirm Claim Submission',
        'Please confirm that you have submitted this warranty claim to the manufacturer or their official support portal.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm Submitted',
            onPress: () => applyStatusChange('Submitted', true),
          },
        ]
      );
      return;
    }

    applyStatusChange(nextStatus, false);
  };

  const handleToggleChecklistItem = async (itemId) => {
    const updatedChecklist = checklist.map((item) =>
      item.id === itemId ? { ...item, satisfied: !item.satisfied } : item
    );
    setChecklist(updatedChecklist);

    if (activeClaimId) {
      try {
        const updated = await updateWarrantyClaim(token, activeClaimId, {
          checklist: updatedChecklist,
        });
        if (updated) {
          setChecklist(Array.isArray(updated.checklist) ? updated.checklist : updatedChecklist);
        }
      } catch {
        // Keep local toggle state if network save fails transiently
      }
    }
  };

  const handleShareOrCopyLetter = async () => {
    if (!claimLetter.trim()) {
      Alert.alert('No Letter', 'Generate or write a claim letter first.');
      return;
    }
    try {
      await Share.share({
        title: `Warranty Claim Letter - ${selectedDoc?.title || 'Product'}`,
        message: claimLetter,
      });
    } catch (err) {
      Alert.alert('Share Failed', err?.message || 'Unable to share claim letter.');
    }
  };

  const handleExportPrintableLetter = async () => {
    if (!claimLetter.trim()) {
      Alert.alert('No Letter', 'Generate or write a claim letter first.');
      return;
    }
    try {
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        await handleShareOrCopyLetter();
        return;
      }
      const htmlContent = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Warranty Claim Letter</title></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; line-height: 1.6; color: #171C28;">
<h2 style="color:#071A42;">Warranty Claim Letter</h2>
<pre style="white-space: pre-wrap; font-family: inherit;">${escapeHtml(claimLetter)}</pre>
</body>
</html>`;
      const outFile = new File(
        Paths.cache,
        `MngWell_Warranty_Claim_${Date.now()}.html`
      );
      outFile.create({ overwrite: true });
      outFile.write(htmlContent);
      await Sharing.shareAsync(outFile.uri, {
        mimeType: 'text/html',
        dialogTitle: 'Export Warranty Claim Letter',
      });
    } catch (err) {
      Alert.alert('Export Failed', err?.message || 'Unable to export claim letter.');
    }
  };

  const handleOpenExternalUrl = async (url) => {
    if (!url) return;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Cannot Open Link', url);
      }
    } catch {
      Alert.alert('Cannot Open Link', 'Unable to open the external support link.');
    }
  };

  if (loading) {
    return (
      <ScreenContainer edges={['top']}>
        <LoadingIndicator message="Loading warranty claim assistant..." />
      </ScreenContainer>
    );
  }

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
        <View style={styles.headerTextWrap}>
          <AppText size="lg" weight="bold" color="navy" numberOfLines={1}>
            AI Warranty Claim
          </AppText>
          <AppText size="xs" color="secondary" numberOfLines={1}>
            {selectedDoc?.title || selectedDoc?.name || 'Select a warranty product'}
          </AppText>
        </View>
      </View>

      {/* Stepper Tabs */}
      <View style={styles.stepTabs}>
        {STEPS.map((step) => {
          const active = activeStep === step.key;
          return (
            <Pressable
              key={step.key}
              onPress={() => setActiveStep(step.key)}
              style={[styles.stepTab, active && styles.stepTabActive]}
            >
              <AppText
                size="xs"
                weight={active ? 'semibold' : 'medium'}
                color={active ? 'white' : 'secondary'}
                numberOfLines={1}
              >
                {step.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" color="error">
            {error}
          </AppText>
        </AppCard>
      ) : null}

      {/* STEP 1: PRODUCT & ISSUE */}
      {activeStep === 'details' ? (
        <View>
          <AppCard style={styles.card}>
            <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
              A. Select Warranty Product
            </AppText>
            {eligibleDocs.length === 0 ? (
              <AppText size="sm" color="secondary">
                No warranty-eligible documents found. Upload a warranty card, invoice, or
                appliance receipt first.
              </AppText>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.productChipRow}
              >
                {eligibleDocs.map((doc) => {
                  const docId = String(doc._id || doc.id);
                  const isSelected = docId === String(selectedDocId);
                  return (
                    <Pressable
                      key={docId}
                      onPress={() => handleSelectProduct(doc)}
                      style={[styles.productChip, isSelected && styles.productChipSelected]}
                    >
                      <AppText
                        size="xs"
                        weight="semibold"
                        color={isSelected ? 'white' : 'navy'}
                        numberOfLines={1}
                      >
                        {doc.title || doc.name}
                      </AppText>
                      <AppText
                        size="xs"
                        color={isSelected ? 'white' : 'secondary'}
                        numberOfLines={1}
                      >
                        {doc.expiryDate
                          ? `Exp: ${formatShortDate(doc.expiryDate)}`
                          : doc.docType || 'Warranty'}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {selectedDoc ? (
              <View style={styles.productMetaBox}>
                <AppText size="xs" color="secondary">
                  Document Type: {selectedDoc.docType || 'Warranty'} · Expiry:{' '}
                  {formatShortDate(selectedDoc.expiryDate)}
                </AppText>
                {activeClaimId ? (
                  <AppText size="xs" weight="semibold" color="brand" style={styles.syncBadge}>
                    Synced Claim Status: {claimStatus}
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </AppCard>

          <AppCard style={styles.card}>
            <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
              B. Product Details & Retrieved Records
            </AppText>
            <AppTextInput
              label="Brand / Manufacturer"
              value={brand}
              onChangeText={setBrand}
              placeholder="e.g. Samsung, Apple, LG"
            />
            <AppTextInput
              label="Model Number"
              value={modelNumber}
              onChangeText={setModelNumber}
              placeholder="e.g. WW80T504DAN"
            />
            <AppTextInput
              label="Serial / Document Number"
              value={serialNumber}
              onChangeText={setSerialNumber}
              placeholder="Serial or invoice number"
            />
            <AppTextInput
              label="Purchase Date (YYYY-MM-DD)"
              value={purchaseDate}
              onChangeText={setPurchaseDate}
              placeholder="YYYY-MM-DD"
            />

            {retrievedDocs.length > 0 ? (
              <View style={styles.retrievedWrap}>
                <AppText size="xs" weight="semibold" color="navy" style={styles.subLabel}>
                  Automatically Retrieved Records ({retrievedDocs.length})
                </AppText>
                {retrievedDocs.map((d) => (
                  <Pressable
                    key={String(d.id)}
                    onPress={() => handleOpenExternalUrl(d.fileUrl)}
                    style={styles.docLinkRow}
                  >
                    <Ionicons
                      name="document-text-outline"
                      size={16}
                      color={theme.colors.primaryBlue}
                    />
                    <AppText size="xs" color="primary" style={styles.flex1} numberOfLines={1}>
                      {d.title} ({d.docType || 'Record'})
                    </AppText>
                    <AppText size="xs" weight="semibold" color="brand">
                      Open
                    </AppText>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </AppCard>

          <AppCard style={styles.card}>
            <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
              C. Problem Description & Attachments
            </AppText>
            <AppTextInput
              label="Describe the Issue"
              value={issueDescription}
              onChangeText={setIssueDescription}
              placeholder="Explain what stopped working, when it started, and any error codes..."
              multiline
              numberOfLines={4}
              inputStyle={styles.multilineInput}
            />

            <View style={styles.attachBtnRow}>
              <SecondaryButton
                title={uploadingAttachment ? 'Uploading...' : 'Attach Photo'}
                onPress={handleAttachPhoto}
                disabled={uploadingAttachment}
                style={styles.halfBtn}
              />
              <SecondaryButton
                title={uploadingAttachment ? 'Uploading...' : 'Attach PDF'}
                onPress={handleAttachDocument}
                disabled={uploadingAttachment}
                style={styles.halfBtn}
              />
            </View>

            {attachments.length > 0 ? (
              <View style={styles.attachmentsList}>
                {attachments.map((att, idx) => (
                  <View key={`${att.fileUrl}-${idx}`} style={styles.attachmentRow}>
                    <Ionicons
                      name="attach-outline"
                      size={16}
                      color={theme.colors.primaryBlue}
                    />
                    <AppText size="xs" color="primary" style={styles.flex1} numberOfLines={1}>
                      {att.fileName || `Attachment ${idx + 1}`}
                    </AppText>
                    <Pressable
                      onPress={() =>
                        setAttachments((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Ionicons name="close-circle-outline" size={18} color={theme.colors.error} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
          </AppCard>

          <View style={styles.footerActions}>
            <PrimaryButton
              title={assessing ? 'Analyzing Warranty...' : 'Run AI Warranty Assessment'}
              onPress={handleRunAssessment}
              loading={assessing}
              disabled={!selectedDocId || assessing}
            />
            <SecondaryButton
              title={savingClaim ? 'Saving...' : activeClaimId ? 'Save Draft Changes' : 'Save as Draft'}
              onPress={() => handleSaveClaim(claimStatus || 'Draft', false)}
              disabled={!selectedDocId || savingClaim}
              style={styles.mtSm}
            />
          </View>
        </View>
      ) : null}

      {/* STEP 2: AI ASSESSMENT, CHECKLIST & SUPPORT */}
      {activeStep === 'assessment' ? (
        <View>
          {!assessmentResult ? (
            <AppCard style={styles.card}>
              <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
                AI Warranty Assessment
              </AppText>
              <AppText size="sm" color="secondary" style={styles.mbMd}>
                Run the AI assessment to evaluate warranty dates, conditions, possible exclusions,
                and required documents.
              </AppText>
              <PrimaryButton
                title={assessing ? 'Analyzing...' : 'Run AI Assessment Now'}
                onPress={handleRunAssessment}
                loading={assessing}
                disabled={!selectedDocId || assessing}
              />
            </AppCard>
          ) : (
            <>
              {/* Verified Document Facts */}
              <AppCard style={styles.card}>
                <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
                  Verified Document Facts
                </AppText>
                <View style={styles.infoRow}>
                  <AppText size="xs" color="secondary">Warranty Status</AppText>
                  <AppText size="xs" weight="semibold" color="brand">
                    {assessmentResult?.verified?.warrantyStatus || 'Unknown'}
                  </AppText>
                </View>
                <View style={styles.infoRow}>
                  <AppText size="xs" color="secondary">Verified Expiry</AppText>
                  <AppText size="xs" weight="medium" color="primary">
                    {formatShortDate(assessmentResult?.verified?.expiryDate)}
                  </AppText>
                </View>
                <View style={styles.infoRow}>
                  <AppText size="xs" color="secondary">Invoice / Receipt</AppText>
                  <AppText size="xs" weight="medium" color="primary">
                    {assessmentResult?.verified?.hasInvoiceOrReceipt ? 'Available' : 'Not found'}
                  </AppText>
                </View>
              </AppCard>

              {/* AI Assessment */}
              <AppCard style={styles.card}>
                <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
                  AI Coverage Assessment
                </AppText>
                <AppText size="sm" color="primary" style={styles.mbSm}>
                  {assessmentResult?.ai?.eligibility || 'Assessment unavailable.'}
                </AppText>

                {Array.isArray(assessmentResult?.ai?.conditions) &&
                assessmentResult.ai.conditions.length > 0 ? (
                  <View style={styles.listBlock}>
                    <AppText size="xs" weight="semibold" color="navy">
                      Relevant Conditions
                    </AppText>
                    {assessmentResult.ai.conditions.map((c, i) => (
                      <AppText key={`cond-${i}`} size="xs" color="secondary">
                        • {c}
                      </AppText>
                    ))}
                  </View>
                ) : null}

                {Array.isArray(assessmentResult?.ai?.exclusions) &&
                assessmentResult.ai.exclusions.length > 0 ? (
                  <View style={styles.listBlock}>
                    <AppText size="xs" weight="semibold" color="navy">
                      Possible Exclusions
                    </AppText>
                    {assessmentResult.ai.exclusions.map((e, i) => (
                      <AppText key={`excl-${i}`} size="xs" color="secondary">
                        • {e}
                      </AppText>
                    ))}
                  </View>
                ) : null}

                {Array.isArray(assessmentResult?.ai?.missingInfo) &&
                assessmentResult.ai.missingInfo.length > 0 ? (
                  <View style={styles.listBlock}>
                    <AppText size="xs" weight="semibold" color="error">
                      Missing Information
                    </AppText>
                    {assessmentResult.ai.missingInfo.map((m, i) => (
                      <AppText key={`miss-${i}`} size="xs" color="secondary">
                        • {m}
                      </AppText>
                    ))}
                  </View>
                ) : null}

                {Array.isArray(assessmentResult?.ai?.nextSteps) &&
                assessmentResult.ai.nextSteps.length > 0 ? (
                  <View style={styles.listBlock}>
                    <AppText size="xs" weight="semibold" color="navy">
                      Recommended Next Steps
                    </AppText>
                    {assessmentResult.ai.nextSteps.map((s, i) => (
                      <AppText key={`step-${i}`} size="xs" color="secondary">
                        • {s}
                      </AppText>
                    ))}
                  </View>
                ) : null}

                <View style={styles.disclaimerBox}>
                  <AppText size="xs" color="secondary">
                    {assessmentResult?.ai?.disclaimer ||
                      'AI assessment is informational only and does not guarantee manufacturer claim approval.'}
                  </AppText>
                </View>
              </AppCard>
            </>
          )}

          {/* Document Checklist */}
          <AppCard style={styles.card}>
            <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
              Document Checklist
            </AppText>
            {checklist.length === 0 ? (
              <AppText size="xs" color="secondary">
                Run AI assessment to populate the claim document checklist.
              </AppText>
            ) : (
              checklist.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => handleToggleChecklistItem(item.id)}
                  style={styles.checklistRow}
                >
                  <Ionicons
                    name={item.satisfied ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={
                      item.satisfied ? theme.colors.primaryBlue : theme.colors.secondaryText
                    }
                  />
                  <View style={styles.flex1}>
                    <AppText size="xs" weight="medium" color="primary">
                      {item.label}
                    </AppText>
                    {item.source ? (
                      <AppText size="xs" color="secondary">
                        {item.source}
                      </AppText>
                    ) : null}
                  </View>
                </Pressable>
              ))
            )}
          </AppCard>

          {/* Verified Manufacturer Support */}
          <AppCard style={styles.card}>
            <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
              Manufacturer Support
            </AppText>
            {manufacturerSupport?.portalUrl ? (
              <View>
                <AppText size="xs" color="secondary" style={styles.mbSm}>
                  Official support portal for {manufacturerSupport.brandDetected || brand || 'manufacturer'}:
                </AppText>
                <SecondaryButton
                  title={`Open ${manufacturerSupport.brandDetected || 'Official'} Support Portal`}
                  onPress={() => handleOpenExternalUrl(manufacturerSupport.portalUrl)}
                />
              </View>
            ) : (
              <AppText size="xs" color="secondary">
                No verified official support portal URL was matched for this brand. Check your
                product manual or manufacturer website.
              </AppText>
            )}
          </AppCard>

          <PrimaryButton
            title={generatingLetter ? 'Generating Letter...' : 'Generate Claim Letter'}
            onPress={handleGenerateLetter}
            loading={generatingLetter}
            disabled={!selectedDocId || generatingLetter}
          />
        </View>
      ) : null}

      {/* STEP 3: CLAIM LETTER & TRACKING */}
      {activeStep === 'letter' ? (
        <View>
          <AppCard style={styles.card}>
            <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
              E. AI Claim Letter
            </AppText>
            <AppTextInput
              label="Editable Claim Letter"
              value={claimLetter}
              onChangeText={setClaimLetter}
              placeholder="Tap 'Generate Letter' to draft a professional warranty claim letter..."
              multiline
              numberOfLines={10}
              inputStyle={styles.letterInput}
            />

            <View style={styles.attachBtnRow}>
              <SecondaryButton
                title={generatingLetter ? 'Generating...' : 'Regenerate'}
                onPress={handleGenerateLetter}
                disabled={generatingLetter}
                style={styles.halfBtn}
              />
              <PrimaryButton
                title={savingClaim ? 'Saving...' : 'Save Letter'}
                onPress={() => handleSaveClaim(claimStatus || 'Draft', false)}
                loading={savingClaim}
                style={styles.halfBtn}
              />
            </View>

            <View style={[styles.attachBtnRow, styles.mtSm]}>
              <SecondaryButton
                title="Copy / Share"
                onPress={handleShareOrCopyLetter}
                style={styles.halfBtn}
              />
              <SecondaryButton
                title="Export Printable"
                onPress={handleExportPrintableLetter}
                style={styles.halfBtn}
              />
            </View>
          </AppCard>

          {/* Claim Tracking */}
          <AppCard style={styles.card}>
            <AppText size="md" weight="semibold" color="navy" style={styles.sectionTitle}>
              H. Claim Status & Tracking
            </AppText>
            <AppText size="xs" color="secondary" style={styles.mbSm}>
              Current Status: {claimStatus} (Marking as Submitted requires your explicit
              confirmation.)
            </AppText>

            <View style={styles.statusGrid}>
              {CLAIM_STATUSES.map((statusOption) => {
                const isSelected = claimStatus === statusOption;
                return (
                  <Pressable
                    key={statusOption}
                    onPress={() => handleSelectStatus(statusOption)}
                    disabled={updatingStatus || savingClaim}
                    style={[styles.statusChip, isSelected && styles.statusChipActive]}
                  >
                    <AppText
                      size="xs"
                      weight={isSelected ? 'semibold' : 'medium'}
                      color={isSelected ? 'white' : 'navy'}
                    >
                      {statusOption}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            {activityLog.length > 0 ? (
              <View style={styles.activityWrap}>
                <AppText size="xs" weight="semibold" color="navy" style={styles.subLabel}>
                  Activity History
                </AppText>
                {activityLog
                  .slice()
                  .reverse()
                  .map((entry, idx) => (
                    <View key={`log-${idx}`} style={styles.activityRow}>
                      <AppText size="xs" weight="semibold" color="brand">
                        {entry.status}
                      </AppText>
                      <AppText size="xs" color="secondary">
                        {entry.note} · {formatShortDate(entry.at)}
                      </AppText>
                    </View>
                  ))}
              </View>
            ) : null}
          </AppCard>
        </View>
      ) : null}

      <View style={styles.bottomSpacer} />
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
  headerTextWrap: {
    flex: 1,
  },
  stepTabs: {
    flexDirection: 'row',
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    padding: 4,
    marginBottom: theme.spacing.md,
    gap: 4,
  },
  stepTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: theme.borderRadius.md,
  },
  stepTabActive: {
    backgroundColor: theme.colors.primaryBlue,
  },
  errorCard: {
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.errorLight,
    borderColor: theme.colors.error,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  subLabel: {
    marginBottom: theme.spacing.xs,
  },
  productChipRow: {
    gap: theme.spacing.sm,
    paddingVertical: 2,
  },
  productChip: {
    width: 170,
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  productChipSelected: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  productMetaBox: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
  },
  syncBadge: {
    marginTop: 4,
  },
  retrievedWrap: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
  },
  docLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: 6,
  },
  multilineInput: {
    minHeight: 88,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
  letterInput: {
    minHeight: 220,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
  attachBtnRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
  attachmentsList: {
    marginTop: theme.spacing.sm,
    gap: 6,
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.sm,
  },
  footerActions: {
    marginBottom: theme.spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  listBlock: {
    marginTop: theme.spacing.sm,
    gap: 3,
  },
  disclaimerBox: {
    marginTop: theme.spacing.md,
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    paddingVertical: 6,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.full,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  statusChipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  activityWrap: {
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
    gap: 6,
  },
  activityRow: {
    paddingVertical: 4,
  },
  flex1: {
    flex: 1,
  },
  mtSm: {
    marginTop: theme.spacing.sm,
  },
  mbSm: {
    marginBottom: theme.spacing.sm,
  },
  mbMd: {
    marginBottom: theme.spacing.md,
  },
  bottomSpacer: {
    height: 36,
  },
});

