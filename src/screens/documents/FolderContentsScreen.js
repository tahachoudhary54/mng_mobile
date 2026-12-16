import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  EmptyState,
  PrimaryButton,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  fetchDocumentsAndFolders,
  subscribeDocumentsChanged,
} from '../../services/documentsService';
import { theme } from '../../theme';

export default function FolderContentsScreen({ navigation, route }) {
  const { token, logout } = useAuth();
  const { folder, documents: initialDocuments = [], onOpenDocument } = route.params;
  const [documents, setDocuments] = useState(initialDocuments);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    if (!token) return;
    setRefreshing(true);
    try {
      const data = await fetchDocumentsAndFolders(token);
      setDocuments(data.documents.filter((d) => d.folderId === folder.id));
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        await logout();
      }
    } finally {
      setRefreshing(false);
    }
  }, [token, folder.id, logout]);

  useEffect(() => {
    return subscribeDocumentsChanged((event) => {
      if (event?.type === 'deleted' && event?.id) {
        setDocuments((prev) => prev.filter((d) => d.id !== event.id));
      }
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      fetchDocumentsAndFolders(token)
        .then((data) => {
          setDocuments(data.documents.filter((d) => d.folderId === folder.id));
        })
        .catch(() => {});
    }, [token, folder.id])
  );

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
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
          <AppText size="lg" weight="bold" color="navy" numberOfLines={1}>
            {folder.name}
          </AppText>
          <AppText size="xs" color="secondary">
            {documents.length} {documents.length === 1 ? 'document' : 'documents'}
          </AppText>
        </View>
        <Pressable
          onPress={() =>
            navigation.navigate('DocumentUpload', { defaultFolderId: folder.id })
          }
          style={styles.uploadButton}
          accessibilityRole="button"
          accessibilityLabel="Upload to folder"
        >
          <Ionicons name="add" size={16} color={theme.colors.white} />
          <AppText size="xs" weight="semibold" color="white">
            Upload
          </AppText>
        </Pressable>
      </View>

      {documents.length === 0 ? (
        <EmptyState
          icon={
            <View style={styles.emptyIcon}>
              <Ionicons
                name="folder-open-outline"
                size={30}
                color={theme.colors.primaryBlue}
              />
            </View>
          }
          title="This folder is empty."
          description="Documents added to this folder will appear here."
          action={
            <PrimaryButton
              title="Add Document"
              onPress={() =>
                navigation.navigate('DocumentUpload', { defaultFolderId: folder.id })
              }
            />
          }
        />
      ) : (
        documents.map((doc) => (
          <Pressable
            key={doc.id}
            onPress={() => {
              if (onOpenDocument) {
                onOpenDocument(doc);
              } else {
                navigation.navigate('DocumentDetails', { document: doc });
              }
            }}
          >
            <AppCard style={styles.docCard}>
              <View style={styles.docRow}>
                {doc.fileType === 'IMAGE' && doc.fileUrl ? (
                  <Image
                    source={{ uri: doc.fileUrl }}
                    style={styles.docThumb}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.docIcon}>
                    <Ionicons
                      name={
                        doc.fileType === 'IMAGE'
                          ? 'image-outline'
                          : 'document-text-outline'
                      }
                      size={20}
                      color={theme.colors.primaryBlue}
                    />
                  </View>
                )}
                <View style={styles.docInfo}>
                  <AppText size="md" weight="semibold" color="primary" numberOfLines={1}>
                    {doc.name}
                  </AppText>
                  <AppText size="xs" color="secondary">
                    {doc.docType || doc.category}
                    {doc.expiryLabel ? ` · Expires ${doc.expiryLabel}` : ''}
                  </AppText>
                </View>
                <View style={styles.statusBadge}>
                  <AppText size="xs" weight="semibold" color="brand">
                    {doc.status}
                  </AppText>
                </View>
              </View>
            </AppCard>
          </Pressable>
        ))
      )}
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
  headerText: {
    flex: 1,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.spacing.sm + 2,
    height: 34,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primaryBlue,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docCard: {
    marginBottom: theme.spacing.sm,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  docIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docThumb: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  docInfo: {
    flex: 1,
  },
  statusBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
  },
});
