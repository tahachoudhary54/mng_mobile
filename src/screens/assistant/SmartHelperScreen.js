import React, { useEffect, useReducer, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText, AppTextInput, PrimaryButton, SecondaryButton } from '../../components';
import UserMessageBubble from '../../components/assistant/UserMessageBubble';
import AssistantMessageBubble from '../../components/assistant/AssistantMessageBubble';
import AssistantTypingIndicator from '../../components/assistant/AssistantTypingIndicator';
import SuggestedQuestions from '../../components/assistant/SuggestedQuestions';
import ChatInput from '../../components/assistant/ChatInput';
import WellAiSymbol from '../../components/assistant/WellAiSymbol';
import { useAuth } from '../../context/AuthContext';
import { askAssistant } from '../../services/assistantService';
import {
  createAiSecurityPassword,
  fetchAiSecurityStatus,
  getStoredAiSession,
  storeAiSession,
  clearStoredAiSession,
  endAiSecuritySession,
  verifyAiSecurityPassword,
  updateAiSessionDuration,
} from '../../services/aiSecurityService';
import { fetchDocumentsAndFolders } from '../../services/documentsService';
import {
  conversationSessionReducer,
  EMPTY_CONVERSATION_STATE,
  makeConversation,
} from '../../services/conversationSession';
import { theme } from '../../theme';

function formatConversationDate(value) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString() : '';
}

