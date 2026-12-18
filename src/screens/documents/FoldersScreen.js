import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  EmptyState,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  createFolder,
  deleteFolder,
  fetchDocumentsAndFolders,
  renameFolder,
} from '../../services/documentsService';
import { theme } from '../../theme';

export default function FoldersScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const initialDocs = route?.params?.documents || [];
  const initialFolders = route?.params?.folders || [];
  const onOpenDocument = route?.params?.onOpenDocument;

  const [folders, setFolders] = useState(initialFolders);
  const [documents, setDocuments] = useState(initialDocs);
  const [loading, setLoading] = useState(initialFolders.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [folderModalVisible, setFolderModalVisible] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [folderModalError, setFolderModalError] = useState('');
  const [savingFolder, setSavingFolder] = useState(false);

  const loadFolders = useCallback(
    async ({ silent = false } = {}) => {
      if (!token) return;
      if (!silent) setLoading(true);
      setError('');
      try {
        const data = await fetchDocumentsAndFolders(token);
        setFolders(data.folders);
        setDocuments(data.documents);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          await logout();
          return;
        }
        setError(err?.message || 'Could not load folders.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout]
  );

  useFocusEffect(
    useCallback(() => {
      loadFolders({ silent: folders.length > 0 });
    }, [loadFolders, folders.length])
  );

  const openCreateModal = () => {
    setEditingFolder(null);
    setFolderNameInput('');
    setFolderModalError('');
    setFolderModalVisible(true);
  };

  const openRenameModal = (folder) => {
    setEditingFolder(folder);
    setFolderNameInput(folder.name);
    setFolderModalError('');
    setFolderModalVisible(true);
  };

  const handleSaveFolder = async () => {
    if (savingFolder) return;
    const trimmed = folderNameInput.trim();
    if (!trimmed) {
      setFolderModalError('Please enter a folder name.');
      return;
    }
    setFolderModalError('');
    setSavingFolder(true);
    try {
      if (editingFolder) {
        await renameFolder(token, editingFolder.id, trimmed);
      } else {
        await createFolder(token, { name: trimmed, scope: 'personal' });
      }
      setFolderModalVisible(false);
      await loadFolders({ silent: true });
    } catch (err) {
      if (err?.status === 401) {
        setFolderModalVisible(false);
        await logout();
        return;
      }
      setFolderModalError(err?.message || 'Could not save folder.');
    } finally {
      setSavingFolder(false);
    }
  };

  const handleDeleteFolder = (folder) => {
    Alert.alert(
      'Delete Folder',
      `Deleting "${folder.name}" will also permanently delete all documents inside it. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFolder(token, folder.id);
              await loadFolders({ silent: true });
            } catch (err) {
              Alert.alert('Delete Failed', err?.message || 'Could not delete folder.');
            }
          },
        },
      ]
    );
  };

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadFolders({ silent: true });
            }}
            tintColor={theme.colors.primaryBlue}
          />
        ),
      }}
    >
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
            Folders
          </AppText>
          <AppText size="xs" color="secondary">
            Browse and organize your folders
          </AppText>
        </View>
        <Pressable
          onPress={() => navigation.navigate('FamilyGroup')}
          style={styles.familyButton}
          accessibilityRole="button"
          accessibilityLabel="Open Family Group"
        >
          <Ionicons name="people-outline" size={17} color={theme.colors.primaryBlue} />
          <AppText size="xs" weight="semibold" color="primary">Family</AppText>
        </Pressable>
        <Pressable
          onPress={openCreateModal}
          style={styles.addButton}
          accessibilityRole="button"
          accessibilityLabel="Add Folder"
        >
          <Ionicons name="add" size={18} color={theme.colors.white} />
          <AppText size="xs" weight="semibold" color="white">
            Add Folder
          </AppText>
        </Pressable>
      </View>

      {loading && folders.length === 0 ? (
        <LoadingIndicator message="Loading folders..." />
      ) : error && folders.length === 0 ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" color="error" style={styles.errorText}>
            {error}
          </AppText>
          <PrimaryButton title="Try Again" onPress={() => loadFolders()} />
        </AppCard>
      ) : folders.length === 0 ? (
        <EmptyState
          title="No folders yet"
          description="Create a folder to organize your documents."
          action={<PrimaryButton title="Create Folder" onPress={openCreateModal} />}
        />
      ) : (
        folders.map((folder) => {
          const folderDocs = documents.filter((d) => d.folderId === folder.id);
          const count = folderDocs.length || folder.fileCount || 0;
          return (
            <Pressable
              key={folder.id}
              onPress={() =>
                navigation.navigate('FolderContents', {
                  folder,
                  documents: folderDocs,
                  onOpenDocument,
                })
              }
            >
              <AppCard style={styles.folderCard}>
                <View style={styles.folderRow}>
                  <View style={styles.folderIcon}>
                    <Ionicons
                      name="folder-outline"
                      size={20}
                      color={theme.colors.primaryBlue}
                    />
                  </View>
                  <View style={styles.folderInfo}>
                    <AppText size="md" weight="semibold" color="primary">
                      {folder.name}
                    </AppText>
                    <AppText size="xs" color="secondary">
                      {count} {count === 1 ? 'document' : 'documents'}
                      {folder.fileLimit ? ` · Limit ${folder.fileLimit}` : ''}
                    </AppText>
                  </View>
                  <Pressable
                    onPress={() => openRenameModal(folder)}
                    hitSlop={8}
                    style={styles.iconAction}
                    accessibilityLabel={`Rename ${folder.name}`}
                  >
                    <Ionicons
                      name="create-outline"
                      size={18}
                      color={theme.colors.secondaryText}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleDeleteFolder(folder)}
                    hitSlop={8}
                    style={styles.iconAction}
                    accessibilityLabel={`Delete ${folder.name}`}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={theme.colors.error}
                    />
                  </Pressable>
                </View>
              </AppCard>
            </Pressable>
          );
        })
      )}

      <Modal
        visible={folderModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFolderModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setFolderModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
              {editingFolder ? 'Rename Folder' : 'New Folder'}
            </AppText>
            <AppTextInput
              label="Folder Name"
              value={folderNameInput}
              onChangeText={(text) => {
                setFolderNameInput(text);
                if (folderModalError) setFolderModalError('');
              }}
              placeholder="e.g. Vehicles & Insurance"
              error={folderModalError}
              autoFocus
            />
            <View style={styles.modalActions}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setFolderModalVisible(false)}
                style={styles.modalBtn}
              />
              <PrimaryButton
                title={editingFolder ? 'Save' : 'Create'}
                onPress={handleSaveFolder}
                loading={savingFolder}
                disabled={savingFolder}
                style={styles.modalBtn}
              />
            </View>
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
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.spacing.sm + 4,
    height: 38,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primaryBlue,
    justifyContent: 'center',
  },
  familyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.spacing.sm,
    height: 38,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
  },
  folderCard: {
    marginBottom: theme.spacing.sm,
  },
  folderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  folderIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderInfo: {
    flex: 1,
  },
  iconAction: {
    padding: 6,
  },
  errorCard: {
    padding: theme.spacing.lg,
    alignItems: 'center',
  },
  errorText: {
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 26, 66, 0.45)',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.lg,
  },
  modalTitle: {
    marginBottom: theme.spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  modalBtn: {
    flex: 1,
  },
});
