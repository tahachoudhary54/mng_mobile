import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  EmptyState,
  LoadingIndicator,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminGuides } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminGuidesScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [guides, setGuides] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setGuides([]);
    setSearchQuery('');
    setDebouncedQuery('');
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadGuides = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (guides.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchAdminGuides(token, { q: debouncedQuery });
        setGuides(result);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load renewal guides. Please try again.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, debouncedQuery, logout, guides.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadGuides();
    }, [loadGuides])
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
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
            Renewal Guidance
          </AppText>
          <AppText size="xs" color="secondary">
            Manage published and draft renewal guides
          </AppText>
        </View>
        <Pressable
          onPress={() => navigation.navigate('AdminCreateGuide')}
          style={styles.createBtn}
          accessibilityRole="button"
          accessibilityLabel="Create Guide"
        >
          <Ionicons name="add" size={18} color={theme.colors.white} />
          <AppText size="xs" weight="semibold" color="inverse">
            Create
          </AppText>
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <AppTextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search guides by title or category..."
          containerStyle={styles.searchInput}
        />
        {searchQuery.length > 0 ? (
          <Pressable
            onPress={() => setSearchQuery('')}
            style={styles.clearBtn}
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

      {loading && guides.length === 0 ? (
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading renewal guides..." />
        </View>
      ) : error && guides.length === 0 ? (
        <View style={styles.padded}>
          <AppCard>
            <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
              Unable to load guides
            </AppText>
            <AppText size="xs" color="secondary" style={styles.errText}>
              {error}
            </AppText>
            <SecondaryButton
              title="Retry"
              onPress={() => loadGuides()}
              style={styles.retryBtn}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={guides}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadGuides({ isRefresh: true })}
              tintColor={theme.colors.primaryBlue}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={debouncedQuery ? 'No matching guides' : 'No guides found'}
              description={
                debouncedQuery
                  ? 'Try another search term.'
                  : 'Create a renewal guide to get started.'
              }
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                navigation.navigate('AdminGuideDetails', { guide: item })
              }
            >
              <AppCard style={styles.card}>
                <View style={styles.topRow}>
                  <AppText size="xs" weight="semibold" color="brand">
                    {item.category}
                  </AppText>
                  <View
                    style={[
                      styles.statusBadge,
                      item.published ? styles.pubBadge : styles.draftBadge,
                    ]}
                  >
                    <AppText
                      size="xs"
                      weight="semibold"
                      color={item.published ? 'brand' : 'secondary'}
                    >
                      {item.published ? 'Published' : 'Draft'}
                    </AppText>
                  </View>
                </View>

                <AppText size="md" weight="semibold" color="primary" style={styles.title}>
                  {item.title}
                </AppText>

                {item.authority ? (
                  <AppText size="xs" color="secondary" numberOfLines={1}>
                    {item.authority}
                  </AppText>
                ) : null}

                <AppText size="xs" color="muted" style={styles.meta}>
                  {item.steps.length} {item.steps.length === 1 ? 'step' : 'steps'}
                  {item.lastVerifiedAt ? ` · Verified ${item.lastVerifiedAt}` : ''}
                </AppText>
              </AppCard>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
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
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.primaryBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 8,
    borderRadius: theme.borderRadius.full,
  },
  searchWrap: {
    position: 'relative',
    paddingHorizontal: theme.layout.screenPadding,
    marginBottom: theme.spacing.md,
  },
  searchInput: {
    marginBottom: 0,
  },
  clearBtn: {
    position: 'absolute',
    right: theme.layout.screenPadding + 12,
    top: 15,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
  },
  padded: {
    paddingHorizontal: theme.layout.screenPadding,
  },
  errTitle: {
    marginBottom: 4,
  },
  errText: {
    marginBottom: theme.spacing.sm,
  },
  retryBtn: {
    height: 36,
    alignSelf: 'flex-start',
  },
  listContent: {
    paddingHorizontal: theme.layout.screenPadding,
    paddingBottom: theme.spacing.xl,
  },
  card: {
    marginBottom: theme.spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  pubBadge: {
    backgroundColor: theme.colors.lightBlue,
  },
  draftBadge: {
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  title: {
    marginBottom: 2,
  },
  meta: {
    marginTop: 4,
  },
});

