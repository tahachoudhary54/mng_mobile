import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCard, AppText, AppTextInput, LoadingIndicator, PrimaryButton, ScreenContainer, SecondaryButton } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchDocumentById } from '../../services/documentsService';
import { assignDocumentIdentity, correctConsistencyOcr, fetchConsistencyReport, reopenConsistencyResolution, resolveConsistencyMismatch } from '../../services/consistencyService';
import { theme } from '../../theme';

const FILTERS = [
  { id: 'pending', label: 'Pending' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'all', label: 'All' },
  { id: 'consistent', label: 'Consistent' },
  { id: 'missing', label: 'Missing' },
];
const RELATIONS = [
  { id: 'self', label: 'Self' }, { id: 'father', label: 'Father' }, { id: 'mother', label: 'Mother' },
  { id: 'brother', label: 'Brother' }, { id: 'sister', label: 'Sister' }, { id: 'other', label: 'Other' },
  { id: 'unknown', label: 'Unassigned' },
];
const RESOLUTIONS = [
  ['same_person_name_variation', 'Same person, name variation'],
  ['same_person_old_or_updated', 'Same person, old or updated information'],
  ['different_people', 'Different people'],
  ['incorrect_ocr_extraction', 'Incorrect OCR extraction'],
  ['genuine_discrepancy', 'Genuine information discrepancy'],
  ['ignore_or_review_later', 'Ignore or review later'],
];
const OCR_KEYS = ['fullName', 'careOf', 'fatherName', 'motherName', 'gender', 'email', 'mobileNumber', 'address', 'vehicleNumber', 'documentNumber', 'dateOfBirth', 'expiryDate'];

function Chip({ label, active, onPress, disabled }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.chip, active && styles.chipActive, disabled && styles.disabled]}>
      <AppText size="xs" weight="semibold" color={active ? 'brand' : 'secondary'}>{label}</AppText>
    </Pressable>
  );
}

function Metric({ label, value, icon, tone }) {
  return (
    <View style={styles.metric}>
      <View style={[styles.metricIcon, { backgroundColor: tone }]}><Ionicons name={icon} size={17} color={theme.colors.primaryBlue} /></View>
      <AppText size="lg" weight="bold" color="navy">{String(value || 0)}</AppText>
      <AppText size="xs" color="secondary" numberOfLines={2}>{label}</AppText>
    </View>
  );
}

