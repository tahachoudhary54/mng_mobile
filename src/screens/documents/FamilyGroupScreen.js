import React, { useCallback, useState } from 'react';
import { Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/apiClient';
import { fetchDocumentById } from '../../services/documentsService';
import { AppCard, AppText, LoadingIndicator, PrimaryButton, ScreenContainer, SecondaryButton } from '../../components';
import { theme } from '../../theme';

export default function FamilyGroupScreen({ navigation }) {
  const { token, logout, user } = useAuth();
  const [data, setData] = useState({ groups: [], premiumActive: false, memberLimit: 5 });
  const [groupId, setGroupId] = useState('');
  const [shared, setShared] = useState([]);
  const [ownedDocuments, setOwnedDocuments] = useState([]);
  const [protectedFolderIds, setProtectedFolderIds] = useState([]);
  const [shareDocumentId, setShareDocumentId] = useState('');
  const [documentSearch, setDocumentSearch] = useState('');
  const [documentPickerOpen, setDocumentPickerOpen] = useState(false);
  const [groupFolders, setGroupFolders] = useState([]);
  const [expiries, setExpiries] = useState([]);
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [email, setEmail] = useState('');
  const [folderName, setFolderName] = useState('');
  const [selectedDocumentMemberIds, setSelectedDocumentMemberIds] = useState([]);
  const [selectedFolderMemberIds, setSelectedFolderMemberIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      const result = await apiRequest('/api/family', { token });
      setData(result);
      const selected = result.groups?.find((item) => item.id === groupId && !item.invitation)
        || result.groups?.find((item) => item.isOwner)
        || result.groups?.find((item) => !item.invitation);
      setGroupId(selected?.id || '');
      if (selected) {
        const [docs, expiry, folders, ownDocs, ownFolders] = await Promise.all([
          apiRequest(`/api/family/groups/${selected.id}/documents`, { token }),
          apiRequest(`/api/family/groups/${selected.id}/expiries`, { token }),
          apiRequest(`/api/family/groups/${selected.id}/folders`, { token }),
          apiRequest('/api/documents', { token }),
          apiRequest('/api/folders', { token }),
        ]);
        setShared(docs.documents || []);
        setExpiries(expiry.documents || []);
        setGroupFolders(folders.folders || []);
        setOwnedDocuments((ownDocs.documents || []).filter((doc) => String(doc.status || '').toLowerCase() === 'active'));
        setProtectedFolderIds((ownFolders.folders || []).filter((folder) => folder.isProtected).map((folder) => String(folder.id || folder._id)));
      } else { setShared([]); setExpiries([]); setGroupFolders([]); setOwnedDocuments([]); setProtectedFolderIds([]); }
    } catch (err) {
      if (err?.status === 401) await logout();
      else setError(err?.message || 'Family Group could not be loaded.');
    } finally { setLoading(false); setRefreshing(false); }
  }, [token, groupId, logout]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const perform = async (request, message) => {
    try { const result = await request(); Alert.alert('Family Group', typeof message === 'function' ? message(result) : message); await load(); }
    catch (err) { Alert.alert('Could not complete', err?.message || 'Please try again.'); }
  };

  const openSharedPaper = async (doc) => {
    try {
      const document = await fetchDocumentById(token, doc.id || doc._id, doc.folder?.name || 'Shared document');
      navigation.navigate('DocumentDetails', { document: { ...document, sharedBy: doc.sharedBy } });
    } catch (err) {
      if (err?.status === 401) await logout();
      else Alert.alert('Unable to open paper', err?.message || 'This paper may no longer be shared with you.');
    }
  };

  const chosen = data.groups?.find((item) => item.id === groupId);
  const members = chosen?.members?.filter((member) => member.role !== 'owner') || [];
  const canManage = Boolean(chosen?.isOwner && chosen.canManage);
  const canShare = Boolean(chosen && (canManage || !chosen.isOwner));
  const currentUserId = String(user?.id || user?._id || '');
  const currentUserEmail = String(user?.email || '').trim().toLowerCase();
  const shareRecipients = chosen?.members?.filter((member) => chosen.isOwner
    ? member.role !== 'owner'
    : member.id !== currentUserId && String(member.email || '').trim().toLowerCase() !== currentUserEmail) || [];
  const shareableDocuments = ownedDocuments.filter((doc) => !protectedFolderIds.includes(String(doc.folderId || '')));
  const selectedShareDocument = shareableDocuments.find((doc) => String(doc._id || doc.id) === shareDocumentId);
  const matchingShareDocuments = shareableDocuments.filter((doc) => {
    const query = documentSearch.trim().toLowerCase();
    return !query || `${doc.title || ''} ${doc.docType || ''}`.toLowerCase().includes(query);
  });
  const invitations = data.groups?.filter((item) => item.invitation) || [];

  if (loading) return <ScreenContainer><LoadingIndicator message="Loading Family Group…" /></ScreenContainer>;

  return (
    <ScreenContainer scrollable edges={['top']} scrollProps={{ refreshControl: <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={theme.colors.primaryBlue} /> }}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.back} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={21} color={theme.colors.deepNavy} /></Pressable>
        <View style={styles.headerText}><AppText size="lg" weight="bold" color="navy">Family Group</AppText><AppText size="xs" color="secondary">Share only what you choose</AppText></View>
        <View style={styles.premium}><AppText size="xs" weight="bold" color="primary">{chosen && !chosen.isOwner ? 'MEMBER' : data.premiumActive ? 'PREMIUM' : 'FREE PLAN'}</AppText></View>
      </View>
      {!!error && <AppCard style={styles.notice}><AppText color="error">{error}</AppText></AppCard>}
      {invitations.map((invitation) => <AppCard key={invitation.id} style={styles.card}>
        <AppText weight="bold" color="navy">Invitation to {invitation.invitation.groupName}</AppText>
        <AppText size="sm" color="secondary" style={styles.subline}>From {invitation.invitation.owner?.name || invitation.invitation.owner?.email || 'a MngWell member'}</AppText>
        <View style={styles.row}><SecondaryButton title="Decline" onPress={() => perform(() => apiRequest(`/api/family/invitations/${invitation.id}/respond`, { method: 'POST', token, body: { accepted: false } }), 'Invitation declined.')} /><PrimaryButton title="Accept" onPress={() => perform(() => apiRequest(`/api/family/invitations/${invitation.id}/respond`, { method: 'POST', token, body: { accepted: true } }), 'You joined the family group.')} /></View>
      </AppCard>)}
      {!data.groups?.some((item) => item.isOwner) && data.premiumActive && <AppCard style={styles.card}>
        <AppText size="md" weight="bold" color="navy">Create a family group</AppText>
        <AppText size="sm" color="secondary" style={styles.subline}>Invite verified MngWell accounts. People join only after accepting.</AppText>
        <TextInput value={name} onChangeText={setName} placeholder="Family group name" style={styles.input} maxLength={80} />
        <PrimaryButton title="Create group" onPress={() => perform(() => apiRequest('/api/family/groups', { method: 'POST', token, body: { name } }), 'Family group created.')} disabled={!name.trim()} style={styles.formPrimaryButton} />
      </AppCard>}
      {!data.premiumActive && !data.groups?.some((item) => !item.invitation) && <AppCard style={styles.card}>
        <AppText size="md" weight="bold" color="navy">Family Group is a Premium feature</AppText>
        <AppText size="sm" color="secondary" style={styles.subline}>You can still accept a family invitation here. Upgrade to create and manage your own group.</AppText>
        <PrimaryButton title="View plans" onPress={() => navigation.getParent()?.navigate('Profile', { screen: 'Plans' })} />
      </AppCard>}
      {data.groups?.filter((item) => !item.invitation).length > 1 && <View style={styles.groupChoices}>{data.groups.filter((item) => !item.invitation).map((item) => <Pressable key={item.id} onPress={() => { setGroupId(item.id); setShareDocumentId(''); setSelectedDocumentMemberIds([]); setSelectedFolderMemberIds([]); }} style={[styles.groupChoice, item.id === groupId && styles.groupChoiceActive]}><AppText size="xs" weight="semibold" color={item.id === groupId ? 'white' : 'navy'}>{item.name}</AppText></Pressable>)}</View>}
      {chosen && <>
        {chosen.isOwner && chosen.readOnly && <AppCard style={styles.notice}><AppText size="sm" color="secondary">Premium is inactive. Group data is preserved and management is read-only until renewal.</AppText></AppCard>}
        <AppCard style={styles.card}>
          <View style={styles.groupTitleRow}>
            <View style={styles.groupIdentity}>
              <AppText size="xs" weight="semibold" color="secondary">Group name</AppText>
              <AppText size="md" weight="bold" color="navy" numberOfLines={2}>{chosen.name}</AppText>
              <AppText size="xs" color="secondary">{chosen.members?.length || 0} of {chosen.memberLimit} people</AppText>
            </View>
            <View style={styles.peopleBadge}><Ionicons name="people-outline" size={19} color={theme.colors.primaryBlue} /></View>
          </View>
          {canManage && <View style={styles.groupActions}>
            <Pressable onPress={() => { setName(chosen.name); setRenaming(true); }} style={styles.actionChip} accessibilityRole="button">
              <Ionicons name="create-outline" size={16} color={theme.colors.primaryBlue} /><AppText size="xs" weight="semibold" color="primary">Rename</AppText>
            </Pressable>
            <Pressable onPress={() => Alert.alert('Delete family group?', 'The group, shared folders, and documents stored in those family folders will be permanently deleted. Personal papers shared with the group will stay in their owners’ accounts.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete group', style: 'destructive', onPress: () => perform(() => apiRequest(`/api/family/groups/${chosen.id}`, { method: 'DELETE', token }), 'Family group deleted.') }])} style={[styles.actionChip, styles.deleteChip]} accessibilityRole="button">
              <Ionicons name="trash-outline" size={15} color="#B42318" /><AppText size="xs" weight="semibold" color="error">Delete</AppText>
            </Pressable>
          </View>}
          {renaming && <><TextInput value={name} onChangeText={setName} placeholder="Family group name" maxLength={80} style={styles.input} /><View style={styles.row}><SecondaryButton title="Cancel" onPress={() => { setRenaming(false); setName(''); }} /><PrimaryButton title="Save name" onPress={() => perform(async () => { await apiRequest(`/api/family/groups/${chosen.id}`, { method: 'PATCH', token, body: { name } }); setRenaming(false); setName(''); }, 'Family group renamed.')} disabled={!name.trim()} /></View></>}
          {chosen.members?.map((member) => <View key={member.id} style={styles.member}>
            <View style={styles.memberInfo}><AppText size="sm" weight="semibold" color="navy" numberOfLines={1}>{member.email}</AppText><AppText size="xs" color="secondary">{member.role === 'owner' ? 'Group owner' : 'Accepted member'}</AppText></View>
            {canManage && member.role !== 'owner' && <Pressable onPress={() => perform(() => apiRequest(`/api/family/groups/${chosen.id}/members/${member.id}`, { method: 'DELETE', token }), 'Member access removed.')} style={styles.removeButton}><AppText size="xs" weight="semibold" color="error">Remove</AppText></Pressable>}
          </View>)}
          {canManage && <View style={styles.inviteBlock}>
            <AppText size="sm" weight="semibold" color="navy">Invite a verified account</AppText>
            <View style={styles.inviteRow}>
              <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="Email address" style={[styles.input, styles.inviteInput]} />
              <PrimaryButton title="Invite" onPress={() => perform(async () => { const result = await apiRequest(`/api/family/groups/${chosen.id}/invitations`, { method: 'POST', token, body: { email } }); setEmail(''); return result; }, (result) => result.emailSent ? 'Invitation created and emailed. The recipient can also accept it from Notifications.' : result.emailConfigured ? 'Invitation created and available in Notifications. Email delivery failed; check the email service logs.' : 'Invitation created and available in Notifications. Email delivery is not configured on the backend.')} disabled={!email.trim()} style={styles.compactPrimaryButton} />
            </View>
            {chosen.pendingInvitations?.map((invite) => <View key={invite.id} style={styles.pendingInvite}>
              <View style={styles.memberInfo}><AppText size="xs" weight="semibold" color="navy" numberOfLines={1}>{invite.email}</AppText><AppText size="xs" color="secondary">Invitation pending</AppText></View>
              <View style={styles.folderActions}>
                <Pressable onPress={() => perform(() => apiRequest(`/api/family/groups/${chosen.id}/invitations`, { method: 'POST', token, body: { email: invite.email } }), (result) => result.emailSent ? 'Invitation email resent.' : result.emailConfigured ? 'Invitation is still available in Notifications, but email delivery failed.' : 'Invitation remains available in Notifications; email delivery is not configured on the backend.')}><AppText size="xs" weight="semibold" color="primary">Resend</AppText></Pressable>
                <Pressable onPress={() => perform(() => apiRequest(`/api/family/groups/${chosen.id}/members/${invite.id}`, { method: 'DELETE', token }), 'Invitation cancelled.')}><AppText size="xs" weight="semibold" color="error">Cancel</AppText></Pressable>
              </View>
            </View>)}
          </View>}
        </AppCard>
        {canShare && <AppCard style={styles.card}>
          <AppText size="md" weight="bold" color="navy">Share an existing paper</AppText>
          <AppText size="xs" color="secondary" style={styles.subline}>Your paper stays in its current folder. Protected folders cannot be shared.</AppText>
          {shareableDocuments.length ? <>
            <Pressable onPress={() => { setDocumentSearch(''); setDocumentPickerOpen(true); }} style={styles.documentPickerButton} accessibilityRole="button" accessibilityLabel="Choose a paper to share">
              <View style={styles.documentPickerIcon}><Ionicons name="document-text-outline" size={19} color={theme.colors.primaryBlue} /></View>
              <View style={styles.documentPickerCopy}>
                <AppText size="xs" color="secondary">{selectedShareDocument ? 'Selected paper' : `Choose from ${shareableDocuments.length} papers`}</AppText>
                <AppText size="sm" weight="semibold" color={selectedShareDocument ? 'navy' : 'primary'} numberOfLines={1}>{selectedShareDocument?.title || 'Select a paper'}</AppText>
              </View>
              <Ionicons name="chevron-down" size={18} color={theme.colors.secondaryText} />
            </Pressable>
          </> : <View style={styles.noShareableDocuments}>
            <Ionicons name="information-circle-outline" size={19} color={theme.colors.secondaryText} />
            <AppText size="xs" color="secondary" style={styles.checkLabel}>{ownedDocuments.length ? 'All active papers are in protected folders. Move one to an unprotected folder to share it.' : 'No active papers are available to share yet.'}</AppText>
          </View>}
          {shareRecipients.map((member) => { const checked = selectedDocumentMemberIds.includes(member.id); return <Pressable key={member.id} onPress={() => setSelectedDocumentMemberIds((prev) => checked ? prev.filter((id) => id !== member.id) : [...prev, member.id])} style={styles.checkRow}><Ionicons name={checked ? 'checkbox' : 'square-outline'} size={21} color={theme.colors.primaryBlue} /><AppText size="sm" color="navy" numberOfLines={1} style={styles.checkLabel}>{member.email}{member.role === 'owner' ? ' · owner' : ''}</AppText></Pressable>; })}
          <AppText size="xs" color="secondary">Choose one paper, then select who can see it.</AppText>
          <PrimaryButton title="Share selected paper" onPress={() => perform(async () => { await apiRequest(`/api/family/groups/${chosen.id}/documents/${shareDocumentId}/share`, { method: 'POST', token, body: { memberIds: selectedDocumentMemberIds } }); setShareDocumentId(''); setSelectedDocumentMemberIds([]); }, 'Paper shared with selected members.')} disabled={!shareDocumentId || !selectedDocumentMemberIds.length} style={styles.formPrimaryButton} />
        </AppCard>}
        {canManage && <AppCard style={styles.card}>
          <AppText size="md" weight="bold" color="navy">Create shared folder</AppText><AppText size="xs" color="secondary" style={styles.subline}>Select the accepted members who can access the folder.</AppText>
          <TextInput value={folderName} onChangeText={setFolderName} placeholder="Folder name" style={styles.input} />
          {members.map((member) => { const checked = selectedFolderMemberIds.includes(member.id); return <Pressable key={member.id} onPress={() => setSelectedFolderMemberIds((prev) => checked ? prev.filter((id) => id !== member.id) : [...prev, member.id])} style={styles.checkRow}><Ionicons name={checked ? 'checkbox' : 'square-outline'} size={21} color={theme.colors.primaryBlue} /><AppText size="sm" color="navy" numberOfLines={1} style={styles.checkLabel}>{member.email}</AppText></Pressable>; })}
          <AppText size="xs" color="secondary">Select at least one accepted member to enable sharing.</AppText>
          <PrimaryButton title="Create shared folder" onPress={() => perform(async () => { await apiRequest(`/api/family/groups/${chosen.id}/folders`, { method: 'POST', token, body: { name: folderName, memberIds: selectedFolderMemberIds } }); setFolderName(''); setSelectedFolderMemberIds([]); }, 'Shared family folder created.')} disabled={!folderName.trim() || !selectedFolderMemberIds.length} style={styles.formPrimaryButton} />
        </AppCard>}
        <AppCard style={styles.card}><AppText size="md" weight="bold" color="navy">Shared folders</AppText>{groupFolders.length ? groupFolders.map((folder) => <View key={`${folder.id}-${(folder.memberIds || []).join(',')}`} style={styles.folderAccess}><View style={[styles.member, styles.folderHeading]}><AppText size="sm" weight="semibold" color="navy">{folder.name}</AppText><View style={styles.folderActions}><Ionicons name="folder-outline" size={18} color={theme.colors.primaryBlue} />{canManage && <Pressable accessibilityRole="button" onPress={() => Alert.alert('Delete family folder?', `“${folder.name}” and all documents stored in it will be permanently deleted.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete folder', style: 'destructive', onPress: () => perform(() => apiRequest(`/api/family/groups/${chosen.id}/folders/${folder.id}`, { method: 'DELETE', token }), 'Family folder and its documents deleted.') }])}><AppText size="xs" color="error">Delete</AppText></Pressable>}</View></View>{canManage && <FamilyFolderAccess folder={folder} members={members} token={token} groupId={chosen.id} onSaved={load} />}</View>) : <AppText size="sm" color="secondary" style={styles.subline}>No shared folders yet.</AppText>}</AppCard>
        <AppCard style={styles.card}><View style={styles.cardTitle}><AppText size="md" weight="bold" color="navy">Shared papers</AppText><Pressable onPress={() => { setRefreshing(true); load(); }} accessibilityRole="button" accessibilityLabel="Refresh shared papers"><Ionicons name="refresh" size={19} color={theme.colors.primaryBlue} /></Pressable></View>{shared.length ? shared.map((doc) => <View key={doc.id || doc._id} style={styles.member}><Pressable onPress={() => openSharedPaper(doc)} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`View ${doc.title}`}><AppText size="sm" weight="semibold" color="navy">{doc.title}</AppText><AppText size="xs" color="secondary">{doc.folder?.name || 'Shared paper'} · Shared by {doc.sharedBy || 'a family member'}</AppText></Pressable>{doc.canRevokeShare ? <Pressable onPress={() => perform(() => apiRequest(`/api/family/groups/${chosen.id}/documents/${doc.id || doc._id}/share`, { method: 'DELETE', token }), 'Paper access revoked.')}><AppText size="xs" color="error">Revoke</AppText></Pressable> : <Ionicons name="shield-checkmark-outline" size={18} color={theme.colors.primaryBlue} />}</View>) : <AppText size="sm" color="secondary" style={styles.subline}>No papers are shared with this group yet.</AppText>}</AppCard>
        <AppCard style={styles.card}><AppText size="md" weight="bold" color="navy">Family expiry overview</AppText>{expiries.length ? expiries.map((item) => <View key={item.id} style={styles.member}><View style={{ flex: 1 }}><AppText size="sm" weight="semibold" color="navy">{item.name}</AppText><AppText size="xs" color="secondary">{item.ownerName} · {item.expiryDate}</AppText></View><AppText size="xs" weight="semibold" color={item.status === 'Expired' ? 'error' : 'primary'}>{item.status}</AppText></View>) : <AppText size="sm" color="secondary" style={styles.subline}>No shared papers have expiry dates.</AppText>}</AppCard>
      </>}
      <Modal visible={documentPickerOpen} transparent animationType="slide" onRequestClose={() => setDocumentPickerOpen(false)}>
        <View style={styles.pickerModal}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDocumentPickerOpen(false)} accessibilityLabel="Close paper picker" />
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <View style={styles.pickerHeadingText}>
                <AppText size="md" weight="bold" color="navy">Choose a paper</AppText>
                <AppText size="xs" color="secondary">{shareableDocuments.length} shareable {shareableDocuments.length === 1 ? 'paper' : 'papers'}</AppText>
              </View>
              <Pressable onPress={() => setDocumentPickerOpen(false)} style={styles.pickerClose} accessibilityRole="button" accessibilityLabel="Close paper picker">
                <Ionicons name="close" size={21} color={theme.colors.deepNavy} />
              </Pressable>
            </View>
            <View style={styles.pickerSearch}>
              <Ionicons name="search-outline" size={18} color={theme.colors.secondaryText} />
              <TextInput value={documentSearch} onChangeText={setDocumentSearch} placeholder="Search papers" placeholderTextColor={theme.colors.mutedText} style={styles.pickerSearchInput} autoCorrect={false} />
              {documentSearch ? <Pressable onPress={() => setDocumentSearch('')} accessibilityRole="button" accessibilityLabel="Clear search"><Ionicons name="close-circle" size={18} color={theme.colors.secondaryText} /></Pressable> : null}
            </View>
            <ScrollView style={styles.pickerList} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {matchingShareDocuments.length ? matchingShareDocuments.map((doc) => {
                const id = String(doc._id || doc.id);
                const selected = shareDocumentId === id;
                return <Pressable key={id} onPress={() => { setShareDocumentId(id); setDocumentPickerOpen(false); }} style={[styles.documentOption, selected && styles.documentOptionSelected]} accessibilityRole="button" accessibilityState={{ selected }}>
                  <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={21} color={theme.colors.primaryBlue} />
                  <View style={styles.documentOptionCopy}>
                    <AppText size="sm" weight="semibold" color="navy" numberOfLines={1}>{doc.title || 'Untitled paper'}</AppText>
                    <AppText size="xs" color="secondary" numberOfLines={1}>{doc.docType || 'Document'}{doc.expiryDate ? ` · Expires ${String(doc.expiryDate).slice(0, 10)}` : ''}</AppText>
                  </View>
                </Pressable>;
              }) : <View style={styles.pickerEmpty}><AppText size="sm" color="secondary" align="center">No papers match “{documentSearch}”.</AppText></View>}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  back: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.white },
  headerText: { flex: 1 },
  premium: { borderRadius: 99, backgroundColor: '#EEF3FF', paddingHorizontal: 10, paddingVertical: 6 },
  card: { marginBottom: 14, gap: 12, padding: 16 },
  notice: { marginBottom: 14, borderColor: '#F6D99A', backgroundColor: '#FFFBEB' },
  subline: { marginTop: 3 },
  input: { minHeight: 48, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 13, backgroundColor: theme.colors.white, color: theme.colors.deepNavy, marginTop: 5 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  cardTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderColor: theme.colors.border, paddingVertical: 11 },
  checkRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 7 },
  checkLabel: { flex: 1 },
  selectedRow: { backgroundColor: '#EEF3FF', borderRadius: 10, paddingHorizontal: 8 },
  groupChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  groupChoice: { borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.white, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18 },
  groupChoiceActive: { backgroundColor: theme.colors.primaryBlue, borderColor: theme.colors.primaryBlue },
  groupTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  groupIdentity: { flex: 1, minWidth: 0, gap: 3 },
  peopleBadge: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#EEF3FF' },
  groupActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 12, borderTopWidth: 1, borderColor: theme.colors.border },
  actionChip: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#EEF3FF' },
  deleteChip: { backgroundColor: '#FEF2F2' },
  memberInfo: { flex: 1, minWidth: 0 },
  removeButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, backgroundColor: '#FEF2F2' },
  inviteBlock: { gap: 7, paddingTop: 12, marginTop: 2, borderTopWidth: 1, borderColor: theme.colors.border },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inviteInput: { flex: 1, minWidth: 0, marginTop: 0 },
  compactPrimaryButton: { height: 48, minWidth: 94, paddingHorizontal: 14, borderRadius: 12 },
  formPrimaryButton: { height: 48, borderRadius: 12 },
  documentPickerButton: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12, borderWidth: 1, borderColor: '#C7D8FE', borderRadius: 13, backgroundColor: '#F8FAFF' },
  documentPickerIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#EAF0FF' },
  documentPickerCopy: { flex: 1, minWidth: 0, gap: 2 },
  noShareableDocuments: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 9, padding: 11, borderRadius: 12, backgroundColor: '#F7F9FC' },
  pickerModal: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(7, 26, 66, 0.42)' },
  pickerSheet: { height: '78%', maxHeight: 660, minHeight: 320, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 16, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: theme.colors.background },
  pickerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 },
  pickerHeadingText: { flex: 1, gap: 3 },
  pickerClose: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: theme.colors.white },
  pickerSearch: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, marginBottom: 8, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, backgroundColor: theme.colors.white },
  pickerSearchInput: { flex: 1, minWidth: 0, minHeight: 44, color: theme.colors.deepNavy },
  pickerList: { flex: 1 },
  documentOption: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: theme.colors.border },
  documentOptionSelected: { borderRadius: 11, backgroundColor: '#EAF0FF', borderBottomColor: 'transparent' },
  documentOptionCopy: { flex: 1, minWidth: 0, gap: 3 },
  pickerEmpty: { paddingVertical: 30, paddingHorizontal: 18 },
  pendingInvite: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, borderColor: theme.colors.border },
  folderAccess: { borderTopWidth: 1, borderColor: theme.colors.border, paddingTop: 8, marginTop: 4 },
  folderHeading: { justifyContent: 'space-between' },
  folderActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  accessEditor: { gap: 4, paddingBottom: 8 },
});

function FamilyFolderAccess({ folder, members, token, groupId, onSaved }) {
  const [memberIds, setMemberIds] = useState(folder.memberIds || []);
  const [saving, setSaving] = useState(false);
  const toggle = (id) => setMemberIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const save = async () => {
    if (saving || folder.protected) return;
    setSaving(true);
    try {
      await apiRequest(`/api/family/groups/${groupId}/folders/${folder.id}/access`, { method: 'PATCH', token, body: { memberIds } });
      Alert.alert('Family Group', 'Folder access updated.');
      await onSaved();
    } catch (err) { Alert.alert('Could not update access', err?.message || 'Please try again.'); }
    finally { setSaving(false); }
  };
  if (folder.protected) return <AppText size="xs" color="secondary">Protected — members cannot open this folder.</AppText>;
  return <View style={styles.accessEditor}>
    {members.map((member) => { const checked = memberIds.includes(member.id); return <Pressable key={member.id} onPress={() => toggle(member.id)} style={styles.checkRow}><Ionicons name={checked ? 'checkbox' : 'square-outline'} size={20} color={theme.colors.primaryBlue} /><AppText size="xs" color="navy">{member.email}</AppText></Pressable>; })}
    <SecondaryButton title={memberIds.length ? 'Save folder access' : 'Revoke folder access'} onPress={save} loading={saving} disabled={saving} />
  </View>;
}
