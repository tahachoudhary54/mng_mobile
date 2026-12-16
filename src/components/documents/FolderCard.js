import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../../theme';
import AppText from '../AppText';

const FOLDER_THEMES = [
  {
    match: /(passport|travel|visa)/i,
    color: '#F97316',
    tint: '#FFF7ED',
    icon: 'globe-outline',
  },
  {
    match: /(id|aadhaar|pan|identity|licen|voter|birth)/i,
    color: '#1557E8',
    tint: '#EEF3FF',
    icon: 'card-outline',
  },
  {
    match: /(photo|image|pic|gallery|scan)/i,
    color: '#10B981',
    tint: '#ECFDF5',
    icon: 'images-outline',
  },
  {
    match: /(insurance|health|mediclaim|policy|official)/i,
    color: '#EF4444',
    tint: '#FEF2F2',
    icon: 'shield-checkmark-outline',
  },
  {
    match: /(vehicle|car|bike|motor|rc|puc)/i,
    color: '#6366F1',
    tint: '#EEF2FF',
    icon: 'car-outline',
  },
  {
    match: /(document|bill|invoice|tax|receipt|financial|warranty|bank)/i,
    color: '#F59E0B',
    tint: '#FFFBEB',
    icon: 'document-text-outline',
  },
];

const FALLBACK_COLORS = [
  { color: '#1557E8', tint: '#EEF3FF', icon: 'folder-outline' },
  { color: '#F97316', tint: '#FFF7ED', icon: 'folder-outline' },
  { color: '#F59E0B', tint: '#FFFBEB', icon: 'folder-outline' },
  { color: '#10B981', tint: '#ECFDF5', icon: 'folder-outline' },
];

export function getFolderVisual(name = '', index = 0) {
  for (const entry of FOLDER_THEMES) {
    if (entry.match.test(name)) {
      return entry;
    }
  }
  return FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

function FolderBadge({ color, tint, icon, size = 'md' }) {
  const isSmall = size === 'sm';
  const boxSize = isSmall ? 44 : 46;
  const iconSize = isSmall ? 20 : 22;

  return (
    <View style={[styles.badgeWrap, { width: boxSize, height: boxSize }]}>
      <View
        style={[
          styles.folderTab,
          { backgroundColor: color, width: boxSize * 0.44 },
        ]}
      />
      <View
        style={[
          styles.folderBody,
          {
            backgroundColor: color,
            width: boxSize,
            height: boxSize - 5,
          },
        ]}
      >
        <View style={[styles.iconPill, { backgroundColor: tint }]}>
          <Ionicons name={icon} size={iconSize - 3} color={color} />
        </View>
      </View>
    </View>
  );
}

export default function FolderCard({
  folder,
  itemCount = 0,
  index = 0,
  viewMode = 'grid',
  cardWidth,
  onPress,
  onMenuPress,
}) {
  const visual = getFolderVisual(folder?.name, index);
  const count = Number.isFinite(itemCount) ? itemCount : folder?.fileCount || 0;
  const limit = folder?.fileLimit;
  const ratio = limit
    ? Math.min(1, Math.max(0.08, count / Math.max(1, limit)))
    : count > 0
      ? Math.min(1, Math.max(0.18, count / 12))
      : 0.06;

  const itemsLabel = `${count} ${count === 1 ? 'Item' : 'Items'}`;
  const storageLabel = limit
    ? `${count}/${limit} files`
    : `${count} ${count === 1 ? 'file' : 'files'} stored`;

  if (viewMode === 'list') {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.listCard,
          pressed && styles.cardPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Open folder ${folder.name}`}
      >
        <FolderBadge
          color={visual.color}
          tint={visual.tint}
          icon={visual.icon}
          size="sm"
        />

        <View style={styles.listContent}>
          <AppText size="md" weight="bold" color="navy" numberOfLines={1}>
            {folder.name}
          </AppText>
          <View style={styles.listMetaRow}>
            <AppText size="xs" color="secondary" numberOfLines={1}>
              {itemsLabel} · {storageLabel}
            </AppText>
          </View>
          <View style={styles.progressTrackList}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(ratio * 100)}%`,
                  backgroundColor: visual.color,
                },
              ]}
            />
          </View>
        </View>

        <Pressable
          onPress={onMenuPress}
          style={styles.menuButton}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Folder actions for ${folder.name}`}
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={18}
            color={theme.colors.secondaryText}
          />
        </Pressable>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.gridCard,
        cardWidth ? { width: cardWidth } : null,
        pressed && styles.cardPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Open folder ${folder.name}`}
    >
      <View style={styles.gridTopRow}>
        <FolderBadge
          color={visual.color}
          tint={visual.tint}
          icon={visual.icon}
        />
        <Pressable
          onPress={onMenuPress}
          style={styles.menuButton}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Folder actions for ${folder.name}`}
        >
          <Ionicons
            name="ellipsis-vertical"
            size={17}
            color={theme.colors.secondaryText}
          />
        </Pressable>
      </View>

      <AppText
        size="md"
        weight="bold"
        color="navy"
        numberOfLines={1}
        style={styles.gridTitle}
      >
        {folder.name}
      </AppText>
      <AppText size="xs" color="secondary" style={styles.gridItems}>
        {itemsLabel}
      </AppText>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.round(ratio * 100)}%`,
              backgroundColor: visual.color,
            },
          ]}
        />
      </View>
      <AppText size="xs" color="muted" numberOfLines={1}>
        {storageLabel}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gridCard: {
    backgroundColor: theme.colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
    ...theme.shadows.subtle,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    ...theme.shadows.subtle,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  gridTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  badgeWrap: {
    justifyContent: 'flex-end',
  },
  folderTab: {
    height: 7,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    marginLeft: 2,
    opacity: 0.85,
  },
  folderBody: {
    borderRadius: 10,
    borderTopLeftRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  gridTitle: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 2,
  },
  gridItems: {
    marginBottom: 12,
  },
  progressTrack: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#EEF2F6',
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressTrackList: {
    width: '100%',
    height: 3.5,
    borderRadius: 2,
    backgroundColor: '#EEF2F6',
    overflow: 'hidden',
    marginTop: 6,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  listContent: {
    flex: 1,
    marginHorizontal: 12,
  },
  listMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
});