export default function ConsistencyScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('pending');
  const [groupFilter, setGroupFilter] = useState('all');
  const [busyId, setBusyId] = useState('');
  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionType, setResolutionType] = useState('genuine_discrepancy');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [correctionDocId, setCorrectionDocId] = useState('');
  const [correctedValue, setCorrectedValue] = useState('');
  const [correctionReason, setCorrectionReason] = useState('Corrected against the original document');
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignRelation, setAssignRelation] = useState('self');
  const [personId, setPersonId] = useState('new');
  const [differentPeopleAssignments, setDifferentPeopleAssignments] = useState({});

  const loadReport = useCallback(async (quiet = false) => {
    if (!token) return;
    if (quiet) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const result = await fetchConsistencyReport(token);
      setReport(result);
    } catch (err) {
      if (err?.status === 401) await logout?.();
      else if (err?.status === 404) setError('Document consistency is not available on the connected server yet. The backend needs to be updated before this report can load.');
      else setError(err?.message || 'Could not load document analysis.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, logout]);

  useEffect(() => { loadReport(); }, [loadReport]);

  const summary = report?.summary || {};
  const people = report?.people || [];
  const mismatches = report?.mismatches || [];
  const visibleMismatches = useMemo(() => mismatches.filter((item) => {
    if (groupFilter !== 'all' && item.identityGroupId !== groupFilter) return false;
    if (filter === 'pending') return ['pending_review', 'reopened'].includes(item.reviewStatus);
    if (filter === 'resolved') return ['resolved', 'ignored'].includes(item.reviewStatus);
    return filter === 'all';
  }), [mismatches, filter, groupFilter]);

  const runAction = async (id, operation) => {
    setBusyId(id);
    setError('');
    try {
      const result = await operation();
      if (result?.mismatches) setReport(result);
      else await loadReport(true);
      return result;
    } catch (err) {
      if (err?.status === 401) await logout?.();
      else setError(err?.message || 'Could not save this change.');
      return null;
    } finally {
      setBusyId('');
    }
  };

  const assignIdentity = async () => {
    if (!assignTarget || busyId) return;
    const assignment = assignRelation === 'unknown'
      ? { relation: 'unknown' }
      : ['brother', 'sister', 'other'].includes(assignRelation)
        ? personId === 'new'
          ? { relation: assignRelation, createPerson: true }
          : { relation: assignRelation, personId }
        : { relation: assignRelation };
    const result = await runAction(assignTarget.docId, () => assignDocumentIdentity(token, assignTarget.docId, assignment));
    if (result) setAssignTarget(null);
  };

  const openResolution = (item) => {
    setResolveTarget(item);
    setResolutionType(item.possibleOcrError ? 'incorrect_ocr_extraction' : item.isVariation ? 'same_person_name_variation' : 'genuine_discrepancy');
    setResolutionNotes(item.resolution?.notes || '');
    setCorrectionDocId(item.documents?.[0]?.docId || '');
    setCorrectedValue(item.documents?.[1]?.value || item.documents?.[0]?.value || '');
    setDifferentPeopleAssignments(Object.fromEntries((item.documents || []).map((doc) => [doc.docId, { relation: 'unknown', personId: 'new' }])));
  };

  const saveResolution = async () => {
    if (!resolveTarget || busyId) return;
    if (resolutionType === 'incorrect_ocr_extraction') {
      if (!OCR_KEYS.includes(resolveTarget.fieldKey) || !correctionDocId || !correctedValue.trim()) {
        setError('Select a document and enter the corrected value.');
        return;
      }
      const corrected = await runAction(`ocr-${correctionDocId}`, () => correctConsistencyOcr(token, correctionDocId, {
        fieldKey: resolveTarget.fieldKey,
        correctedValue: correctedValue.trim(),
        reason: correctionReason.trim() || 'Explicit OCR correction',
      }));
      if (!corrected) return;
    }
    const identityUpdates = resolutionType === 'different_people'
      ? (resolveTarget.documents || []).map((doc) => {
          const assignment = differentPeopleAssignments[doc.docId] || {};
          return {
            docId: doc.docId,
            relation: assignment.relation,
            ...(['brother', 'sister', 'other'].includes(assignment.relation)
              ? assignment.personId === 'new' ? { createPerson: true } : { personId: assignment.personId }
              : {}),
          };
        })
      : [];
    if (resolutionType === 'different_people' && identityUpdates.some((item) => item.relation === 'unknown')) {
      setError('Assign both documents to the correct people before saving this decision.');
      return;
    }
    const result = await runAction(resolveTarget.pairKey || resolveTarget.id, () => resolveConsistencyMismatch(token, {
      documentIds: resolveTarget.documents?.map((doc) => doc.docId),
      fieldKey: resolveTarget.fieldKey,
      fieldLabel: resolveTarget.fieldLabel,
      resolutionType,
      notes: resolutionNotes.trim(),
      identityUpdates,
    }));
    if (result) setResolveTarget(null);
  };

  const openDocument = async (item) => {
    try {
      const document = await fetchDocumentById(token, item.docId);
      navigation.navigate('DocumentDetails', { document });
    } catch (err) {
      if (err?.status === 401) await logout?.();
      else setError(err?.message || 'Could not open this document.');
    }
  };

  const renderIdentityCard = (item) => {
    const isExpanded = assignTarget?.docId === item.docId;
    return (
      <AppCard key={item.docId} style={styles.identityCard}>
        <View style={styles.cardTitleRow}>
          <View style={styles.docIcon}><Ionicons name="document-text-outline" size={17} color={theme.colors.primaryBlue} /></View>
          <View style={styles.flexOne}>
            <AppText size="sm" weight="bold" color="navy" numberOfLines={1}>{item.docTitle}</AppText>
            <AppText size="xs" color="secondary" numberOfLines={1}>{item.docType || 'Document'} · Needs a person</AppText>
          </View>
          <Pressable
            onPress={() => {
              setAssignTarget(isExpanded ? null : item);
              setAssignRelation('unknown');
              setPersonId('new');
            }}
            style={[styles.assignToggle, isExpanded && styles.assignToggleActive]}
            accessibilityRole="button"
            accessibilityLabel={`${isExpanded ? 'Close' : 'Assign'} ${item.docTitle}`}
          >
            <AppText size="xs" weight="semibold" color={isExpanded ? 'brand' : 'brand'}>{isExpanded ? 'Close' : 'Assign'}</AppText>
            <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={14} color={theme.colors.primaryBlue} />
          </Pressable>
        </View>
        {isExpanded ? (
          <>
            <AppText size="xs" color="secondary">Choose the person named on this record. We only compare records assigned to the same person.</AppText>
            <View style={styles.identityRow}>
              {RELATIONS.map((relation) => <Chip key={relation.id} label={relation.label} active={assignRelation === relation.id} onPress={() => { setAssignRelation(relation.id); setPersonId('new'); }} />)}
            </View>
          {['brother', 'sister', 'other'].includes(assignRelation) ? (
            <View style={styles.identityRow}>
              {people.filter((p) => p.relation === assignRelation).map((person) => <Chip key={person._id} label={person.label} active={personId === person._id} onPress={() => setPersonId(person._id)} />)}
              <Chip label="Add another person" active={personId === 'new'} onPress={() => setPersonId('new')} />
            </View>
          ) : null}
          <View style={styles.actionRow}>
            <SecondaryButton title="Cancel" onPress={() => setAssignTarget(null)} style={styles.smallButton} />
            <PrimaryButton title="Save person" onPress={assignIdentity} loading={busyId === item.docId} disabled={assignRelation === 'unknown'} style={styles.smallButton} />
          </View>
        </>
      ) : null}
      </AppCard>
    );
  };

  if (loading && !report) return <ScreenContainer><LoadingIndicator message="Analysing your documents…" /></ScreenContainer>;

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={21} color={theme.colors.deepNavy} /></Pressable>
        <View style={styles.headerText}>
          <AppText size="lg" weight="bold" color="navy">Document consistency</AppText>
          <AppText size="xs" color="secondary">Review differences and missing details</AppText>
        </View>
        <Pressable onPress={() => loadReport(true)} disabled={refreshing} style={styles.refreshButton} accessibilityRole="button" accessibilityLabel="Re-run analysis">
          <Ionicons name="refresh" size={19} color={theme.colors.primaryBlue} />
        </Pressable>
      </View>

      {error && report ? <View style={styles.errorBox}><AppText size="xs" color="error">{error}</AppText></View> : null}
      {refreshing ? <View style={styles.refreshing}><LoadingIndicator message="Updating analysis…" /></View> : null}

      {!report && error ? (
        <AppCard style={styles.loadErrorCard}>
          <Ionicons name="cloud-offline-outline" size={28} color="#B42318" />
          <AppText size="sm" weight="bold" color="navy">Could not load the analysis</AppText>
          <AppText size="xs" color="secondary" align="center">{error}</AppText>
          <PrimaryButton title="Try again" onPress={() => loadReport()} style={styles.retryButton} />
        </AppCard>
      ) : null}

      {report ? <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.metricsGrid}>
          <Metric label="Documents analysed" value={summary.totalDocumentsAnalysed} icon="documents-outline" tone="#EEF3FF" />
          <Metric label="Consistent fields" value={summary.consistentFieldsCount} icon="checkmark-circle-outline" tone="#ECFDF3" />
          <Metric label="Mismatches detected" value={summary.mismatchesDetected} icon="alert-circle-outline" tone="#FFFBEB" />
          <Metric label="Pending reviews" value={summary.pendingReviews} icon="time-outline" tone="#FEF2F2" />
          <Metric label="Resolved mismatches" value={summary.resolvedMismatches} icon="shield-checkmark-outline" tone="#ECFDF3" />
        </ScrollView>

        {(report?.unassignedDocuments || []).length ? (
          <View style={styles.section}>
            <AppText size="md" weight="bold" color="navy">Confirm who these documents belong to</AppText>
            <AppText size="xs" color="secondary" style={styles.sectionHint}>Documents are compared only after you assign the same person.</AppText>
            {report.unassignedDocuments.map(renderIdentityCard)}
          </View>
        ) : null}

        {people.length ? (
          <View style={styles.section}>
            <AppText size="md" weight="bold" color="navy">People</AppText>
            <View style={styles.identityRow}>
              <Chip label="All people" active={groupFilter === 'all'} onPress={() => setGroupFilter('all')} />
              {report.identityGroups?.map((group) => <Chip key={group.id} label={`${group.label} · ${group.documentCount}`} active={groupFilter === group.id} onPress={() => setGroupFilter(group.id)} />)}
            </View>
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {FILTERS.map((tab) => <Chip key={tab.id} label={tab.label} active={filter === tab.id} onPress={() => setFilter(tab.id)} />)}
        </ScrollView>

        {filter === 'missing' ? (
          (report?.missingFields || []).length ? report.missingFields.map((item) => (
            <AppCard key={item.docId} style={styles.resultCard}>
              <View style={styles.cardTitleRow}>
                <View style={styles.docIcon}><Ionicons name="document-text-outline" size={17} color={theme.colors.primaryBlue} /></View>
                <View style={styles.flexOne}><AppText size="sm" weight="bold" color="navy">{item.docTitle}</AppText><AppText size="xs" color="secondary">{item.docType} · {item.identityGroup?.label || 'Unassigned'}</AppText></View>
              </View>
              <AppText size="xs" color="secondary" style={styles.detailText}>Missing: {(item.missing || []).join(', ') || 'No missing values reported'}</AppText>
              {item.unanalysed?.length ? <AppText size="xs" color="secondary">Not analysed: {item.unanalysed.join(', ')}</AppText> : null}
              <Pressable onPress={() => openDocument(item)}><AppText size="xs" weight="semibold" color="brand">Open document</AppText></Pressable>
            </AppCard>
          )) : <EmptyPanel title="No missing expected details" subtitle="The current analysis found no missing required fields." />
        ) : filter === 'consistent' ? (
          (report?.consistentFields || []).length ? report.consistentFields.filter((item) => groupFilter === 'all' || item.identityGroupId === groupFilter).map((item) => (
            <AppCard key={item.id} style={styles.resultCard}>
              <View style={styles.rowBetween}><AppText size="xs" weight="bold" color="#027A48">{item.fieldLabel}</AppText><AppText size="xs" color="secondary">{item.identityGroupLabel}</AppText></View>
              <AppText size="md" weight="bold" color="navy">{item.value}</AppText>
              <AppText size="xs" color="secondary">Same across {(item.documents || []).map((doc) => doc.docTitle).join(', ')}</AppText>
            </AppCard>
          )) : <EmptyPanel title="No consistent comparisons yet" subtitle="Assign two or more documents to the same person to compare their fields." />
        ) : visibleMismatches.length ? visibleMismatches.map((item) => (
          <AppCard key={item.pairKey || item.id} style={styles.resultCard}>
            <View style={styles.rowBetween}>
              <View style={styles.flexOne}><AppText size="sm" weight="bold" color="navy">{item.fieldLabel}</AppText><AppText size="xs" color="secondary">{item.identityGroupLabel} · {item.severity || 'Review'}</AppText></View>
              <View style={[styles.statusPill, item.reviewStatus === 'resolved' ? styles.resolvedPill : styles.pendingPill]}><AppText size="xs" weight="semibold" color={item.reviewStatus === 'resolved' ? '#027A48' : '#B45309'}>{String(item.reviewStatus || 'pending_review').replaceAll('_', ' ')}</AppText></View>
            </View>
            <AppText size="xs" color="secondary" style={styles.detailText}>{item.explanation}</AppText>
            {(item.documents || []).map((doc) => (
              <View key={doc.docId} style={styles.compareRow}>
                <View style={styles.flexOne}><AppText size="xs" weight="semibold" color="brand" numberOfLines={2}>{doc.docTitle}</AppText><AppText size="sm" color="primary">{doc.value || 'Not available'}</AppText>{doc.originalOcrValue && doc.originalOcrValue !== doc.value ? <AppText size="xs" color="muted">Original OCR: {doc.originalOcrValue}</AppText> : null}</View>
              </View>
            ))}
            {['resolved', 'ignored'].includes(item.reviewStatus) ? (
              <SecondaryButton title="Reopen for review" onPress={() => {
                const resolutionId = item.resolution?.id || item.resolution?._id;
                if (resolutionId) runAction(resolutionId, () => reopenConsistencyResolution(token, resolutionId, 'Reopened from the mobile app.'));
                else setError('This saved decision could not be reopened. Refresh the analysis and try again.');
              }} disabled={busyId === (item.resolution?.id || item.resolution?._id)} style={styles.cardAction} />
            ) : <PrimaryButton title="Resolve mismatch" onPress={() => openResolution(item)} style={styles.cardAction} />}
          </AppCard>
        )) : <EmptyPanel title={filter === 'pending' ? 'No pending mismatches' : 'No mismatches to show'} subtitle="Run analysis again after assigning documents to people." />}
      </ScrollView> : null}

      <Modal visible={Boolean(resolveTarget)} transparent animationType="slide" onRequestClose={() => setResolveTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}><AppText size="md" weight="bold" color="navy">Resolve {resolveTarget?.fieldLabel}</AppText><Pressable onPress={() => setResolveTarget(null)} accessibilityLabel="Close"><Ionicons name="close" size={22} color={theme.colors.secondaryText} /></Pressable></View>
            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <AppText size="xs" color="secondary">Choose how to record this difference. Original document values remain preserved.</AppText>
              {RESOLUTIONS.map(([id, label]) => <Chip key={id} label={label} active={resolutionType === id} onPress={() => setResolutionType(id)} />)}
              {resolutionType === 'different_people' ? (
                <View style={styles.personAssignments}>
                  <AppText size="xs" color="secondary">Choose who each document belongs to. The original documents stay unchanged.</AppText>
                  {(resolveTarget?.documents || []).map((doc) => {
                    const draft = differentPeopleAssignments[doc.docId] || { relation: 'unknown', personId: 'new' };
                    return (
                      <View key={doc.docId} style={styles.personAssignmentCard}>
                        <AppText size="xs" weight="bold" color="navy">{doc.docTitle}</AppText>
                        <View style={styles.identityRow}>
                          {RELATIONS.filter((item) => item.id !== 'unknown').map((relation) => <Chip key={relation.id} label={relation.label} active={draft.relation === relation.id} onPress={() => setDifferentPeopleAssignments((current) => ({ ...current, [doc.docId]: { relation: relation.id, personId: 'new' } }))} />)}
                        </View>
                        {['brother', 'sister', 'other'].includes(draft.relation) ? (
                          <View style={styles.identityRow}>
                            {people.filter((person) => person.relation === draft.relation).map((person) => <Chip key={person._id} label={person.label} active={draft.personId === person._id} onPress={() => setDifferentPeopleAssignments((current) => ({ ...current, [doc.docId]: { ...current[doc.docId], personId: person._id } }))} />)}
                            <Chip label="Add another person" active={draft.personId === 'new'} onPress={() => setDifferentPeopleAssignments((current) => ({ ...current, [doc.docId]: { ...current[doc.docId], personId: 'new' } }))} />
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : null}
              {resolutionType === 'incorrect_ocr_extraction' ? (
                <>
                  {(resolveTarget?.documents || []).map((doc) => <Chip key={doc.docId} label={doc.docTitle} active={correctionDocId === doc.docId} onPress={() => setCorrectionDocId(doc.docId)} />)}
                  <AppTextInput label="Corrected value" value={correctedValue} onChangeText={setCorrectedValue} />
                  <AppTextInput label="Correction reason" value={correctionReason} onChangeText={setCorrectionReason} />
                </>
              ) : null}
              <AppTextInput label="Notes (optional)" value={resolutionNotes} onChangeText={setResolutionNotes} multiline />
            </ScrollView>
            <View style={styles.actionRow}><SecondaryButton title="Cancel" onPress={() => setResolveTarget(null)} style={styles.smallButton} /><PrimaryButton title="Save decision" onPress={saveResolution} loading={Boolean(busyId)} style={styles.smallButton} /></View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

function EmptyPanel({ title, subtitle }) {
  return <View style={styles.emptyPanel}><Ionicons name="shield-checkmark-outline" size={25} color={theme.colors.secondaryText} /><AppText size="sm" weight="semibold" color="navy">{title}</AppText><AppText size="xs" color="secondary" align="center">{subtitle}</AppText></View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.border },
  headerText: { flex: 1 }, refreshButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.lightBlue },
  content: { paddingBottom: 150, gap: 12 }, metricsGrid: { gap: 8, paddingRight: 16 },
  metric: { width: 132, minHeight: 90, backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, padding: 10, gap: 4 },
  metricIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 8 }, sectionHint: { marginTop: -3 }, identityCard: { padding: 11, gap: 9 }, cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 9 }, docIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: theme.colors.lightBlue, alignItems: 'center', justifyContent: 'center' }, flexOne: { flex: 1, minWidth: 0 },
  assignToggle: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, paddingVertical: 7, backgroundColor: '#EEF3FF', borderRadius: 10 }, assignToggleActive: { backgroundColor: '#E3EBFF' },
  identityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, chip: { minHeight: 30, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.white }, chipActive: { backgroundColor: theme.colors.lightBlue, borderColor: '#AFC6FA' }, disabled: { opacity: 0.5 },
  filterRow: { gap: 7, paddingVertical: 2 }, resultCard: { padding: 13, gap: 8 }, rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, detailText: { lineHeight: 18 }, compareRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 8 }, statusPill: { borderWidth: 1, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 4 }, pendingPill: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }, resolvedPill: { backgroundColor: '#ECFDF3', borderColor: '#ABEFC6' }, cardAction: { marginTop: 2 },
  errorBox: { backgroundColor: theme.colors.errorLight, borderRadius: 9, padding: 10, marginBottom: 8 }, refreshing: { alignItems: 'center', marginBottom: 6 }, emptyPanel: { backgroundColor: theme.colors.white, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.colors.border, borderRadius: 14, minHeight: 130, alignItems: 'center', justifyContent: 'center', padding: 18, gap: 7 },
  loadErrorCard: { alignItems: 'center', gap: 10, marginTop: 20, padding: 18 }, retryButton: { alignSelf: 'stretch', marginTop: 4 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(7,26,66,0.45)' }, modalCard: { maxHeight: '88%', backgroundColor: theme.colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, gap: 12 }, modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, modalScroll: { maxHeight: 500 }, actionRow: { flexDirection: 'row', gap: 8, alignItems: 'center' }, smallButton: { flex: 1, height: 44 }, personAssignments: { gap: 8 }, personAssignmentCard: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 11, padding: 10, gap: 8 },
});