function formatSessionTime(seconds) {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

function buildAssistantHistory(messages, currentQuestion, omitCurrentQuestion = false) {
  let historyMessages = Array.isArray(messages) ? [...messages] : [];
  if (omitCurrentQuestion) {
    for (let index = historyMessages.length - 1; index >= 0; index -= 1) {
      const message = historyMessages[index];
      if (message.sender === 'user' && message.text?.trim() === currentQuestion) {
        historyMessages.splice(index, 1);
        break;
      }
    }
  }

  return historyMessages
    .filter((message) =>
      (message.sender === 'user' || message.sender === 'assistant') &&
      !message.isError &&
      typeof message.text === 'string' &&
      message.text.trim()
    )
    .slice(-12)
    .map((message) => ({
      role: message.sender,
      content: message.text.trim().slice(0, message.sender === 'user' ? 600 : 1200),
    }));
}

export default function SmartHelperScreen({ navigation }) {
  const { token, user, logout } = useAuth();
  const { width } = useWindowDimensions();
  const isWideWorkspace = width >= 900;
  const [conversationState, dispatchConversation] = useReducer(
    conversationSessionReducer,
    EMPTY_CONVERSATION_STATE
  );
  const { conversations, activeConversationId } = conversationState;
  const [conversationHistoryOpen, setConversationHistoryOpen] = useState(false);
  const [sessionSettingsOpen, setSessionSettingsOpen] = useState(false);
  const [securityStatus, setSecurityStatus] = useState(null);
  const [sessionDurationInput, setSessionDurationInput] = useState('');
  const [sessionSaving, setSessionSaving] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [sessionNow, setSessionNow] = useState(Date.now());
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [securityMode, setSecurityMode] = useState(null);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityError, setSecurityError] = useState('');
  const [securityPassword, setSecurityPassword] = useState('');
  const [securityPasswordConfirm, setSecurityPasswordConfirm] = useState('');
  const [securityRecoveryKey, setSecurityRecoveryKey] = useState('');
  const [aiSession, setAiSession] = useState(null);
  const pendingQuestionRef = useRef(null);
  const requestInFlightRef = useRef(false);
  const currentUserId = user?.id || user?._id || null;
  const listRef = useRef(null);
  const cachedDocsRef = useRef(null);
  const openingSourceRef = useRef(false);
  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId && !conversation.isArchived
  ) || null;
  const messages = activeConversation?.messages || [];
  const archivedConversations = conversations
    .filter((conversation) => conversation.isArchived)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  // Clear session-only chat state and cached docs on logout or account switch.
  useEffect(() => {
    dispatchConversation({ type: 'clear' });
    setConversationHistoryOpen(false);
    setInputText('');
    setIsThinking(false);
    setAiSession(null);
    cachedDocsRef.current = null;
    setSecurityMode(null);
    setSecurityPassword('');
    setSecurityPasswordConfirm('');
    setSecurityRecoveryKey('');
    pendingQuestionRef.current = null;

    let cancelled = false;
    const loadSecuritySession = async () => {
      if (!token || !currentUserId) {
        setAiSession(null);
        return;
      }
      const stored = await getStoredAiSession(currentUserId);
      try {
        const status = await fetchAiSecurityStatus(token, stored?.token || null);
        if (cancelled) return;
        setSecurityStatus(status);
        setSessionDurationInput(String(Math.round(Number(status?.aiSessionDurationSeconds || 300) / 60)));
        if (stored && status?.aiSession?.active) {
          setAiSession(stored);
        } else {
          if (stored) await clearStoredAiSession();
          setAiSession(null);
        }
      } catch {
        if (!cancelled) setAiSession(stored || null);
      }
    };
    loadSecuritySession();
    return () => { cancelled = true; };
  }, [token, currentUserId]);

  useEffect(() => {
    if (!aiSession?.expiresAt) return undefined;
    const timer = setInterval(() => setSessionNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [aiSession?.expiresAt]);

  const remainingSessionSeconds = aiSession?.expiresAt
    ? Math.max(0, Math.ceil((Date.parse(aiSession.expiresAt) - sessionNow) / 1000))
    : 0;

  useEffect(() => {
    if (!aiSession?.expiresAt || remainingSessionSeconds > 0) return;
    clearStoredAiSession();
    setAiSession(null);
  }, [aiSession?.expiresAt, remainingSessionSeconds]);

  const sendMessage = async (text, retryMessageId = null, appendUserMessage = true) => {
    const trimmed = (text || '').trim();
    if (!trimmed || requestInFlightRef.current) return;

    if (!token) {
      logout?.();
      return;
    }

    let conversationId = activeConversationId;
    if (!conversationId || !activeConversation) {
      const conversation = makeConversation();
      conversationId = conversation.id;
      dispatchConversation({ type: 'new', conversation });
    }

    const conversationForHistory = conversations.find(
      (conversation) => conversation.id === conversationId
    );
    const history = buildAssistantHistory(
      conversationForHistory?.messages,
      trimmed,
      Boolean(retryMessageId) || !appendUserMessage
    );

    if (retryMessageId) {
      dispatchConversation({ type: 'remove-message', conversationId, messageId: retryMessageId });
    } else if (appendUserMessage) {
      const userMessage = {
        id: `usr-${Date.now()}`,
        sender: 'user',
        text: trimmed,
      };
      dispatchConversation({ type: 'append', conversationId, message: userMessage });
      setInputText('');
    }

    requestInFlightRef.current = true;
    setIsThinking(true);

    try {
      let requestSession = aiSession;
      if (!requestSession || !Number.isFinite(Date.parse(requestSession.expiresAt)) ||
          Date.parse(requestSession.expiresAt) <= Date.now()) {
        requestSession = currentUserId ? await getStoredAiSession(currentUserId) : null;
        setAiSession(requestSession);
      }
      const reply = await askAssistant(token, trimmed, requestSession?.token || null, history);
      dispatchConversation({ type: 'append', conversationId, message: {
        id: `ast-${Date.now()}`,
        sender: 'assistant',
        text: reply.answer,
        sources: reply.sources,
        requiresDocumentAccess: reply.requiresDocumentAccess,
        followUps: reply.followUps,
        structuredItems: reply.structuredItems,
        actionCta: reply.actionCta,
      } });
    } catch (err) {
      if (err?.status === 401) {
        logout?.();
        return;
      }

      if (err?.status === 403 && ['SECURITY_PASSWORD_NOT_SET', 'SECURITY_VERIFICATION_REQUIRED'].includes(err?.code)) {
        pendingQuestionRef.current = trimmed;
        await clearStoredAiSession();
        setAiSession(null);
        setSecurityError('');
        setSecurityPassword('');
        setSecurityPasswordConfirm('');
        try {
          const status = await fetchAiSecurityStatus(token);
          setSecurityMode(err.code === 'SECURITY_PASSWORD_NOT_SET' || !status?.hasSecurityPassword ? 'setup' : 'verify');
        } catch (statusError) {
          if (statusError?.status === 401) {
            logout?.();
            return;
          }
          setSecurityError(statusError?.message || 'Could not check your AI security settings. Please try again.');
          setSecurityMode(err.code === 'SECURITY_PASSWORD_NOT_SET' ? 'setup' : 'verify');
        }
        return;
      }

      let errorMessage =
        err?.message ||
        'Unable to reach Smart Helper right now. Please check your connection and try again.';
      if (err?.status === 429) {
        errorMessage =
          'Smart Helper is receiving too many requests. Please wait a moment and try again.';
      }

      dispatchConversation({ type: 'append', conversationId, message: {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        text: errorMessage,
        isError: true,
        retryText: trimmed,
      } });
    } finally {
      requestInFlightRef.current = false;
      setIsThinking(false);
    }
  };

  const handleCreateSecurityPassword = async () => {
    if (!token || securityLoading) return;
    setSecurityError('');
    if (securityPassword.length < 8) {
      setSecurityError('Choose a security password with at least 8 characters.');
      return;
    }
    if (securityPassword !== securityPasswordConfirm) {
      setSecurityError('The security password and confirmation do not match.');
      return;
    }
    setSecurityLoading(true);
    try {
      const result = await createAiSecurityPassword(token, securityPassword, securityPasswordConfirm);
      setSecurityRecoveryKey(result?.recoveryKey || '');
      setSecurityPassword('');
      setSecurityPasswordConfirm('');
      setSecurityMode('recovery');
      if (!result?.recoveryKey) {
        setSecurityError('Password created, but the recovery key was not returned. Contact support before continuing.');
      }
    } catch (err) {
      if (err?.status === 401) {
        logout?.();
        return;
      }
      setSecurityError(err?.message || 'Could not create your security password.');
    } finally {
      setSecurityLoading(false);
    }
  };

  const handleVerifySecurityPassword = async () => {
    if (!token || securityLoading) return;
    if (!securityPassword) {
      setSecurityError('Enter your security password to continue.');
      return;
    }
    setSecurityError('');
    setSecurityLoading(true);
    try {
      const result = await verifyAiSecurityPassword(token, securityPassword);
      if (!result?.verified || !result?.aiToken || !result?.expiresAt) {
        throw new Error('The server did not return a valid AI access session.');
      }
      const nextSession = { token: result.aiToken, expiresAt: result.expiresAt };
      await storeAiSession(currentUserId, nextSession);
      setAiSession(nextSession);
      setSecurityPassword('');
      setSecurityMode(null);
      setSecurityRecoveryKey('');
      const pending = pendingQuestionRef.current;
      pendingQuestionRef.current = null;
      if (pending) await sendMessage(pending, null, false);
    } catch (err) {
      if (err?.status === 401 && err?.code !== 'INVALID_SECURITY_PASSWORD') {
        logout?.();
        return;
      }
      if (err?.status === 403 && err?.code === 'SECURITY_PASSWORD_NOT_SET') {
        setSecurityMode('setup');
      }
      setSecurityError(err?.message || 'Security password verification failed.');
    } finally {
      setSecurityLoading(false);
    }
  };

  const closeSecurityFlow = () => {
    if (securityLoading) return;
    setSecurityMode(null);
    setSecurityPassword('');
    setSecurityPasswordConfirm('');
    setSecurityRecoveryKey('');
    setSecurityError('');
    pendingQuestionRef.current = null;
  };

  const handleNewConversation = () => {
    if (requestInFlightRef.current) return;
    const nextConversation = makeConversation();
    dispatchConversation({ type: 'new', conversation: nextConversation });
    setInputText('');
  };

  const handleArchiveActiveConversation = () => {
    if (!activeConversation || requestInFlightRef.current) return;
    dispatchConversation({ type: 'archive-active' });
    setInputText('');
    setConversationHistoryOpen(false);
  };

  const handleReopenConversation = (conversationId) => {
    if (requestInFlightRef.current) return;
    dispatchConversation({ type: 'reopen', conversationId });
    setInputText('');
    setConversationHistoryOpen(false);
  };

  const handleSaveSessionDuration = async (durationSeconds) => {
    if (!token || sessionSaving) return;
    setSessionError('');
    setSessionSaving(true);
    try {
      const result = await updateAiSessionDuration(token, durationSeconds);
      const nextStatus = result?.status || null;
      if (nextStatus) setSecurityStatus(nextStatus);
      setSessionDurationInput(String(Math.round(Number(result?.aiSessionDurationSeconds || durationSeconds) / 60)));
      setSessionSettingsOpen(false);
    } catch (err) {
      if (err?.status === 401) {
        logout?.();
        return;
      }
      setSessionError(err?.message || 'Could not update the AI session duration.');
    } finally {
      setSessionSaving(false);
    }
  };

  const handleEndAiSession = async () => {
    if (!token) return;
    try {
      const result = await endAiSecuritySession(token, aiSession?.token || null);
      if (result?.status) setSecurityStatus(result.status);
    } catch {
      // Local access is still ended even if the server is unreachable.
    } finally {
      await clearStoredAiSession();
      setAiSession(null);
      setSessionSettingsOpen(false);
    }
  };

  const handlePressSource = async (sourceRef) => {
    const docId = sourceRef?.documentId || sourceRef?.id;
    if (!docId || openingSourceRef.current) {
      return;
    }

    if (!token) {
      logout?.();
      return;
    }

    openingSourceRef.current = true;
    try {
      let docs = cachedDocsRef.current;
      let targetDoc = docs?.find((d) => d.id === docId);

      if (!targetDoc) {
        const result = await fetchDocumentsAndFolders(token);
        docs = result?.documents || [];
        cachedDocsRef.current = docs;
        targetDoc = docs.find((d) => d.id === docId);
      }

      if (targetDoc) {
        navigation.navigate('Documents', {
          screen: 'DocumentDetails',
          params: { document: targetDoc },
        });
      } else {
        Alert.alert(
          'Document Not Found',
          'This document may have been moved or deleted. Opening your Documents list.',
          [{ text: 'OK', onPress: () => navigation.navigate('Documents') }]
        );
      }
    } catch (err) {
      if (err?.status === 401) {
        logout?.();
        return;
      }
      Alert.alert(
        'Unable to Open Document',
        'Could not load document details right now. Please check your Documents tab.'
      );
    } finally {
      openingSourceRef.current = false;
    }
  };

  const handlePressAction = (action) => {
    if (action?.targetTab) {
      navigation.navigate(action.targetTab);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerBrandRow}>
            <WellAiSymbol size={40} />
            <View style={styles.headerLeft}>
              <View style={styles.titleRow}>
                <AppText size="lg" weight="bold" color="navy">
                  MngWell AI
                </AppText>
                <View style={styles.statusDot} />
              </View>
              <AppText size="xs" color="secondary">
                Powered by MngWell
              </AppText>
            </View>
          </View>

          <View style={styles.headerActions}>
            {!isWideWorkspace ? (
              <Pressable
                onPress={() => setConversationHistoryOpen(true)}
                style={styles.historyButton}
                accessibilityRole="button"
                accessibilityLabel={`Conversation history, ${archivedConversations.length} archived`}
                disabled={isThinking}
              >
                <Ionicons name="time-outline" size={17} color={theme.colors.deepNavy} />
                <AppText size="xs" weight="semibold" color="navy">History</AppText>
                {archivedConversations.length > 0 ? (
                  <View style={styles.historyCount}>
                    <AppText size="xs" weight="bold" color="brand">
                      {archivedConversations.length}
                    </AppText>
                  </View>
                ) : null}
              </Pressable>
            ) : null}
            <Pressable
              onPress={handleNewConversation}
              style={[styles.newChatButton, isThinking && styles.disabledButton]}
              accessibilityRole="button"
              accessibilityLabel="New conversation"
              disabled={isThinking}
            >
              <Ionicons name="add" size={22} color={theme.colors.white} />
            </Pressable>
          </View>
        </View>

        {token ? (
          <View style={styles.sessionStatusBar}>
            <View style={styles.sessionStatusText}>
              <Ionicons
                name={remainingSessionSeconds > 0 ? 'shield-checkmark-outline' : 'lock-closed-outline'}
                size={13}
                color={remainingSessionSeconds > 0 ? '#027A48' : theme.colors.secondaryText}
              />
              <AppText size="xs" color={remainingSessionSeconds > 0 ? '#027A48' : 'secondary'} numberOfLines={1}>
                {remainingSessionSeconds > 0
                  ? `Document access unlocked · ${formatSessionTime(remainingSessionSeconds)} remaining`
                  : securityStatus?.hasSecurityPassword
                    ? `Document access protected · Locks after ${Math.max(1, Math.round(Number(securityStatus?.aiSessionDurationSeconds || 300) / 60))} min`
                    : 'Set security password for document access'}
              </AppText>
            </View>
            <Pressable
              onPress={() => {
                setSessionError('');
                setSessionSettingsOpen(true);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Manage AI session"
            >
              <AppText size="xs" weight="semibold" color="brand">Manage</AppText>
            </Pressable>
          </View>
        ) : null}

        {/* Workspace Body (Desktop Sidebar + Chat) */}
        <View style={[styles.workspaceBody, isWideWorkspace && styles.workspaceBodyWide]}>
          {isWideWorkspace ? (
            <View style={styles.sidebar}>
              <Pressable
                onPress={handleNewConversation}
                disabled={isThinking}
                style={styles.sidebarNewBtn}
              >
                <Ionicons name="add" size={16} color={theme.colors.white} />
                <AppText size="xs" weight="semibold" color="inverse">
                  New Chat
                </AppText>
              </Pressable>

              <ScrollView showsVerticalScrollIndicator={false}>
                {activeConversation ? (
                  <View style={[styles.sidebarItem, styles.sidebarItemActive]}>
                    <AppText size="xs" weight="bold" color="brand" numberOfLines={1}>
                      {activeConversation.title}
                    </AppText>
                    <AppText size="xs" color="secondary">
                      Active · {activeConversation.messages.length} msgs
                    </AppText>
                  </View>
                ) : null}

                {archivedConversations.map((conv) => (
                  <Pressable
                    key={conv.id}
                    onPress={() => handleReopenConversation(conv.id)}
                    style={styles.sidebarItem}
                  >
                    <AppText size="xs" weight="semibold" color="navy" numberOfLines={1}>
                      {conv.title}
                    </AppText>
                    <AppText size="xs" color="muted" numberOfLines={1}>
                      {formatConversationDate(conv.updatedAt)}
                    </AppText>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View style={[styles.chatColumn, isWideWorkspace && styles.chatColumnWide]}>
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() => {
                if (messages.length > 0) {
                  listRef.current?.scrollToEnd({ animated: true });
                }
              }}
              ListEmptyComponent={
                <SuggestedQuestions onSelect={(q) => sendMessage(q)} />
              }
              ListFooterComponent={isThinking ? <AssistantTypingIndicator /> : null}
              renderItem={({ item }) =>
                item.sender === 'user' ? (
                  <UserMessageBubble text={item.text} />
                ) : (
                  <AssistantMessageBubble
                    message={item}
                    onPressSource={handlePressSource}
                    onPressAction={handlePressAction}
                    onPressFollowUp={(q) => sendMessage(q)}
                    onRetry={(retryText, retryId) => sendMessage(retryText, retryId)}
                  />
                )
              }
            />

            <ChatInput
              value={inputText}
              onChangeText={setInputText}
              onSend={() => sendMessage(inputText)}
              disabled={isThinking}
            />
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={Boolean(securityMode)}
        transparent
        animationType="fade"
        onRequestClose={closeSecurityFlow}
      >
        <View style={styles.securityOverlay}>
          <ScrollView
            contentContainerStyle={styles.securityDialogWrap}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.securityDialog}>
              <AppText size="lg" weight="bold" color="navy" style={styles.securityTitle}>
                {securityMode === 'setup' ? 'Create Security Password' :
                  securityMode === 'recovery' ? 'Save Your Recovery Key' : 'Verify Security Password'}
              </AppText>
              <AppText size="sm" color="secondary" style={styles.securityDescription}>
                {securityMode === 'setup'
                  ? 'Set a separate password to protect AI access to your personal document information.'
                  : securityMode === 'recovery'
                    ? 'Store this recovery key somewhere safe. It is shown only when your security password is created.'
                    : 'Verify your MngWell Security Password to let Smart Helper answer questions about your documents.'}
              </AppText>

              {securityMode === 'setup' ? (
                <>
                  <AppTextInput
                    label="Security password"
                    value={securityPassword}
                    onChangeText={setSecurityPassword}
                    placeholder="At least 8 characters"
                    secureTextEntry
                    autoComplete="new-password"
                    textContentType="newPassword"
                    editable={!securityLoading}
                  />
                  <AppTextInput
                    label="Confirm security password"
                    value={securityPasswordConfirm}
                    onChangeText={setSecurityPasswordConfirm}
                    placeholder="Re-enter your security password"
                    secureTextEntry
                    autoComplete="new-password"
                    textContentType="newPassword"
                    editable={!securityLoading}
                  />
                </>
              ) : securityMode === 'verify' ? (
                <AppTextInput
                  label="Security password"
                  value={securityPassword}
                  onChangeText={setSecurityPassword}
                  placeholder="Enter your security password"
                  secureTextEntry
                  autoComplete="current-password"
                  textContentType="password"
                  editable={!securityLoading}
                />
              ) : (
                <View style={styles.recoveryKeyBox}>
                  <AppText selectable size="md" weight="bold" color="navy" style={styles.recoveryKeyText}>
                    {securityRecoveryKey || 'Recovery key unavailable'}
                  </AppText>
                </View>
              )}

              {securityError ? (
                <AppText size="sm" color="error" style={styles.securityError}>
                  {securityError}
                </AppText>
              ) : null}

              {securityMode === 'setup' ? (
                <PrimaryButton
                  title="Create Security Password"
                  onPress={handleCreateSecurityPassword}
                  loading={securityLoading}
                  style={styles.securityButton}
                />
              ) : securityMode === 'verify' ? (
                <PrimaryButton
                  title="Verify and Continue"
                  onPress={handleVerifySecurityPassword}
                  loading={securityLoading}
                  style={styles.securityButton}
                />
              ) : (
                <PrimaryButton
                  title="I've Saved It — Continue"
                  onPress={() => {
                    setSecurityMode('verify');
                    setSecurityError('');
                  }}
                  disabled={!securityRecoveryKey || securityLoading}
                  style={styles.securityButton}
                />
              )}
              <SecondaryButton
                title="Cancel"
                onPress={closeSecurityFlow}
                disabled={securityLoading}
                style={styles.securityButton}
              />
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={sessionSettingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSessionSettingsOpen(false)}
      >
        <View style={styles.securityOverlay}>
          <View style={styles.securityDialog}>
            <AppText size="lg" weight="bold" color="navy" style={styles.securityTitle}>
              AI document session
            </AppText>
            <AppText size="sm" color="secondary" style={styles.securityDescription}>
              Choose how long document answers stay unlocked after you verify your separate security password. This setting is shared with the website.
            </AppText>

            {remainingSessionSeconds > 0 ? (
              <View style={styles.activeSessionCard}>
                <Ionicons name="time-outline" size={19} color="#027A48" />
                <AppText size="sm" weight="semibold" color="#027A48">
                  {formatSessionTime(remainingSessionSeconds)} remaining
                </AppText>
                <SecondaryButton title="End now" onPress={handleEndAiSession} style={styles.endSessionButton} />
              </View>
            ) : (
              <AppText size="xs" color="secondary" style={styles.sessionLockedNote}>
                The next document question will ask you to verify your security password.
              </AppText>
            )}

            <AppText size="sm" weight="semibold" color="navy" style={styles.durationLabel}>
              Session duration
            </AppText>
            <View style={styles.durationOptions}>
              {[1, 2, 5, 10, 15].map((minutes) => {
                const selected = Number(sessionDurationInput) === minutes;
                return (
                  <Pressable
                    key={minutes}
                    onPress={() => {
                      setSessionDurationInput(String(minutes));
                      handleSaveSessionDuration(minutes * 60);
                    }}
                    disabled={sessionSaving}
                    style={[styles.durationChip, selected && styles.durationChipSelected]}
                  >
                    <AppText size="xs" weight="semibold" color={selected ? 'brand' : 'secondary'}>
                      {minutes} min
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppText size="xs" color="secondary" style={styles.customDurationLabel}>
              Or set a custom duration (1–60 minutes)
            </AppText>
            <View style={styles.customDurationRow}>
              <AppTextInput
                value={sessionDurationInput}
                onChangeText={setSessionDurationInput}
                placeholder="Minutes"
                keyboardType="number-pad"
                accessibilityLabel="Custom AI session duration in minutes"
                containerStyle={styles.durationInputContainer}
                inputStyle={styles.durationInput}
                editable={!sessionSaving}
              />
              <PrimaryButton
                title="Save"
                loading={sessionSaving}
                disabled={!/^([1-9]|[1-5][0-9]|60)$/.test(sessionDurationInput)}
                onPress={() => handleSaveSessionDuration(Number(sessionDurationInput) * 60)}
                style={styles.saveDurationButton}
              />
            </View>
            {sessionError ? <AppText size="xs" color="error">{sessionError}</AppText> : null}
            <SecondaryButton
              title="Done"
              onPress={() => setSessionSettingsOpen(false)}
              disabled={sessionSaving}
              style={styles.securityButton}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={conversationHistoryOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setConversationHistoryOpen(false)}
      >
        <View style={styles.historyOverlay}>
          <View style={styles.historySheet}>
            <View style={styles.historyHeader}>
              <View style={styles.historyHeadingIcon}>
                <Ionicons name="chatbubbles-outline" size={20} color={theme.colors.primaryBlue} />
              </View>
              <View style={styles.historyHeadingText}>
                <AppText size="lg" weight="bold" color="navy">Chat history</AppText>
                <AppText size="xs" color="secondary">Conversations stay on this screen session.</AppText>
              </View>
              <Pressable
                onPress={() => setConversationHistoryOpen(false)}
                style={styles.closeHistoryButton}
                accessibilityRole="button"
                accessibilityLabel="Close conversation history"
              >
                <Ionicons name="close" size={22} color={theme.colors.secondaryText} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.historyScroll}
              contentContainerStyle={styles.historyContent}
              keyboardShouldPersistTaps="handled"
            >
              {activeConversation ? (
                <View style={styles.historySection}>
                  <AppText size="xs" weight="bold" color="secondary" style={styles.historySectionTitle}>
                    CURRENT CONVERSATION
                  </AppText>
                  <View style={styles.conversationCard}>
                    <View style={styles.conversationCardTop}>
                      <View style={styles.conversationIcon}>
                        <Ionicons name="chatbubble-outline" size={17} color={theme.colors.primaryBlue} />
                      </View>
                      <View style={styles.conversationInfo}>
                        <AppText size="sm" weight="semibold" color="navy" numberOfLines={2}>
                          {activeConversation.title}
                        </AppText>
                        <AppText size="xs" color="secondary">
                          {activeConversation.messages.length} message{activeConversation.messages.length === 1 ? '' : 's'}
                          {formatConversationDate(activeConversation.updatedAt)
                            ? ` · ${formatConversationDate(activeConversation.updatedAt)}`
                            : ''}
                        </AppText>
                      </View>
                      <AppText size="xs" weight="semibold" color="brand">Active</AppText>
                    </View>
                    <SecondaryButton
                      title="Archive conversation"
                      onPress={handleArchiveActiveConversation}
                      disabled={isThinking}
                      style={styles.conversationAction}
                    />
                  </View>
                </View>
              ) : null}

              <View style={styles.historySection}>
                <AppText size="xs" weight="bold" color="secondary" style={styles.historySectionTitle}>
                  ARCHIVED CONVERSATIONS
                </AppText>
                {archivedConversations.length === 0 ? (
                  <View style={styles.emptyHistory}>
                    <View style={styles.emptyHistoryIcon}>
                      <Ionicons name="time-outline" size={24} color={theme.colors.secondaryText} />
                    </View>
                    <AppText size="sm" weight="semibold" color="navy">No archived conversations</AppText>
                    <AppText size="xs" color="secondary" align="center" style={styles.emptyHistoryText}>
                      Start a new chat or archive the current conversation to see it here.
                    </AppText>
                  </View>
                ) : archivedConversations.map((conversation) => {
                  const lastMessage = conversation.messages[conversation.messages.length - 1];
                  return (
                    <View key={conversation.id} style={styles.conversationCard}>
                      <View style={styles.conversationCardTop}>
                        <View style={styles.conversationIcon}>
                          <Ionicons name="chatbubble-outline" size={17} color={theme.colors.deepNavy} />
                        </View>
                        <View style={styles.conversationInfo}>
                          <AppText size="sm" weight="semibold" color="navy" numberOfLines={2}>
                            {conversation.title}
                          </AppText>
                          <AppText size="xs" color="secondary" numberOfLines={2}>
                            {lastMessage?.text || 'No messages'}
                          </AppText>
                          <AppText size="xs" color="muted">
                            {conversation.messages.length} message{conversation.messages.length === 1 ? '' : 's'}
                            {formatConversationDate(conversation.updatedAt)
                              ? ` · ${formatConversationDate(conversation.updatedAt)}`
                              : ''}
                          </AppText>
                        </View>
                      </View>
                      <PrimaryButton
                        title="Reopen conversation"
                        onPress={() => handleReopenConversation(conversation.id)}
                        disabled={isThinking}
                        style={styles.conversationAction}
                      />
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.historyFooter}>
              <PrimaryButton
                title="New conversation"
                leftIcon={<Ionicons name="add" size={18} color={theme.colors.white} />}
                onPress={() => {
                  setConversationHistoryOpen(false);
                  handleNewConversation();
                }}
                disabled={isThinking}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.layout.screenPadding,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.white,
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  headerBrandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: theme.spacing.sm,
  },
  headerLeft: {
    flex: 1,
  },
  workspaceBody: {
    flex: 1,
  },
  workspaceBodyWide: {
    flexDirection: 'row',
  },
  sidebar: {
    width: 260,
    backgroundColor: theme.colors.white,
    borderRightWidth: 1,
    borderRightColor: theme.colors.border,
    padding: 12,
  },
  sidebarNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 10,
    backgroundColor: theme.colors.primaryBlue,
    marginBottom: 12,
  },
  sidebarItem: {
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
  },
  sidebarItemActive: {
    backgroundColor: theme.colors.lightBlue,
  },
  chatColumn: {
    flex: 1,
  },
  chatColumnWide: {
    maxWidth: 780,
    alignSelf: 'center',
    width: '100%',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primaryBlue,
  },
  newChatButton: {
    width: 38,
    height: 38,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.subtle,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  sessionStatusBar: {
    minHeight: 32,
    paddingHorizontal: theme.layout.screenPadding,
    paddingVertical: 5,
    backgroundColor: theme.colors.background,
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  sessionStatusText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  historyButton: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  historyCount: {
    minWidth: 18,
    height: 18,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  disabledButton: {
    opacity: 0.5,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: theme.layout.screenPadding,
    paddingVertical: theme.spacing.md,
  },
  securityOverlay: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 26, 66, 0.48)',
    padding: theme.spacing.md,
  },
  securityDialogWrap: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  securityDialog: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.lg,
    ...theme.shadows.card,
  },
  securityTitle: {
    marginBottom: theme.spacing.xs,
  },
  securityDescription: {
    marginBottom: theme.spacing.lg,
  },
  securityButton: {
    marginTop: theme.spacing.sm,
  },
  activeSessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: '#ECFDF3',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  endSessionButton: {
    height: 34,
    paddingHorizontal: theme.spacing.sm,
    marginLeft: 'auto',
  },
  sessionLockedNote: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  durationLabel: {
    marginBottom: theme.spacing.sm,
  },
  durationOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  durationChip: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.full,
  },
  durationChipSelected: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primaryBlue,
  },
  customDurationLabel: {
    marginBottom: theme.spacing.xs,
  },
  customDurationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  durationInputContainer: {
    flex: 1,
    marginBottom: 0,
  },
  durationInput: {
    textAlign: 'center',
  },
  saveDurationButton: {
    minWidth: 88,
  },
  securityError: {
    marginBottom: theme.spacing.sm,
  },
  recoveryKeyBox: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.background,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  recoveryKeyText: {
    textAlign: 'center',
    letterSpacing: 1,
  },
  historyOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(7, 26, 66, 0.48)',
  },
  historySheet: {
    maxHeight: '88%',
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.layout.screenPadding,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  historyHeadingIcon: {
    width: 42,
    height: 42,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.sm,
  },
  historyHeadingText: {
    flex: 1,
  },
  closeHistoryButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.white,
  },
  historyScroll: {
    flexShrink: 1,
  },
  historyContent: {
    paddingHorizontal: theme.layout.screenPadding,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.lg,
  },
  historySection: {
    gap: theme.spacing.sm,
  },
  historySectionTitle: {
    letterSpacing: 0.7,
  },
  conversationCard: {
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    ...theme.shadows.subtle,
  },
  conversationCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  conversationIcon: {
    width: 34,
    height: 34,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conversationInfo: {
    flex: 1,
    gap: 3,
  },
  conversationAction: {
    marginTop: theme.spacing.sm,
  },
  emptyHistory: {
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xl,
  },
  emptyHistoryIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
  },
  emptyHistoryText: {
    marginTop: theme.spacing.xs,
    maxWidth: 260,
  },
  historyFooter: {
    paddingHorizontal: theme.layout.screenPadding,
    paddingTop: theme.spacing.sm,
    borderTopWidth: theme.layout.borderWidth,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
});

