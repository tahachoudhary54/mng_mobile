import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from '../index';
import { theme } from '../../theme';

let speechRecognitionModule = null;
try {
  ({ ExpoSpeechRecognitionModule: speechRecognitionModule } = require('expo-speech-recognition'));
} catch {
  // Expo Go or an older installed binary does not include this native module.
}

export default function ChatInput({ value, onChangeText, onSend, disabled }) {
  const [isListening, setIsListening] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const voiceBaseRef = useRef('');
  const isMountedRef = useRef(true);
  const callbacksRef = useRef({ onChangeText, value });
  callbacksRef.current = { onChangeText, value };
  const isSendDisabled = disabled || !value.trim();

  useEffect(() => {
    isMountedRef.current = true;
    const subscriptions = [];

    if (speechRecognitionModule) {
      subscriptions.push(speechRecognitionModule.addListener('start', () => {
        if (!isMountedRef.current) return;
        setIsStarting(false);
        setIsListening(true);
      }));
      subscriptions.push(speechRecognitionModule.addListener('result', (event) => {
        if (!isMountedRef.current) return;
        const recognizedText = (event.results || [])
          .map((result) => result.transcript)
          .filter(Boolean)
          .join(' ')
          .trim();
        if (!recognizedText) return;
        const prefix = voiceBaseRef.current.trim();
        callbacksRef.current.onChangeText(prefix ? `${prefix} ${recognizedText}` : recognizedText);
      }));
      subscriptions.push(speechRecognitionModule.addListener('end', () => {
        if (!isMountedRef.current) return;
        setIsStarting(false);
        setIsListening(false);
      }));
      subscriptions.push(speechRecognitionModule.addListener('error', (event) => {
        if (!isMountedRef.current) return;
        setIsStarting(false);
        setIsListening(false);
        if (event.error === 'aborted') return;
        const message = event.error === 'not-allowed'
          ? 'Microphone or speech permission is off. Enable it in your device settings.'
          : event.error === 'no-speech' || event.error === 'speech-timeout'
            ? 'No speech was detected. Tap the microphone to try again.'
            : 'Voice input is unavailable right now. Please try again.';
        setVoiceError(message);
      }));
    }

    return () => {
      isMountedRef.current = false;
      try {
        speechRecognitionModule?.abort();
      } catch {
        // The native recognizer may not have been initialized in this session.
      }
      subscriptions.forEach((subscription) => subscription.remove());
    };
  }, []);

  const handleMicPress = async () => {
    if (!speechRecognitionModule) {
      setVoiceError('Voice input needs the updated MngWell app. Please install a build that includes speech recognition.');
      return;
    }
    if (isListening) {
      speechRecognitionModule.stop();
      return;
    }
    if (isStarting || disabled) return;

    setVoiceError('');
    setIsStarting(true);
    voiceBaseRef.current = value;
    try {
      const permission = await speechRecognitionModule.requestPermissionsAsync();
      if (!isMountedRef.current) return;
      if (!permission.granted) {
        setIsStarting(false);
        setVoiceError('Allow microphone and speech recognition access to use voice input.');
        return;
      }
      speechRecognitionModule.start({
        lang: 'en-US',
        interimResults: true,
        continuous: false,
        addsPunctuation: true,
        contextualStrings: ['MngWell', 'warranty', 'expiry', 'document'],
      });
    } catch {
      if (!isMountedRef.current) return;
      setIsStarting(false);
      setVoiceError('Voice input could not start. Please check microphone access and try again.');
    }
  };

  return (
    <View style={styles.outer}>
      {isListening || isStarting || voiceError ? (
        <View style={styles.statusRow} accessibilityLiveRegion="polite">
          <View style={[styles.statusDot, isListening && styles.statusDotActive]} />
          <AppText size="xs" color={voiceError ? 'error' : 'secondary'} style={styles.statusText}>
            {voiceError || (isListening ? 'Listening… Tap the microphone when you’re done.' : 'Starting voice input…')}
          </AppText>
          {voiceError ? (
            <Pressable onPress={() => setVoiceError('')} hitSlop={8} accessibilityLabel="Dismiss voice input message">
              <Ionicons name="close" size={17} color={theme.colors.secondaryText} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={styles.composerCard}>
        <TextInput
          value={value}
          onChangeText={(text) => {
            setVoiceError('');
            onChangeText(text);
          }}
          placeholder="Ask about your documents, expiry dates, or anything else…"
          placeholderTextColor={theme.colors.mutedText}
          multiline
          maxLength={500}
          editable={!disabled}
          returnKeyType="default"
          textAlignVertical="center"
          accessibilityLabel="Ask MngWell AI"
          style={styles.input}
        />
        <Pressable
          onPress={handleMicPress}
          disabled={disabled || isStarting}
          style={({ pressed }) => [
            styles.micButton,
            isListening && styles.micButtonActive,
            (disabled || isStarting) && styles.buttonDisabled,
            pressed && styles.buttonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={isListening ? 'Stop voice input' : 'Start voice input'}
          accessibilityState={{ selected: isListening, disabled: disabled || isStarting }}
        >
          <Ionicons
            name={isListening ? 'stop' : 'mic-outline'}
            size={20}
            color={isListening ? theme.colors.white : theme.colors.deepNavy}
          />
        </Pressable>
        <Pressable
          onPress={onSend}
          disabled={isSendDisabled}
          style={({ pressed }) => [
            styles.sendButton,
            isSendDisabled && styles.sendDisabled,
            pressed && !isSendDisabled && styles.sendPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          accessibilityState={{ disabled: isSendDisabled }}
        >
          <Ionicons name="arrow-up" size={20} color={theme.colors.white} />
        </Pressable>
      </View>
      <AppText size="xs" color="muted" style={styles.helperText}>
        MngWell AI can make mistakes. Check important details in your records.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    backgroundColor: theme.colors.background,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 7,
    paddingHorizontal: 4,
    gap: 7,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.secondaryText,
  },
  statusDotActive: {
    backgroundColor: '#DC2626',
  },
  statusText: {
    flex: 1,
    lineHeight: 17,
  },
  composerCard: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: '#D8DFEA',
    borderRadius: 24,
    paddingLeft: 16,
    paddingRight: 7,
    paddingVertical: 7,
    gap: 6,
    ...theme.shadows.subtle,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 116,
    fontSize: theme.typography.fontSize.sm,
    lineHeight: 20,
    color: theme.colors.primaryText,
    paddingTop: 10,
    paddingBottom: 8,
    paddingRight: 2,
  },
  micButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  micButtonActive: {
    backgroundColor: '#DC2626',
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.colors.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },
  sendPressed: {
    backgroundColor: theme.colors.secondaryBlue,
    transform: [{ scale: 0.96 }],
  },
  buttonPressed: {
    transform: [{ scale: 0.95 }],
  },
  sendDisabled: {
    opacity: 0.42,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  helperText: {
    textAlign: 'center',
    marginTop: 6,
  },
});
