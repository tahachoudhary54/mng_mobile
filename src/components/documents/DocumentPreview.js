import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppCard, AppText } from '../index';
import { theme } from '../../theme';

function formatFileSize(bytes) {
  if (!bytes) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DocumentPreview({ file }) {
  if (!file) return null;

  const isPdf = file.type === 'PDF';

  return (
    <AppCard style={styles.card}>
      {isPdf ? (
        <View style={styles.pdfBox}>
          <View style={styles.pdfIcon}>
            <Ionicons
              name="document-text-outline"
              size={40}
              color={theme.colors.primaryBlue}
            />
          </View>
          <AppText size="sm" weight="semibold" color="navy">
            PDF Document
          </AppText>
        </View>
      ) : (
        <Image
          source={{ uri: file.uri }}
          style={styles.imagePreview}
          resizeMode="cover"
        />
      )}

      <View style={styles.meta}>
        <AppText size="sm" weight="semibold" color="primary" numberOfLines={1}>
          {file.name}
        </AppText>
        <AppText size="xs" color="secondary" style={styles.metaSub}>
          {file.type} · {formatFileSize(file.size)}
        </AppText>
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  imagePreview: {
    width: '100%',
    height: 210,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.background,
  },
  pdfBox: {
    height: 170,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfIcon: {
    width: 64,
    height: 64,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
  },
  meta: {
    marginTop: theme.spacing.md,
  },
  metaSub: {
    marginTop: 2,
  },
});

