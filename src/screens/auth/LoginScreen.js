import React, { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppText,
  AppTextInput,
  AuthHeader,
  FadeSlideIn,
  PrimaryButton,
  SecondaryButton,
} from '../../components';
import { API_BASE_URL, AUTH_ENDPOINTS } from '../../config/api';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/apiClient';
import { theme } from '../../theme';

const GOOGLE_WEB_CLIENT_ID =
  '472312441710-ujqjsre59p65fo91s8je9gg4654s7r84.apps.googleusercontent.com';

WebBrowser.maybeCompleteAuthSession();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen({ navigation }) {
  const { login, loginWithToken } = useAuth();
  const insets = useSafeAreaInsets();
  const passwordRef = useRef(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Email is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleLogin = async () => {
    if (submitting) return;
    setApiError('');
    if (!validate()) return;

    const trimmedEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
    } catch (err) {
      if (err?.status === 403 && err?.code === 'EMAIL_NOT_VERIFIED') {
        navigation.navigate('VerifyEmail', {
          email: trimmedEmail,
          deliveryStatus: 'sent',
        });
        return;
      }
      setApiError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    Alert.alert(
      'Password Reset Unavailable',
      'Password reset is not yet enabled on the MngWell backend API. Please contact support if you need help accessing your account.'
    );
  };

  const extractOAuthParams = (url) => {
    const parsed = Linking.parse(url);
    let oauthError = parsed?.queryParams?.oauthError;
    let oauthToken = parsed?.queryParams?.token;
    if (!oauthToken && !oauthError && typeof url === 'string' && url.includes('?')) {
      const queryPart = url.split('?')[1].split('#')[0];
      const sp = new URLSearchParams(queryPart);
      oauthError = sp.get('oauthError') || undefined;
      oauthToken = sp.get('token') || undefined;
    }
    return { oauthError, oauthToken };
  };

  const generateMobileSessionId = () => {
    let hex = '';
    for (let i = 0; i < 32; i += 1) {
      hex += Math.floor(Math.random() * 16).toString(16);
    }
    return hex;
  };

  const tryNativeGoogleSignIn = async () => {
    let GoogleSignin;
    let statusCodes;
    try {
      const mod = require('@react-native-google-signin/google-signin');
      GoogleSignin = mod?.GoogleSignin;
      statusCodes = mod?.statusCodes;
      if (!GoogleSignin) return { usedNative: false };
      GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
        offlineAccess: false,
      });
    } catch {
      // Native Google Sign-In module is not available in Expo Go; use browser OAuth fallback.
      return { usedNative: false };
    }

    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const signInRes = await GoogleSignin.signIn();
      if (signInRes?.type === 'cancelled') {
        return { usedNative: true, cancelled: true };
      }
      const idToken =
        signInRes?.data?.idToken ||
        signInRes?.idToken ||
        (await GoogleSignin.getTokens().catch(() => ({})))?.idToken;

      if (!idToken) {
        throw new Error('Google Sign-In did not return an ID token.');
      }

      const authRes = await apiRequest(AUTH_ENDPOINTS.GOOGLE_MOBILE, {
        method: 'POST',
        body: { idToken },
      });
      if (!authRes?.token) {
        throw new Error('Unable to complete Google Sign-In on the server.');
      }
      await loginWithToken(String(authRes.token));
      return { usedNative: true, success: true };
    } catch (err) {
      if (statusCodes && err?.code === statusCodes.SIGN_IN_CANCELLED) {
        return { usedNative: true, cancelled: true };
      }
      throw err;
    }
  };

  const handleGoogleLogin = async () => {
    if (submitting || googleSubmitting) return;
    setApiError('');
    setGoogleSubmitting(true);

    let handled = false;
    let linkSub = null;
    let pollTimer = null;

    const stopTimers = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      linkSub?.remove?.();
      linkSub = null;
    };

    const processCallbackUrl = async (url) => {
      if (!url || handled) return false;
      const { oauthError, oauthToken } = extractOAuthParams(url);
      if (!oauthError && !oauthToken) return false;
      handled = true;
      stopTimers();
      if (oauthError) {
        setApiError(String(oauthError));
        return true;
      }
      if (oauthToken) {
        await loginWithToken(String(oauthToken));
        return true;
      }
      return false;
    };

    try {
      const nativeResult = await tryNativeGoogleSignIn();
      if (nativeResult.usedNative) {
        handled = true;
        return;
      }

      const mobileSessionId = generateMobileSessionId();
      const redirectUrl = Linking.createURL('auth/google/callback');
      const authUrl = `${API_BASE_URL}${AUTH_ENDPOINTS.GOOGLE}?mobileRedirect=${encodeURIComponent(
        redirectUrl
      )}&mobileSessionId=${encodeURIComponent(mobileSessionId)}`;

      linkSub = Linking.addEventListener('url', ({ url }) => {
        processCallbackUrl(url)
          .then((matched) => {
            if (matched) {
              WebBrowser.dismissAuthSession?.();
              WebBrowser.dismissBrowser?.();
            }
          })
          .catch((err) => {
            setApiError(err?.message || 'Unable to sign in with Google. Please try again.');
          });
      });

      // Poll one-time session so Expo Go works even if Chrome Custom Tabs blocks exp:// deep links
      pollTimer = setInterval(async () => {
        if (handled) return;
        try {
          const res = await fetch(
            `${API_BASE_URL}${AUTH_ENDPOINTS.GOOGLE_MOBILE_SESSION(mobileSessionId)}`
          );
          if (!res.ok) return;
          const data = await res.json();
          if (handled) return;
          if (data?.status === 'ready' && data?.token) {
            handled = true;
            stopTimers();
            WebBrowser.dismissAuthSession?.();
            WebBrowser.dismissBrowser?.();
            await loginWithToken(String(data.token));
          } else if (data?.status === 'error') {
            handled = true;
            stopTimers();
            WebBrowser.dismissAuthSession?.();
            WebBrowser.dismissBrowser?.();
            setApiError(data?.error || 'Google Sign-In failed.');
          }
        } catch {
          // Ignore transient poll errors while user completes Google sign-in
        }
      }, 900);

      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      if (!handled && result.type === 'success' && result.url) {
        const matched = await processCallbackUrl(result.url);
        if (!matched) {
          setApiError('Google Sign-In did not return an authentication token.');
        }
      } else if (!handled) {
        // Final check in case callback finished right as browser closed
        try {
          const res = await fetch(
            `${API_BASE_URL}${AUTH_ENDPOINTS.GOOGLE_MOBILE_SESSION(mobileSessionId)}`
          );
          if (res.ok) {
            const data = await res.json();
            if (data?.status === 'ready' && data?.token) {
              handled = true;
              await loginWithToken(String(data.token));
              return;
            }
          }
        } catch {
          // Fall through to message
        }
        if (!handled) {
          setApiError(
            'Google Sign-In did not return to the app. Please try again or sign in with your email and password.'
          );
        }
      }
    } catch (err) {
      if (!handled) {
        setApiError(err?.message || 'Unable to sign in with Google. Please try again.');
      }
    } finally {
      stopTimers();
      setGoogleSubmitting(false);
    }
  };

  const handleEmailChange = (text) => {
    setEmail(text);
    if (errors.email) {
      setErrors((prev) => ({ ...prev, email: null }));
    }
  };

  const handlePasswordChange = (text) => {
    setPassword(text);
    if (errors.password) {
      setErrors((prev) => ({ ...prev, password: null }));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" backgroundColor={theme.colors.background} />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.mainContent}>
            <AuthHeader />

            <FadeSlideIn duration={240} offset={8}>
              <View style={styles.introBlock}>
                <AppText size="xxl" weight="bold" color="navy" style={styles.title}>
                  Welcome back
                </AppText>
                <AppText size="md" color="secondary" style={styles.subtitle}>
                  Your important records, all in one place.
                </AppText>
              </View>

              {apiError ? (
                <View style={styles.errorBanner}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={18}
                    color={theme.colors.error}
                    style={styles.errorIcon}
                  />
                  <AppText size="xs" color="error" style={styles.errorText}>
                    {apiError}
                  </AppText>
                </View>
              ) : null}

              <AppTextInput
                label="Email"
                value={email}
                onChangeText={handleEmailChange}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                editable={!submitting}
                error={errors.email}
              />

              <AppTextInput
                ref={passwordRef}
                label="Password"
                value={password}
                onChangeText={handlePasswordChange}
                placeholder="Enter your password"
                secureTextEntry
                autoComplete="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                editable={!submitting}
                error={errors.password}
                containerStyle={styles.passwordField}
              />

              <View style={styles.optionsRow}>
                <Pressable
                  onPress={() => setRememberMe((prev) => !prev)}
                  style={styles.rememberRow}
                  hitSlop={8}
                  disabled={submitting}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: rememberMe }}
                >
                  <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                    {rememberMe ? (
                      <Ionicons name="checkmark" size={13} color={theme.colors.white} />
                    ) : null}
                  </View>
                  <AppText size="sm" color="secondary">
                    Remember me
                  </AppText>
                </Pressable>

                <Pressable
                  onPress={handleForgotPassword}
                  hitSlop={8}
                  disabled={submitting}
                  accessibilityRole="button"
                >
                  <AppText size="sm" weight="semibold" color="brand">
                    Forgot password?
                  </AppText>
                </Pressable>
              </View>

              <PrimaryButton
                title="Login"
                onPress={handleLogin}
                loading={submitting}
                disabled={submitting}
                style={styles.loginButton}
              />

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <AppText size="xs" weight="medium" color="muted" style={styles.dividerText}>
                  OR
                </AppText>
                <View style={styles.dividerLine} />
              </View>

              <SecondaryButton
                title="Continue with Google"
                onPress={handleGoogleLogin}
                loading={googleSubmitting}
                disabled={submitting || googleSubmitting}
                leftIcon={
                  <Ionicons
                    name="logo-google"
                    size={18}
                    color={theme.colors.primaryText}
                  />
                }
                textStyle={styles.googleButtonText}
              />
            </FadeSlideIn>
          </View>

          <View style={styles.footer}>
            <AppText size="sm" color="secondary">
              Don&apos;t have an account?{' '}
            </AppText>
            <Pressable
              onPress={() => navigation.navigate('Signup')}
              hitSlop={10}
              disabled={submitting}
            >
              <AppText size="sm" weight="semibold" color="brand">
                Sign up
              </AppText>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  mainContent: {
    width: '100%',
  },
  introBlock: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: theme.spacing.md,
  },
  errorIcon: {
    marginRight: 8,
  },
  errorText: {
    flex: 1,
  },
  passwordField: {
    marginBottom: 14,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.25,
    borderColor: '#CBD5E1',
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  checkboxChecked: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  loginButton: {
    marginBottom: 20,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.border,
  },
  dividerText: {
    marginHorizontal: 12,
    letterSpacing: 0.6,
  },
  googleButtonText: {
    color: theme.colors.primaryText,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
});
