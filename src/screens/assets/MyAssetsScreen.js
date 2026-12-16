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
import { ASSET_CATEGORIES } from '../../constants/assetsConfig';
import { fetchUserAssets } from '../../services/assetService';
import { theme } from '../../theme';

export default function MyAssetsScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [assets, setAssets] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setAssets([]);
    setSearchQuery('');
    setSelectedCategory('All');
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadAssets = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (assets.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchUserAssets(token);
        setAssets(result);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(
          err?.message || 'Could not load your assets right now. Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, assets.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadAssets();
    }, [loadAssets])
  );

  const filteredAssets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return assets.filter((asset) => {
      const matchesSearch =
        !query ||
        asset.name.toLowerCase().includes(query) ||
        (asset.details && asset.details.toLowerCase().includes(query));
      const matchesCategory =
        selectedCategory === 'All' || asset.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [assets, searchQuery, selectedCategory]);

  return (
    <ScreenContainer
      scrollable
      edges={['top']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadAssets({ isRefresh: true })}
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
            My Assets
          </AppText>
          <AppText size="xs" color="secondary">
            Track vehicles, electronics, property & warranties.
          </AppText>
        </View>
      </View>

      <AppTextInput
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search assets..."
        containerStyle={styles.searchBox}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsRow}
      >
        {ASSET_CATEGORIES.map((category) => {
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
        <LoadingIndicator message="Loading asset records..." />
      ) : error ? (
        <AppCard style={styles.errorCard}>
          <AppText size="sm" weight="semibold" color="primary" style={styles.errorTitle}>
            Unable to load assets
          </AppText>
          <AppText size="xs" color="secondary" style={styles.errorText}>
            {error}
          </AppText>
          <SecondaryButton
            title="Retry"
            onPress={() => loadAssets()}
            style={styles.retryButton}
          />
        </AppCard>
      ) : filteredAssets.length === 0 ? (
        <EmptyState
          title="No assets yet"
          description="Upload vehicle, warranty, or property documents in Documents to view them here."
        />
      ) : (
        filteredAssets.map((asset) => (
          <Pressable
            key={asset.id}
            onPress={() => navigation.navigate('AssetDetails', { asset })}
          >
            <AppCard style={styles.card}>
              <View style={styles.topRow}>
                <AppText size="md" weight="semibold" color="primary" style={styles.title}>
                  {asset.name}
                </AppText>
                <View style={styles.badge}>
                  <AppText size="xs" weight="medium" color="brand">
                    {asset.warrantyStatus}
                  </AppText>
                </View>
              </View>
              <AppText size="xs" color="secondary">
                {asset.category}
                {asset.details ? ` · ${asset.details}` : ''}
                {asset.warrantyEnd ? ` · Valid till ${asset.warrantyEnd}` : ''}
              </AppText>
              <AppText size="xs" color="muted" style={styles.docCount}>
                {asset.relatedDocuments.length} related{' '}
                {asset.relatedDocuments.length === 1 ? 'document' : 'documents'}
              </AppText>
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
    gap: theme.spacing.sm,
  },
  title: {
    flex: 1,
  },
  badge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  docCount: {
    marginTop: 4,
  },
});
