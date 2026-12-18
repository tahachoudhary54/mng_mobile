import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCard, AppText, ScreenContainer } from '../../components';
import { theme } from '../../theme';

function getStatusStyle(status = '') {
  const value = String(status).toLowerCase();
  if (value.includes('expired')) return { color: '#B42318', background: '#FEF2F2', icon: 'alert-circle-outline' };
  if (value.includes('urgent') || value.includes('soon')) return { color: '#1557E8', background: '#EEF3FF', icon: 'time-outline' };
  if (value.includes('confirm') || value.includes('review')) return { color: '#B54708', background: '#FFFAEB', icon: 'checkmark-circle-outline' };
  return { color: '#1557E8', background: '#EEF3FF', icon: 'alert-circle-outline' };
}

export default function NeedsAttentionScreen({ navigation, route }) {
  const items = Array.isArray(route.params?.items) ? route.params.items : [];

  const openItem = (item) => {
    if (item.document) {
      navigation.navigate('Documents', {
        screen: 'DocumentDetails',
        initial: false,
        params: { document: item.document },
      });
    } else {
      navigation.navigate('Documents', { screen: 'DocumentsList' });
    }
  };

  return (
    <ScreenContainer scrollable edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={20} color={theme.colors.deepNavy} />
        </Pressable>
        <View style={styles.headerCopy}>
          <AppText size="lg" weight="bold" color="navy">Needs Attention</AppText>
          <AppText size="xs" color="secondary">{items.length} {items.length === 1 ? 'item needs' : 'items need'} your review</AppText>
        </View>
      </View>

      {items.length ? items.map((item, index) => {
        const visual = getStatusStyle(item.status);
        return (
          <AppCard key={item.id || `${item.name}-${index}`} style={[styles.itemCard, { borderColor: visual.background }]}>
            <Pressable onPress={() => openItem(item)} style={styles.itemPressable} accessibilityRole="button" accessibilityLabel={`${item.actionLabel || 'Review'} ${item.name}`}>
              <View style={styles.itemTop}>
                <View style={[styles.statusBadge, { backgroundColor: visual.background }]}>
                  <Ionicons name={visual.icon} size={14} color={visual.color} />
                  <AppText size="xs" weight="bold" style={{ color: visual.color }}>{item.status}</AppText>
                </View>
                <AppText size="xs" color="secondary" numberOfLines={1}>{item.category}</AppText>
              </View>
              <AppText size="md" weight="bold" color="navy" style={styles.itemTitle}>{item.name}</AppText>
              <AppText size="sm" color="secondary" style={styles.itemDescription}>{item.deadline}{item.explanation ? ` · ${item.explanation}` : ''}</AppText>
              <View style={styles.actionRow}>
                <AppText size="sm" weight="semibold" color="brand">{item.actionLabel || 'Review details'}</AppText>
                <Ionicons name="arrow-forward" size={16} color={theme.colors.primaryBlue} />
              </View>
            </Pressable>
          </AppCard>
        );
      }) : (
        <AppCard style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Ionicons name="checkmark-done" size={22} color={theme.colors.primaryBlue} /></View>
          <AppText size="md" weight="bold" color="navy">You’re all caught up</AppText>
          <AppText size="sm" color="secondary" align="center">There are no records that need attention right now.</AppText>
        </AppCard>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.border },
  headerCopy: { flex: 1, gap: 2 },
  itemCard: { marginBottom: 12, padding: 15, borderWidth: 1 },
  itemPressable: { gap: 9 },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statusBadge: { minHeight: 27, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, borderRadius: 99 },
  itemTitle: { marginTop: 2 },
  itemDescription: { lineHeight: 20 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  emptyCard: { alignItems: 'center', gap: 8, paddingVertical: 28, paddingHorizontal: 20 },
  emptyIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#EEF3FF', marginBottom: 3 },
});
