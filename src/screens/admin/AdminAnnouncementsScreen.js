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
  EmptyState,
  LoadingIndicator,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminAnnouncements } from '../../services/adminService';
import { theme } from '../../theme';

export default function AdminAnnouncementsScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setAnnouncements([]);
    setError(null);
    setLoading(Boolean(token));
  }, [token]);

  const loadAnnouncements = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!token) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (announcements.length === 0) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchAdminAnnouncements(token);
        setAnnouncements(res);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        setError(err?.message || 'Could not load announcements. Please try again.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, logout, announcements.length]
  );

  useFocusEffect(
    useCallback(() => {
      loadAnnouncements();
    }, [loadAnnouncements])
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
            Announcements
          </AppText>
          <AppText size="xs" color="secondary">
            Publish in-app updates to MngWell users
          </AppText>
        </View>
        <Pressable
          onPress={() => navigation.navigate('AdminCreateAnnouncement')}
          style={styles.createBtn}
          accessibilityRole="button"
          accessibilityLabel="Create Announcement"
        >
          <Ionicons name="add" size={18} color={theme.colors.white} />
          <AppText size="xs" weight="semibold" color="inverse">
            Create
          </AppText>
        </Pressable>
      </View>

      {loading && announcements.length === 0 ? (
        <View style={styles.centerState}>
          <LoadingIndicator message="Loading announcements..." />
        </View>
      ) : error && announcements.length === 0 ? (
        <View style={styles.padded}>
          <AppCard>
            <AppText size="sm" weight="semibold" color="primary" style={styles.errTitle}>
              Unable to load announcements
            </AppText>
            <AppText size="xs" color="secondary" style={styles.errText}>
              {error}
            </AppText>
            <SecondaryButton
              title="Retry"
              onPress={() => loadAnnouncements()}
              style={styles.retryBtn}
            />
          </AppCard>
        </View>
      ) : (
        <FlatList
          data={announcements}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadAnnouncements({ isRefresh: true })}
              tintColor={theme.colors.primaryBlue}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="No announcements yet"
              description="Create an announcement to notify users inside their Notifications tab."
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                navigation.navigate('AdminAnnouncementDetails', {
                  announcement: item,
                })
              }
            >
              <AppCard style={styles.card}>
                <View style={styles.topRow}>
                  <AppText size="xs" weight="semibold" color="brand">
                    {item.typeLabel}
                  </AppText>
                  <View style={styles.audienceBadge}>
                    <AppText size="xs" weight="medium" color="navy">
                      {item.audienceLabel}
                    </AppText>
                  </View>
                </View>

                <AppText size="md" weight="semibold" color="primary" style={styles.title}>
                  {item.title}
                </AppText>
                <AppText size="xs" color="secondary" numberOfLines={2} style={styles.msg}>
                  {item.message}
                </AppText>

                <AppText size="xs" color="muted">
                  {item.sentCount} recipients
                  {item.publishedAt ? ` · ${item.publishedAt}` : ''}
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
  audienceBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  title: {
    marginBottom: 4,
  },
  msg: {
    marginBottom: theme.spacing.xs,
    lineHeight: 18,
  },
});

