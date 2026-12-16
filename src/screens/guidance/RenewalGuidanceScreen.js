import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  EmptyState,
  LoadingIndicator,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchDocumentsAndFolders } from '../../services/documentsService';
import {
  fetchRenewalGuides,
  matchRelatedDocumentsForGuide,
} from '../../services/renewalService';
import { theme } from '../../theme';

export default function RenewalGuidanceScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [guides, setGuides] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setGuides([]);
    setDocuments([]);
    setSearchQuery('');
    setSelectedCategory('All');
    setError(null);
    setLoading(true);
  }, [token]);

  const loadGuidance = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (isRefresh) {
        setRefreshing(true);
      } else if (guides.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const [guidesResult, docsResult] = await Promise.allSettled([
          fetchRenewalGuides(token),
          token ? fetchDocumentsAndFolders(token) : Promise.resolve({ documents: [] }),
        ]);

        if (guidesResult.status === 'rejected') {
          const err = guidesResult.reason;
          if (err?.status === 401) {
            logout?.();
            return;
          }
          setError(
            err?.message ||
              'Could not load renewal guidance right now. Please try again.'
          );
          return;
        }

        setGuides(guidesResult.value || []);

        if (docsResult.status === 'fulfilled') {
          setDocuments(docsResult.value?.documents || []);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, guides.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadGuidance();
    }, [loadGuidance])
  );

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(guides.map((g) => g.category).filter(Boolean))
    );
    return ['All', ...unique];
  }, [guides]);

  const filteredGuidance = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return guides.filter((item) => {
      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        (item.authority && item.authority.toLowerCase().includes(query)) ||
        (item.description && item.description.toLowerCase().includes(query));
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [guides, searchQuery, selectedCategory]);

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadGuidance({ isRefresh: true })}
          tintColor={theme.colors.primaryBlue}
        />
      }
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
          <AppText size="xl" weight="bold" color="navy">
            Renewal Guidance
          </AppText>
          <AppText size="xs" color="secondary">
            General preparation steps for important renewals.
          </AppText>
        </View>
      </View>

      <AppTextInput
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search renewal guidance..."
        containerStyle={styles.searchBox}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsRow}
      >
        {categories.map((category) => {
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

      {loading ? (
        <LoadingIndicator message="Loading renewal guidance..." />
      ) : error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errorTitle}>
            Unable to load renewal guidance
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errorText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadGuidance()}
            style={styles.retryButton}
          />
        </AppCard>
      ) : filteredGuidance.length === 0 ? (
        <EmptyState
          title="No guidance found"
          description="Try another search term or category filter."
        />
      ) : (
        filteredGuidance.map((item) => {
          const relatedDocs = matchRelatedDocumentsForGuide(item, documents);
          return (
            <Pressable
              key={item.id}
              onPress={() =>
                navigation.navigate('GuidanceDetails', {
                  guidance: item,
                  relatedDocuments: relatedDocs,
                })
              }
            >
              <AppCard style={styles.card}>
                <View style={styles.topRow}>
                  <AppText size="xs" weight="semibold" color="brand">
                    {item.category}
                  </AppText>
                  <View style={styles.statusBadge}>
                    <AppText size="xs" weight="medium" color="navy">
                      {relatedDocs.length > 0
                        ? `${relatedDocs.length} matching doc${relatedDocs.length > 1 ? 's' : ''}`
                        : 'General Guide'}
                    </AppText>
                  </View>
                </View>

                <AppText size="md" weight="semibold" color="primary" style={styles.title}>
                  {item.title}
                </AppText>
                <AppText size="xs" color="secondary" style={styles.desc}>
                  {item.description}
                </AppText>

                <View style={styles.footerRow}>
                  <AppText size="xs" color="muted">
                    {item.prepSummary}
                  </AppText>
                  <AppText size="xs" weight="semibold" color="brand">
                    View Guidance →
                  </AppText>
                </View>
              </AppCard>
            </Pressable>
          );
        })
      )}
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
  headerText: {
    flex: 1,
  },
  searchBox: {
    marginBottom: theme.spacing.sm,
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
  errorCard: {
    marginBottom: theme.spacing.md,
  },
  errorTitle: {
    marginBottom: 4,
  },
  errorText: {
    marginBottom: theme.spacing.sm,
  },
  retryButton: {
    height: 36,
    alignSelf: 'flex-start',
  },
  card: {
    marginBottom: theme.spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  statusBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  title: {
    marginBottom: 4,
  },
  desc: {
    marginBottom: theme.spacing.sm,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
