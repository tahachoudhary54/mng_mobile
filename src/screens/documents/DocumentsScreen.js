import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  UIManager,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  EmptyState,
  FadeSlideIn,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import FolderCard from '../../components/documents/FolderCard';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_SORT_OPTIONS,
  DOCUMENT_STATUSES,
} from '../../constants/documentsConfig';
import { useAuth } from '../../context/AuthContext';
import {
  createFolder,
  deleteFolder,
  fetchDocumentsAndFolders,
  renameFolder,
  subscribeDocumentsChanged,
} from '../../services/documentsService';
import { theme } from '../../theme';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const STATUS_BADGE_STYLES = {
  Expired: { bg: '#FEF2F2', text: '#DC2626' },
  'Expiring Soon': { bg: '#FFFBEB', text: '#D97706' },
  Archived: { bg: '#F1F5F9', text: '#64748B' },
  Active: { bg: '#EEF3FF', text: '#1557E8' },
};

export default function DocumentsScreen({ navigation }) {
  const { token, logout } = useAuth();
  const { width } = useWindowDimensions();

  const [documents, setDocuments] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'expiry' | 'name'
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  // Folder modals state
  const [folderModalVisible, setFolderModalVisible] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [folderModalError, setFolderModalError] = useState('');
  const [savingFolder, setSavingFolder] = useState(false);
  const [actionFolder, setActionFolder] = useState(null);

  const inFlightRef = useRef(false);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim().toLowerCase());
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (!token) {
        setDocuments([]);
        setFolders([]);
        setLoading(false);
        return;
      }
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      if (!silent) setLoading(true);
      setError('');
      try {
        const data = await fetchDocumentsAndFolders(token);
        setDocuments(data.documents);
        setFolders(data.folders);
        hasLoadedRef.current = true;
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          await logout();
          return;
        }
        setError(err?.message || 'Could not load documents. Please try again.');
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout]
  );

  useEffect(() => {
    return subscribeDocumentsChanged((event) => {
      if (event?.type === 'deleted' && event?.id) {
        setDocuments((prev) => prev.filter((d) => d.id !== event.id));
      }
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData({ silent: hasLoadedRef.current });
    }, [loadData])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadData({ silent: true });
  };

  const toggleViewMode = (mode) => {
    if (mode === viewMode) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setViewMode(mode);
  };

  const docsByFolder = useMemo(() => {
    const map = new Map();
    for (const doc of documents) {
      if (!doc.folderId) continue;
      if (!map.has(doc.folderId)) map.set(doc.folderId, []);
      map.get(doc.folderId).push(doc);
    }
    return map;
  }, [documents]);

  const filteredFolders = useMemo(() => {
    const list = folders.filter(
      (f) => !debouncedQuery || f.name.toLowerCase().includes(debouncedQuery)
    );
    return [...list].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }, [folders, debouncedQuery, sortBy]);

  const searchSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { folders: [], docs: [] };
    return {
      folders: folders
        .filter((f) => f.name.toLowerCase().includes(q))
        .slice(0, 3),
      docs: documents
        .filter((doc) => doc.searchableText.includes(q))
        .slice(0, 4),
    };
  }, [folders, documents, searchQuery]);

  const filteredDocuments = useMemo(() => {
    const list = documents.filter((doc) => {
      const matchesSearch =
        !debouncedQuery || doc.searchableText.includes(debouncedQuery);
      const matchesCategory =
        selectedCategory === 'All' || doc.category === selectedCategory;
      const matchesStatus =
        selectedStatus === 'All' || doc.status === selectedStatus;
      return matchesSearch && matchesCategory && matchesStatus;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'expiry') {
        if (!a.expiryDate && !b.expiryDate) return 0;
        if (!a.expiryDate) return 1;
        if (!b.expiryDate) return -1;
        return a.expiryDate.localeCompare(b.expiryDate);
      }
      return (b.addedDate || '').localeCompare(a.addedDate || '');
    });
  }, [documents, debouncedQuery, selectedCategory, selectedStatus, sortBy]);

  const handleUpdateDocument = (updatedDoc) => {
    setDocuments((prev) =>
      prev.map((doc) => (doc.id === updatedDoc.id ? updatedDoc : doc))
    );
  };

  const handleDeleteDocument = (docId) => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== docId));
  };

  const openDetails = useCallback(
    (doc) => {
      navigation.navigate('DocumentDetails', {
        document: doc,
        onUpdate: handleUpdateDocument,
        onDelete: handleDeleteDocument,
      });
    },
    [navigation]
  );

  const openFolder = useCallback(
    (folder) => {
      const folderDocs = docsByFolder.get(folder.id) || [];
      navigation.navigate('FolderContents', {
        folder,
        documents: folderDocs,
        onOpenDocument: openDetails,
      });
    },
    [docsByFolder, navigation, openDetails]
  );

  const openCreateFolderModal = () => {
    setEditingFolder(null);
    setFolderNameInput('');
    setFolderModalError('');
    setFolderModalVisible(true);
  };

  const openRenameFolderModal = (folder) => {
    setActionFolder(null);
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
      await loadData({ silent: true });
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

  const confirmDeleteFolder = (folder) => {
    setActionFolder(null);
    Alert.alert(
      'Delete Folder',
      `Delete "${folder.name}"? Documents stored inside this folder will also be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFolder(token, folder.id);
              await loadData({ silent: true });
            } catch (err) {
              Alert.alert(
                'Could not delete folder',
                err?.message || 'Please try again.'
              );
            }
          },
        },
      ]
    );
  };

  const columns = width >= 1024 ? 4 : width >= 700 ? 3 : 2;
  const horizontalPad = theme.layout.screenPadding * 2;
  const gridGap = 12;
  const cardWidth = Math.floor(
    (width - horizontalPad - gridGap * (columns - 1)) / columns
  );

  const hasActiveFilters =
    selectedCategory !== 'All' || selectedStatus !== 'All' || sortBy !== 'recent';
  const totalSuggestions =
    searchSuggestions.folders.length + searchSuggestions.docs.length;

  if (loading && documents.length === 0 && folders.length === 0) {
    return (
      <ScreenContainer edges={['top']}>
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading your documents..." />
        </View>
      </ScreenContainer>
    );
  }

  if (error && documents.length === 0 && folders.length === 0) {
    return (
      <ScreenContainer edges={['top']}>
        <View style={styles.centerState}>
          <AppCard style={styles.errorCard}>
            <Ionicons
              name="cloud-offline-outline"
              size={30}
              color={theme.colors.error}
              style={styles.errorIcon}
            />
            <AppText size="lg" weight="bold" color="navy" style={styles.errorTitle}>
              Unable to load documents
            </AppText>
            <AppText size="sm" color="secondary" style={styles.errorText}>
              {error}
            </AppText>
            <PrimaryButton title="Try Again" onPress={() => loadData()} />
          </AppCard>
        </View>
      </ScreenContainer>
    );
  }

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
      {/* 1. Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleWrap}>
          <AppText size="xxl" weight="bold" color="navy" style={styles.pageTitle}>
            My Documents
          </AppText>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() =>
              toggleViewMode(viewMode === 'grid' ? 'list' : 'grid')
            }
            style={styles.headerIconBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={
              viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'
            }
          >
            <Ionicons
              name={viewMode === 'grid' ? 'list-outline' : 'grid-outline'}
              size={20}
              color={theme.colors.deepNavy}
            />
          </Pressable>

          <Pressable
            onPress={() => setFilterModalVisible(true)}
            style={[
              styles.headerIconBtn,
              hasActiveFilters && styles.headerIconBtnActive,
            ]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Sort and filter"
          >
            <Ionicons
              name="options-outline"
              size={20}
              color={
                hasActiveFilters
                  ? theme.colors.primaryBlue
                  : theme.colors.deepNavy
              }
            />
            {hasActiveFilters ? <View style={styles.activeDot} /> : null}
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('DocumentUpload')}
            style={styles.uploadButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Upload Document"
          >
            <Ionicons name="add" size={20} color={theme.colors.white} />
          </Pressable>
        </View>
      </View>

      {/* 2. Search Bar + Floating Suggestions */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBar,
            searchFocused && styles.searchBarFocused,
          ]}
        >
          <Ionicons
            name="search-outline"
            size={18}
            color={theme.colors.mutedText}
            style={styles.searchIcon}
          />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Search folders & documents..."
            placeholderTextColor={theme.colors.mutedText}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setSearchFocused(false);
              }}
              hitSlop={8}
              accessibilityLabel="Clear search"
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={theme.colors.secondaryText}
              />
            </Pressable>
          ) : null}
        </View>

        {searchFocused && searchQuery.trim().length > 0 ? (
          <View style={styles.suggestionsCard}>
            <View style={styles.suggestionsHeader}>
              <AppText size="xs" weight="semibold" color="secondary">
                Search Results
              </AppText>
              <AppText size="xs" color="muted">
                {totalSuggestions} found
              </AppText>
            </View>
            {totalSuggestions === 0 ? (
              <View style={styles.suggestionEmpty}>
                <AppText size="xs" color="secondary">
                  No matching folders or documents found.
                </AppText>
              </View>
            ) : (
              <>
                {searchSuggestions.folders.map((folder) => (
                  <Pressable
                    key={`f-${folder.id}`}
                    onPress={() => {
                      setSearchFocused(false);
                      openFolder(folder);
                    }}
                    style={({ pressed }) => [
                      styles.suggestionRow,
                      styles.suggestionDivider,
                      pressed && styles.suggestionRowPressed,
                    ]}
                  >
                    <View style={styles.suggestionIcon}>
                      <Ionicons
                        name="folder-outline"
                        size={18}
                        color={theme.colors.primaryBlue}
                      />
                    </View>
                    <View style={styles.suggestionInfo}>
                      <AppText size="sm" weight="semibold" color="navy" numberOfLines={1}>
                        {folder.name}
                      </AppText>
                      <AppText size="xs" color="secondary">
                        Folder · {(docsByFolder.get(folder.id) || []).length} items
                      </AppText>
                    </View>
                  </Pressable>
                ))}
                {searchSuggestions.docs.map((item, idx) => (
                  <Pressable
                    key={`d-${item.id}`}
                    onPress={() => {
                      setSearchFocused(false);
                      openDetails(item);
                    }}
                    style={({ pressed }) => [
                      styles.suggestionRow,
                      idx < searchSuggestions.docs.length - 1 &&
                        styles.suggestionDivider,
                      pressed && styles.suggestionRowPressed,
                    ]}
                  >
                    {item.fileType === 'IMAGE' && item.fileUrl ? (
                      <Image
                        source={{ uri: item.fileUrl }}
                        style={styles.suggestionThumb}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.suggestionIcon}>
                        <Ionicons
                          name={
                            item.fileType === 'IMAGE'
                              ? 'image-outline'
                              : 'document-text-outline'
                          }
                          size={18}
                          color={theme.colors.primaryBlue}
                        />
                      </View>
                    )}
                    <View style={styles.suggestionInfo}>
                      <AppText size="sm" weight="semibold" color="navy" numberOfLines={1}>
                        {item.name}
                      </AppText>
                      <AppText size="xs" color="secondary" numberOfLines={1}>
                        {item.docType} · {item.folderName}
                      </AppText>
                    </View>
                    <AppText size="xs" weight="medium" color="brand">
                      {item.status}
                    </AppText>
                  </Pressable>
                ))}
              </>
            )}
          </View>
        ) : null}
      </View>

      {/* 3. Create New Folder Action */}
      <Pressable
        onPress={openCreateFolderModal}
        style={({ pressed }) => [
          styles.createFolderBtn,
          pressed && styles.createFolderBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Create New folder"
      >
        <View style={styles.createFolderIconBadge}>
          <Ionicons name="add" size={15} color={theme.colors.white} />
        </View>
        <AppText size="sm" weight="bold" color="brand">
          Create New Folder
        </AppText>
      </Pressable>

      <Pressable
        onPress={() => navigation.navigate('FamilyGroup')}
        style={({ pressed }) => [styles.familyGroupShortcut, pressed && styles.familyGroupShortcutPressed]}
        accessibilityRole="button"
        accessibilityLabel="Open Family Group"
      >
        <View style={styles.familyGroupIcon}>
          <Ionicons name="people-outline" size={19} color={theme.colors.primaryBlue} />
        </View>
        <View style={styles.familyGroupCopy}>
          <AppText size="sm" weight="bold" color="navy">Family Group</AppText>
          <AppText size="xs" color="secondary">Manage invitations and shared papers</AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.colors.primaryBlue} />
      </Pressable>

      {/* 4. Folders Grid / List */}
      {filteredFolders.length > 0 ? (
        <View style={styles.foldersSection}>
          <View style={styles.sectionHeader}>
            <AppText size="sm" weight="bold" color="navy">
              Folders ({filteredFolders.length})
            </AppText>
            <View style={styles.viewModePills}>
              <Pressable
                onPress={() => toggleViewMode('grid')}
                style={[
                  styles.modePill,
                  viewMode === 'grid' && styles.modePillActive,
                ]}
              >
                <Ionicons
                  name="grid-outline"
                  size={14}
                  color={
                    viewMode === 'grid'
                      ? theme.colors.primaryBlue
                      : theme.colors.secondaryText
                  }
                />
              </Pressable>
              <Pressable
                onPress={() => toggleViewMode('list')}
                style={[
                  styles.modePill,
                  viewMode === 'list' && styles.modePillActive,
                ]}
              >
                <Ionicons
                  name="list-outline"
                  size={15}
                  color={
                    viewMode === 'list'
                      ? theme.colors.primaryBlue
                      : theme.colors.secondaryText
                  }
                />
              </Pressable>
            </View>
          </View>

          {viewMode === 'grid' ? (
            <View style={styles.folderGrid}>
              {filteredFolders.map((folder, index) => (
                <FolderCard
                  key={folder.id}
                  folder={folder}
                  itemCount={(docsByFolder.get(folder.id) || []).length}
                  index={index}
                  viewMode="grid"
                  cardWidth={cardWidth}
                  onPress={() => openFolder(folder)}
                  onMenuPress={() => setActionFolder(folder)}
                />
              ))}
            </View>
          ) : (
            <View>
              {filteredFolders.map((folder, index) => (
                <FolderCard
                  key={folder.id}
                  folder={folder}
                  itemCount={(docsByFolder.get(folder.id) || []).length}
                  index={index}
                  viewMode="list"
                  onPress={() => openFolder(folder)}
                  onMenuPress={() => setActionFolder(folder)}
                />
              ))}
            </View>
          )}
        </View>
      ) : null}

      {/* 5. Category Filters + Record Graph + Documents List */}
      {documents.length === 0 && folders.length === 0 ? (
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
          title="No documents yet"
          description="Keep your important documents in one place and let MngWell help you track what matters."
          action={
            <PrimaryButton
              title="Add Your First Document"
              onPress={() => navigation.navigate('DocumentUpload')}
            />
          }
        />
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipsScroll}
            contentContainerStyle={styles.chipsRow}
          >
            {DOCUMENT_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <Pressable
                  key={category}
                  onPress={() => setSelectedCategory(category)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <AppText
                    size="xs"
                    weight="medium"
                    color={active ? 'inverse' : 'secondary'}
                  >
                    {category}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={() => navigation.navigate('RecordGraph')}
            style={({ pressed }) => [
              styles.graphCard,
              pressed && styles.graphCardPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open Record Graph"
          >
            <View style={styles.graphIconBox}>
              <Ionicons
                name="git-network-outline"
                size={18}
                color={theme.colors.primaryBlue}
              />
            </View>
            <View style={styles.graphTextWrap}>
              <AppText size="sm" weight="bold" color="navy">
                Record Graph
              </AppText>
              <AppText size="xs" color="secondary" numberOfLines={1}>
                View &amp; link related documents
              </AppText>
            </View>
            <View style={styles.graphChevron}>
              <Ionicons
                name="chevron-forward"
                size={15}
                color={theme.colors.primaryBlue}
              />
            </View>
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('Consistency')}
            style={({ pressed }) => [styles.graphCard, pressed && styles.graphCardPressed]}
            accessibilityRole="button"
            accessibilityLabel="Open document consistency analysis"
          >
            <View style={styles.graphIconBox}>
              <Ionicons name="shield-checkmark-outline" size={18} color={theme.colors.primaryBlue} />
            </View>
            <View style={styles.graphTextWrap}>
              <AppText size="sm" weight="bold" color="navy">Document Consistency</AppText>
              <AppText size="xs" color="secondary" numberOfLines={1}>Review mismatches and missing details</AppText>
            </View>
            <View style={styles.graphChevron}>
              <Ionicons name="chevron-forward" size={15} color={theme.colors.primaryBlue} />
            </View>
          </Pressable>

          <View style={styles.controlsRow}>
            <AppText size="sm" weight="bold" color="navy">
              All Documents ({filteredDocuments.length})
            </AppText>
            <Pressable
              onPress={() => setFilterModalVisible(true)}
              style={styles.sortPill}
            >
              <Ionicons
                name="swap-vertical-outline"
                size={13}
                color={theme.colors.primaryBlue}
              />
              <AppText size="xs" weight="semibold" color="brand">
                {DOCUMENT_SORT_OPTIONS.find((o) => o.id === sortBy)?.label || 'Recent'}
              </AppText>
            </Pressable>
          </View>

          {filteredDocuments.length === 0 ? (
            <EmptyState
              title="No documents found."
              description="Try another search term, change filters, or upload a document."
              action={
                documents.length === 0 ? (
                  <PrimaryButton
                    title="Upload Document"
                    onPress={() => navigation.navigate('DocumentUpload')}
                  />
                ) : null
              }
            />
          ) : (
            filteredDocuments.map((doc, idx) => {
              const badge =
                STATUS_BADGE_STYLES[doc.status] || STATUS_BADGE_STYLES.Active;
              return (
                <FadeSlideIn
                  key={doc.id}
                  delay={Math.min(idx * 30, 180)}
                  offset={6}
                >
                  <Pressable
                    onPress={() => openDetails(doc)}
                    style={({ pressed }) => pressed && styles.docCardPressed}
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
                              size={18}
                              color={theme.colors.primaryBlue}
                            />
                          </View>
                        )}
                        <View style={styles.docInfo}>
                          <AppText
                            size="sm"
                            weight="semibold"
                            color="navy"
                            numberOfLines={1}
                          >
                            {doc.name}
                          </AppText>
                          <AppText size="xs" color="secondary" numberOfLines={1}>
                            {doc.docType} · {doc.folderName}
                            {doc.expiryLabel ? ` · Exp ${doc.expiryLabel}` : ''}
                          </AppText>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: badge.bg },
                          ]}
                        >
                          <AppText
                            size="xs"
                            weight="semibold"
                            style={{ color: badge.text }}
                          >
                            {doc.status}
                          </AppText>
                        </View>
                      </View>
                    </AppCard>
                  </Pressable>
                </FadeSlideIn>
              );
            })
          )}
        </>
      )}

      {/* Folder 3-Dot Action Sheet */}
      <Modal
        visible={Boolean(actionFolder)}
        transparent
        animationType="fade"
        onRequestClose={() => setActionFolder(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setActionFolder(null)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
              {actionFolder?.name}
            </AppText>

            <Pressable
              style={styles.sheetAction}
              onPress={() => {
                const target = actionFolder;
                setActionFolder(null);
                if (target) openFolder(target);
              }}
            >
              <Ionicons
                name="folder-open-outline"
                size={19}
                color={theme.colors.deepNavy}
              />
              <AppText size="md" weight="medium" color="primary">
                Open Folder
              </AppText>
            </Pressable>

            <Pressable
              style={styles.sheetAction}
              onPress={() => {
                const target = actionFolder;
                setActionFolder(null);
                if (target) {
                  navigation.navigate('DocumentUpload', {
                    defaultFolderId: target.id,
                  });
                }
              }}
            >
              <Ionicons
                name="cloud-upload-outline"
                size={19}
                color={theme.colors.primaryBlue}
              />
              <AppText size="md" weight="medium" color="primary">
                Upload Document Here
              </AppText>
            </Pressable>

            <Pressable
              style={styles.sheetAction}
              onPress={() => {
                if (actionFolder) openRenameFolderModal(actionFolder);
              }}
            >
              <Ionicons
                name="pencil-outline"
                size={19}
                color={theme.colors.deepNavy}
              />
              <AppText size="md" weight="medium" color="primary">
                Rename Folder
              </AppText>
            </Pressable>

            <Pressable
              style={[styles.sheetAction, styles.sheetActionDanger]}
              onPress={() => {
                if (actionFolder) confirmDeleteFolder(actionFolder);
              }}
            >
              <Ionicons
                name="trash-outline"
                size={19}
                color={theme.colors.error}
              />
              <AppText size="md" weight="semibold" color="error">
                Delete Folder
              </AppText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Create / Rename Folder Modal */}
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
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
              {editingFolder ? 'Rename Folder' : 'Create New Folder'}
            </AppText>
            <AppTextInput
              label="Folder Name"
              value={folderNameInput}
              onChangeText={(text) => {
                setFolderNameInput(text);
                if (folderModalError) setFolderModalError('');
              }}
              placeholder="e.g. Passport & Travel"
              autoFocus
              error={folderModalError}
              returnKeyType="done"
              onSubmitEditing={handleSaveFolder}
            />
            <View style={styles.modalActions}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setFolderModalVisible(false)}
                disabled={savingFolder}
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

      {/* Filter & Sort Bottom Sheet */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setFilterModalVisible(false)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
              Filter &amp; Sort
            </AppText>

            <AppText
              size="xs"
              weight="semibold"
              color="secondary"
              style={styles.modalLabel}
            >
              STATUS
            </AppText>
            <View style={styles.modalChips}>
              {DOCUMENT_STATUSES.map((status) => {
                const active = selectedStatus === status;
                return (
                  <Pressable
                    key={status}
                    onPress={() => setSelectedStatus(status)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <AppText
                      size="xs"
                      weight="medium"
                      color={active ? 'inverse' : 'secondary'}
                    >
                      {status}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            <AppText
              size="xs"
              weight="semibold"
              color="secondary"
              style={styles.modalLabel}
            >
              SORT BY
            </AppText>
            <View style={styles.modalChips}>
              {DOCUMENT_SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setSortBy(opt.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <AppText
                      size="xs"
                      weight="medium"
                      color={active ? 'inverse' : 'secondary'}
                    >
                      {opt.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modalActions}>
              <SecondaryButton
                title="Reset"
                onPress={() => {
                  setSelectedStatus('All');
                  setSortBy('recent');
                }}
                style={styles.modalBtn}
              />
              <PrimaryButton
                title="Apply"
                onPress={() => setFilterModalVisible(false)}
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
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitleWrap: {
    flex: 1,
    paddingRight: 12,
  },
  pageTitle: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtnActive: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  activeDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.primaryBlue,
  },
  uploadButton: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: theme.colors.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.subtle,
  },
  searchWrap: {
    position: 'relative',
    zIndex: 20,
    marginBottom: 12,
  },
  searchBar: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    ...theme.shadows.subtle,
  },
  searchBarFocused: {
    borderColor: theme.colors.primaryBlue,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: theme.colors.primaryText,
    paddingVertical: 0,
  },
  suggestionsCard: {
    marginTop: 6,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  suggestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: theme.colors.background,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  suggestionEmpty: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  suggestionRowPressed: {
    backgroundColor: theme.colors.lightBlue,
  },
  suggestionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  suggestionThumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: theme.colors.background,
  },
  suggestionIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  suggestionInfo: {
    flex: 1,
    marginRight: 8,
  },
  createFolderBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: theme.colors.lightBlue,
    borderWidth: 1,
    borderColor: '#C7D8FE',
    borderRadius: 12,
    marginBottom: 16,
  },
  createFolderBtnPressed: {
    backgroundColor: '#DCE7FF',
    borderColor: theme.colors.primaryBlue,
    transform: [{ scale: 0.985 }],
  },
  familyGroupShortcut: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 13,
    marginBottom: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C7D8FE',
    backgroundColor: '#F2F6FF',
  },
  familyGroupShortcutPressed: {
    opacity: 0.82,
  },
  familyGroupIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: theme.colors.white,
  },
  familyGroupCopy: {
    flex: 1,
  },
  createFolderIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.colors.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foldersSection: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  viewModePills: {
    flexDirection: 'row',
    backgroundColor: theme.colors.white,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 2,
    gap: 2,
  },
  modePill: {
    width: 28,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillActive: {
    backgroundColor: theme.colors.lightBlue,
  },
  folderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 12,
  },
  chipsRow: {
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
  },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  graphCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 16,
    ...theme.shadows.subtle,
  },
  graphCardPressed: {
    backgroundColor: theme.colors.lightBlue,
  },
  graphIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  graphTextWrap: {
    flex: 1,
  },
  graphChevron: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: theme.colors.lightBlue,
  },
  docCard: {
    marginBottom: 10,
    padding: 12,
    borderRadius: 14,
  },
  docCardPressed: {
    opacity: 0.9,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  docThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    marginRight: 12,
    backgroundColor: theme.colors.background,
  },
  docIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  docInfo: {
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: theme.spacing.xl,
  },
  errorCard: {
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  errorIcon: {
    marginBottom: theme.spacing.sm,
  },
  errorTitle: {
    marginBottom: theme.spacing.xs,
  },
  errorText: {
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 19, 49, 0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
  },
  modalTitle: {
    marginBottom: 14,
  },
  modalLabel: {
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  modalChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  modalBtn: {
    flex: 1,
  },
  sheetAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  sheetActionDanger: {
    borderBottomWidth: 0,
  },
});
