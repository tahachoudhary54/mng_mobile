import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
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
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_SORT_OPTIONS,
  DOCUMENT_STATUSES,
} from '../../constants/documentsConfig';
import { useAuth } from '../../context/AuthContext';
import {
  fetchDocumentsAndFolders,
  subscribeDocumentsChanged,
} from '../../services/documentsService';
import { theme } from '../../theme';

export default function DocumentsScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'expiry' | 'name'
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const inFlightRef = useRef(false);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim().toLowerCase());
    }, 250);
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

  const searchSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return documents
      .filter((doc) => doc.searchableText.includes(q))
      .slice(0, 5);
  }, [documents, searchQuery]);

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

  const openDetails = (doc) => {
    navigation.navigate('DocumentDetails', {
      document: doc,
      onUpdate: handleUpdateDocument,
      onDelete: handleDeleteDocument,
    });
  };

  const hasActiveFilters = selectedStatus !== 'All' || sortBy !== 'recent';

  if (loading && documents.length === 0) {
    return (
      <ScreenContainer edges={['top']}>
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading your documents..." />
        </View>
      </ScreenContainer>
    );
  }

  if (error && documents.length === 0) {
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
      {/* 1. Minimal Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText size="xl" weight="bold" color="navy">
            My Documents
          </AppText>
          <AppText size="sm" color="secondary">
            Your important records, organized.
          </AppText>
        </View>
        <Pressable
          onPress={() => navigation.navigate('DocumentUpload')}
          style={styles.uploadButton}
          accessibilityRole="button"
          accessibilityLabel="Add Document"
        >
          <Ionicons name="add" size={20} color={theme.colors.white} />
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
          {/* 2. Search + Floating Live Suggestions */}
          <View style={styles.searchWrap}>
            <View style={styles.searchInputRow}>
              <AppTextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search documents..."
                containerStyle={styles.searchBox}
              />
              {searchQuery.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setSearchQuery('');
                    setSearchFocused(false);
                  }}
                  style={styles.clearSearchBtn}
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
                    Matching Documents
                  </AppText>
                  <AppText size="xs" color="muted">
                    {searchSuggestions.length} found
                  </AppText>
                </View>
                {searchSuggestions.length === 0 ? (
                  <View style={styles.suggestionEmpty}>
                    <AppText size="xs" color="secondary">
                      No matching documents found.
                    </AppText>
                  </View>
                ) : (
                  searchSuggestions.map((item, idx) => (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        setSearchFocused(false);
                        openDetails(item);
                      }}
                      style={({ pressed }) => [
                        styles.suggestionRow,
                        idx < searchSuggestions.length - 1 && styles.suggestionDivider,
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
                      <View style={styles.suggestionStatus}>
                        <AppText size="xs" weight="medium" color="brand">
                          {item.status}
                        </AppText>
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            ) : null}
          </View>

          {/* 3. Compact Category Filters */}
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

          {/* 3.5. Record Graph Card */}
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
                size={20}
                color={theme.colors.primaryBlue}
              />
            </View>
            <View style={styles.graphTextWrap}>
              <AppText size="sm" weight="bold" color="navy">
                Record Graph
              </AppText>
              <AppText size="xs" color="secondary" numberOfLines={1}>
                View & link related documents
              </AppText>
            </View>
            <View style={styles.graphChevron}>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.colors.primaryBlue}
              />
            </View>
          </Pressable>

          {/* 4. Document Count & Controls */}
          <View style={styles.controlsRow}>
            <AppText size="xs" color="secondary">
              {filteredDocuments.length}{' '}
              {filteredDocuments.length === 1 ? 'document' : 'documents'}
            </AppText>

            <View style={styles.controlButtons}>
              <Pressable
                onPress={() =>
                  navigation.navigate('Folders', {
                    documents,
                    folders,
                    onOpenDocument: openDetails,
                  })
                }
                style={styles.controlBtn}
              >
                <Ionicons
                  name="folder-outline"
                  size={15}
                  color={theme.colors.primaryBlue}
                />
                <AppText size="xs" weight="semibold" color="brand">
                  Folders
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => setFilterModalVisible(true)}
                style={[
                  styles.controlBtn,
                  hasActiveFilters && styles.controlBtnActive,
                ]}
              >
                <Ionicons
                  name="options-outline"
                  size={15}
                  color={theme.colors.primaryBlue}
                />
                <AppText size="xs" weight="semibold" color="brand">
                  Filter
                </AppText>
              </Pressable>
            </View>
          </View>

          {/* 5. Compact Document List */}
          {filteredDocuments.length === 0 ? (
            <EmptyState
              title="No documents found."
              description="Try another search term or change your filters."
            />
          ) : (
            filteredDocuments.map((doc) => (
              <Pressable key={doc.id} onPress={() => openDetails(doc)}>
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
                        color="primary"
                        numberOfLines={1}
                      >
                        {doc.name}
                      </AppText>
                      <AppText size="xs" color="secondary" numberOfLines={1}>
                        {doc.docType} · {doc.folderName}
                        {doc.expiryLabel ? ` · Exp ${doc.expiryLabel}` : ''}
                      </AppText>
                    </View>
                    <View style={styles.statusBadge}>
                      <AppText size="xs" weight="medium" color="brand">
                        {doc.status}
                      </AppText>
                    </View>
                  </View>
                </AppCard>
              </Pressable>
            ))
          )}
        </>
      )}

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
              Filter & Sort
            </AppText>

            <AppText size="xs" weight="semibold" color="secondary" style={styles.modalLabel}>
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

            <AppText size="xs" weight="semibold" color="secondary" style={styles.modalLabel}>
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
    marginBottom: theme.spacing.md,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: theme.spacing.xl,
  },
  errorCard: {
    padding: theme.spacing.lg,
    alignItems: 'center',
  },
  errorIcon: {
    marginBottom: theme.spacing.sm,
  },
  errorTitle: {
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  errorText: {
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
  headerText: {
    flex: 1,
    marginRight: theme.spacing.sm,
  },
  uploadButton: {
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    marginBottom: theme.spacing.sm,
    position: 'relative',
    zIndex: 30,
  },
  searchInputRow: {
    position: 'relative',
    justifyContent: 'center',
  },
  searchBox: {
    marginBottom: 0,
  },
  clearSearchBtn: {
    position: 'absolute',
    right: 12,
    top: 15,
    zIndex: 2,
  },
  suggestionsCard: {
    position: 'absolute',
    top: theme.layout.inputHeight + 6,
    left: 0,
    right: 0,
    zIndex: 40,
    elevation: 8,
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.layout.borderWidth,
    borderColor: '#C7D7FE',
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  suggestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    backgroundColor: '#F8FAFF',
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  suggestionEmpty: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    backgroundColor: theme.colors.white,
  },
  suggestionRowPressed: {
    backgroundColor: theme.colors.background,
  },
  suggestionDivider: {
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  suggestionThumb: {
    width: 42,
    height: 42,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  suggestionIcon: {
    width: 42,
    height: 42,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionInfo: {
    flex: 1,
    gap: 2,
  },
  suggestionStatus: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.borderRadius.full,
  },
  chipsScroll: {
    flexGrow: 0,
    marginBottom: theme.spacing.md,
  },
  chipsRow: {
    gap: theme.spacing.xs,
    alignItems: 'center',
  },
  chip: {
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  graphCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm + 2,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 4,
    marginBottom: theme.spacing.md,
    ...theme.shadows.subtle,
  },
  graphCardPressed: {
    backgroundColor: theme.colors.background,
  },
  graphIconBox: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  graphTextWrap: {
    flex: 1,
    gap: 1,
  },
  graphChevron: {
    width: 30,
    height: 30,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  controlButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  controlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 5,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  controlBtnActive: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  docCard: {
    marginBottom: theme.spacing.xs,
    paddingVertical: 12,
    paddingHorizontal: theme.spacing.md,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  docIcon: {
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docThumb: {
    width: 36,
    height: 36,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 26, 66, 0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    padding: theme.spacing.lg,
  },
  modalTitle: {
    marginBottom: theme.spacing.md,
  },
  modalLabel: {
    marginBottom: theme.spacing.xs,
  },
  modalChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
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
