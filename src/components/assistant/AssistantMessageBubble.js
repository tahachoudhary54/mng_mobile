import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { AppCard, AppText, FadeSlideIn, SecondaryButton } from '../index';
import Markdown, { MarkdownIt } from 'react-native-markdown-display';
import { theme } from '../../theme';
import WellAiSymbol from './WellAiSymbol';
import SourceReferenceCard from './SourceReferenceCard';

const markdownParser = MarkdownIt({ typographer: false, linkify: true });

function openSafeMarkdownLink(url) {
  if (typeof url !== 'string') return false;
  const match = url.match(/^https?:\/\/([^/?#\s]+)(?:[/?#][^\s]*)?$/i);
  if (!match || !match[1] || match[1].includes('@')) return false;
  Linking.openURL(url).catch(() => {});
  return false;
}

export default function AssistantMessageBubble({
  message,
  onPressSource,
  onPressAction,
  onPressFollowUp,
  onRetry,
}) {
  const sources = Array.isArray(message.sources) ? message.sources : [];
  const hasSources = sources.length > 0;

  return (
    <FadeSlideIn duration={240} offset={8} style={styles.row}>
      <View style={[styles.bubble, message.isError && styles.errorBubble]}>
        <View style={styles.headerRow}>
          <View style={styles.senderRow}>
            <WellAiSymbol size={26} />
            <AppText
              size="xs"
              weight="bold"
              color="navy"
              style={message.isError && styles.errorSender}
            >
              {message.isError ? 'MngWell AI · Error' : 'MngWell AI'}
            </AppText>
          </View>
          {!message.isError ? (
            <View style={styles.contextPill}>
              <AppText
                size="xs"
                weight="medium"
                color={hasSources || message.sourceRef || message.requiresDocumentAccess ? 'brand' : 'secondary'}
              >
                {hasSources || message.sourceRef || message.requiresDocumentAccess
                  ? 'From your records'
                  : 'General guidance'}
              </AppText>
            </View>
          ) : null}
        </View>

        <Markdown
          markdownit={markdownParser}
          style={markdownStyles}
          onLinkPress={openSafeMarkdownLink}
        >
          {String(message.text || '')}
        </Markdown>

        {message.structuredItems?.length > 0 ? (
          <View style={styles.itemsBox}>
            {message.structuredItems.map((item) => (
              <View key={`${item.label}-${item.detail}`} style={styles.itemRow}>
                <AppText size="xs" weight="semibold" color="navy">
                  {item.label}
                </AppText>
                <AppText size="xs" color="secondary">
                  {item.detail}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}

        {message.actionCta ? (
          <SecondaryButton
            title={message.actionCta.label}
            onPress={() => onPressAction?.(message.actionCta)}
            style={styles.ctaButton}
          />
        ) : null}

        {hasSources ? (
          sources.map((src) => (
            <SourceReferenceCard
              key={src.documentId || src.id}
              sourceRef={src}
              onPress={onPressSource}
            />
          ))
        ) : message.sourceRef ? (
          <SourceReferenceCard
            sourceRef={message.sourceRef}
            onPress={onPressSource}
          />
        ) : null}

        {message.isError && message.retryText && onRetry ? (
          <SecondaryButton
            title="Retry"
            onPress={() => onRetry(message.retryText, message.id)}
            style={styles.ctaButton}
          />
        ) : null}

        {message.followUps?.length > 0 ? (
          <View style={styles.followUpsRow}>
            {message.followUps.map((q) => (
              <Pressable
                key={q}
                onPress={() => onPressFollowUp?.(q)}
                style={styles.followUpChip}
              >
                <AppText size="xs" weight="medium" color="brand">
                  {q}
                </AppText>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </FadeSlideIn>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  bubble: {
    width: '100%',
    maxWidth: '100%',
    backgroundColor: theme.colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  contextPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  errorBubble: {
    borderColor: theme.colors.error,
  },
  errorSender: {
    color: theme.colors.error,
  },
  itemsBox: {
    marginTop: theme.spacing.sm,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  ctaButton: {
    marginTop: theme.spacing.sm,
    height: 36,
  },
  followUpsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  followUpChip: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 5,
    borderRadius: theme.borderRadius.full,
  },
});

const markdownStyles = {
  body: {
    color: theme.colors.primaryText,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: 23,
    width: '100%',
  },
  text: {
    color: theme.colors.primaryText,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: 23,
  },
  paragraph: {
    color: theme.colors.primaryText,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: 23,
    marginTop: 3,
    marginBottom: 9,
    flexWrap: 'wrap',
    width: '100%',
  },
  heading1: { color: theme.colors.deepNavy, fontSize: 20, lineHeight: 26, fontWeight: '700', marginTop: 5, marginBottom: 6 },
  heading2: { color: theme.colors.deepNavy, fontSize: 18, lineHeight: 24, fontWeight: '700', marginTop: 5, marginBottom: 5 },
  heading3: { color: theme.colors.deepNavy, fontSize: 16, lineHeight: 22, fontWeight: '700', marginTop: 4, marginBottom: 4 },
  heading4: { color: theme.colors.deepNavy, fontSize: 15, lineHeight: 21, fontWeight: '700', marginTop: 4, marginBottom: 4 },
  heading5: { color: theme.colors.deepNavy, fontSize: 14, lineHeight: 20, fontWeight: '700', marginTop: 3, marginBottom: 3 },
  heading6: { color: theme.colors.deepNavy, fontSize: 13, lineHeight: 19, fontWeight: '700', marginTop: 3, marginBottom: 3 },
  strong: { color: theme.colors.deepNavy, fontWeight: '700' },
  em: { fontStyle: 'italic' },
  link: { color: theme.colors.primaryBlue, textDecorationLine: 'underline' },
  blocklink: { color: theme.colors.primaryBlue, textDecorationLine: 'underline' },
  code_inline: {
    color: theme.colors.deepNavy,
    backgroundColor: '#F1F5F9',
    borderColor: theme.colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 4,
    paddingHorizontal: 4,
    fontFamily: 'monospace',
    fontSize: 13,
  },
  code_block: {
    color: theme.colors.deepNavy,
    backgroundColor: '#F1F5F9',
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.borderRadius.sm,
    padding: theme.spacing.sm,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  fence: {
    color: theme.colors.deepNavy,
    backgroundColor: '#F1F5F9',
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.borderRadius.sm,
    padding: theme.spacing.sm,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  bullet_list: { marginVertical: 3 },
  ordered_list: { marginVertical: 3 },
  list_item: { marginBottom: 4 },
  bullet_list_icon: { color: theme.colors.primaryBlue, marginLeft: 4, marginRight: 8 },
  ordered_list_icon: { color: theme.colors.deepNavy, marginLeft: 4, marginRight: 8 },
  bullet_list_content: { flex: 1 },
  ordered_list_content: { flex: 1 },
  table: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.borderRadius.sm },
  thead: { backgroundColor: theme.colors.background },
  tr: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border, flexDirection: 'row' },
  th: { flex: 1, padding: 6, color: theme.colors.deepNavy, fontWeight: '700', fontSize: 11 },
  td: { flex: 1, padding: 6, color: theme.colors.primaryText, fontSize: 11 },
  hr: { backgroundColor: theme.colors.border, height: StyleSheet.hairlineWidth, marginVertical: 6 },
};

