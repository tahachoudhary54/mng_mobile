import React, { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  PrimaryButton,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import { submitSupportTicket } from '../../services/supportService';
import { theme } from '../../theme';

export default function SupportScreen({ navigation, route }) {
  const { user, token } = useAuth();
  const initialSubject = route?.params?.initialSubject || '';

  const [name, setName] = useState(user?.name || user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicketId, setSubmittedTicketId] = useState('');

  const handleSubmit = async () => {
    if (submitting) return;
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (
      !trimmedName ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) ||
      !trimmedSubject ||
      !trimmedMessage
    ) {
      setFormError('Please enter your name, a valid email, subject, and message.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const res = await submitSupportTicket(token, {
        name: trimmedName,
        email: trimmedEmail,
        subject: trimmedSubject,
        message: trimmedMessage,
      });
      setSubmittedTicketId(String(res?.ticketId || 'submitted'));
      setMessage('');
      Alert.alert(
        'Request Submitted',
        'Your support request has been sent to the MngWell team.'
      );
    } catch (err) {
      setFormError(err?.message || 'Could not submit your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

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
            Help & Support
          </AppText>
          <AppText size="xs" color="secondary">
            Send a message directly to the MngWell team
          </AppText>
        </View>
      </View>

      {submittedTicketId ? (
        <AppCard style={styles.successCard}>
          <Ionicons
            name="checkmark-circle"
            size={20}
            color={theme.colors.success}
          />
          <View style={styles.successTextWrap}>
            <AppText size="sm" weight="semibold" color="navy">
              Support ticket received
            </AppText>
            <AppText size="xs" color="secondary">
              Reference: {submittedTicketId}. We will reply to {email.trim()}.
            </AppText>
          </View>
        </AppCard>
      ) : null}

      <AppCard style={styles.formCard}>
        <AppTextInput
          label="Your Name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (formError) setFormError('');
          }}
          placeholder="Full name"
        />
        <AppTextInput
          label="Email Address"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            if (formError) setFormError('');
          }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <AppTextInput
          label="Subject"
          value={subject}
          onChangeText={(v) => {
            setSubject(v);
            if (formError) setFormError('');
          }}
          placeholder="How can we help?"
        />
        <AppTextInput
          label="Message"
          value={message}
          onChangeText={(v) => {
            setMessage(v);
            if (formError) setFormError('');
          }}
          placeholder="Describe your question or issue..."
          multiline
          numberOfLines={4}
          inputStyle={styles.messageInput}
          error={formError}
        />
        <PrimaryButton
          title={submitting ? 'Sending...' : 'Send Support Request'}
          onPress={handleSubmit}
          loading={submitting}
          disabled={submitting}
        />
      </AppCard>

      <AppCard style={styles.emailCard}>
        <View style={styles.emailRow}>
          <Ionicons
            name="mail-outline"
            size={18}
            color={theme.colors.primaryBlue}
          />
          <View style={styles.emailTextWrap}>
            <AppText size="sm" weight="semibold" color="navy">
              Direct Email
            </AppText>
            <AppText size="xs" color="secondary">
              support@mngwell.com
            </AppText>
          </View>
          <Pressable
            onPress={() => Linking.openURL('mailto:support@mngwell.com').catch(() => {})}
            style={styles.emailBtn}
          >
            <AppText size="xs" weight="semibold" color="brand">
              Email
            </AppText>
          </Pressable>
        </View>
      </AppCard>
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
  successCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
    marginBottom: theme.spacing.md,
  },
  successTextWrap: {
    flex: 1,
  },
  formCard: {
    marginBottom: theme.spacing.md,
  },
  messageInput: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  emailCard: {
    marginBottom: theme.spacing.lg,
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  emailTextWrap: {
    flex: 1,
  },
  emailBtn: {
    paddingHorizontal: theme.spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
  },
});

