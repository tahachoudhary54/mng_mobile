import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { theme } from '../../theme';

const INFO_PAGES = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How MngWell protects your records',
    icon: 'shield-checkmark-outline',
    sections: [
      {
        heading: 'Your Documents Stay Private',
        body: 'Uploaded files and extracted document fields belong strictly to your MngWell account. Files are stored securely via encrypted cloud storage and are never sold or shared with advertisers.',
      },
      {
        heading: 'Smart Helper & OCR',
        body: 'Document scanning (OCR) and Smart Helper queries only inspect your authorized records to extract dates, holder names, and answer your questions.',
      },
      {
        heading: 'Reminders & Notifications',
        body: 'Email, in-app, and WhatsApp reminders are only sent according to your document reminder settings and preferences.',
      },
      {
        heading: 'Data Requests',
        body: 'You can contact support anytime to request assistance with your account data or privacy questions.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: 'Using MngWell responsibly',
    icon: 'document-text-outline',
    sections: [
      {
        heading: 'Personal Record Management',
        body: 'MngWell helps organize your personal documents, expiry dates, warranties, and renewal checklists. Always verify official government or provider deadlines independently.',
      },
      {
        heading: 'Account Responsibility',
        body: 'Keep your login credentials secure and ensure uploaded documents belong to you or are stored with appropriate authorization.',
      },
      {
        heading: 'Plans & Subscriptions',
        body: 'Folder limits, document limits, and feature entitlements follow your active MngWell plan. Plan upgrades and billing records are available under My Plan and Billing History.',
      },
      {
        heading: 'Service Availability',
        body: 'We strive for continuous availability of reminders and document access, though automated reminder delivery depends on valid contact details and active device connectivity.',
      },
    ],
  },
  about: {
    title: 'About MngWell',
    subtitle: 'Know what matters. Do what’s next.',
    icon: 'information-circle-outline',
    sections: [
      {
        heading: 'What MngWell Does',
        body: 'MngWell is your calm personal document vault—organizing IDs, vehicle papers, insurance policies, warranties, and bills in one structured place with expiry tracking and renewal guidance.',
      },
      {
        heading: 'Key Capabilities',
        body: '• Smart OCR extraction & review\n• Folder organization & Record Graph links\n• Automated expiry reminders\n• AI Smart Helper for your records\n• Asset & warranty tracking',
      },
      {
        heading: 'App Version',
        body: 'MngWell Mobile v1.0.0\nConnected to api.mngwell.xyz',
      },
    ],
  },
};

export default function InfoDocumentScreen({ navigation, route }) {
  const pageKey = route?.params?.pageKey || 'about';
  const page = INFO_PAGES[pageKey] || INFO_PAGES.about;

  return (
    <ScreenContainer scrollable edges={['top']}>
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
            {page.title}
          </AppText>
          <AppText size="xs" color="secondary">
            {page.subtitle}
          </AppText>
        </View>
      </View>

      <AppCard style={styles.heroCard}>
        <View style={styles.heroIcon}>
          <Ionicons name={page.icon} size={24} color={theme.colors.primaryBlue} />
        </View>
        <AppText size="md" weight="bold" color="navy">
          {page.title}
        </AppText>
        <AppText size="xs" color="secondary">
          {page.subtitle}
        </AppText>
      </AppCard>

      {page.sections.map((section) => (
        <AppCard key={section.heading} style={styles.sectionCard}>
          <AppText size="sm" weight="bold" color="navy" style={styles.sectionTitle}>
            {section.heading}
          </AppText>
          <AppText size="sm" color="secondary" style={styles.sectionBody}>
            {section.body}
          </AppText>
        </AppCard>
      ))}

      <SecondaryButton
        title="Contact Support"
        onPress={() =>
          navigation.navigate('Support', {
            initialSubject: `Question about ${page.title}`,
          })
        }
        style={styles.supportBtn}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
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
  heroCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    gap: 4,
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  sectionCard: {
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    marginBottom: 4,
  },
  sectionBody: {
    lineHeight: 20,
  },
  supportBtn: {
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
});

