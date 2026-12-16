import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, SafeAreaView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { WebView } from 'react-native-webview';
import {
  AppCard,
  AppText,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  createRazorpayOrder,
  selectPlan,
  verifyRazorpayPayment,
} from '../../services/plansService';
import { theme } from '../../theme';

function buildRazorpayCheckoutHtml({ order, user }) {
  const options = {
    key: order.key_id,
    amount: order.amount,
    currency: order.currency || 'INR',
    name: 'MngWell',
    description: 'MngWell Premium Plan',
    order_id: order.order_id,
    prefill: {
      name: user?.name || '',
      email: user?.email || '',
      contact: user?.phone || '',
    },
    theme: {
      color: '#1557E8',
    },
  };

  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
    <style>
      body {
        margin: 0;
        padding: 24px;
        font-family: -apple-system, BlinkMacSystemFont, sans-serif;
        background: #F8F9FC;
        color: #071A42;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        text-align: center;
      }
      .status { font-size: 14px; color: #596273; }
    </style>
  </head>
  <body>
    <div class="status">Opening secure Razorpay checkout...</div>
    <script>
      function post(data) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify(data));
        }
      }
      window.addEventListener('load', function () {
        if (typeof Razorpay === 'undefined') {
          post({ type: 'error', message: 'Could not load Razorpay checkout.' });
          return;
        }
        var opts = ${JSON.stringify(options)};
        opts.handler = function (response) {
          post({ type: 'success', payload: response });
        };
        opts.modal = {
          ondismiss: function () {
            post({ type: 'dismiss' });
          }
        };
        var rzp = new Razorpay(opts);
        rzp.on('payment.failed', function (resp) {
          var desc = (resp && resp.error && resp.error.description) || 'Payment failed.';
          post({ type: 'failed', message: desc });
        });
        rzp.open();
      });
    </script>
  </body>
</html>`;
}

export default function PlanDetailsScreen({ navigation, route }) {
  const { token, user, logout, refreshUser } = useAuth();
  const { plan, plans = [], currentPlanId: paramPlanId } = route.params;
  const currentPlanId = user?.planId || paramPlanId || 'free';
  const isCurrent = plan.id === currentPlanId;
  const currentPlan = plans.find((p) => p.id === currentPlanId);

  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [checkoutOrder, setCheckoutOrder] = useState(null);

  const checkoutHtml = useMemo(() => {
    if (!checkoutOrder) return '';
    return buildRazorpayCheckoutHtml({ order: checkoutOrder, user });
  }, [checkoutOrder, user]);

  const handlePlanAction = async () => {
    if (!token || submitting || verifying) return;

    if (plan.id === 'free') {
      setSubmitting(true);
      try {
        await selectPlan(token, 'free');
        await refreshUser?.();
        Alert.alert('Plan Updated', 'Your account is now on the Free Plan.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        Alert.alert(
          'Could Not Update Plan',
          err?.message || 'Unable to process your plan selection right now.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Direct Razorpay Checkout for Premium Plan
    setSubmitting(true);
    try {
      const order = await createRazorpayOrder(token, 'premium');
      if (!order?.order_id || !order?.key_id) {
        throw new Error('Invalid Razorpay order response.');
      }
      setCheckoutOrder(order);
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        logout?.();
        return;
      }
      Alert.alert(
        'Checkout Unavailable',
        err?.message || 'Could not start Razorpay checkout right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleWebViewMessage = async (event) => {
    let parsed;
    try {
      parsed = JSON.parse(event?.nativeEvent?.data || '{}');
    } catch {
      return;
    }

    if (parsed.type === 'dismiss') {
      setCheckoutOrder(null);
      return;
    }

    if (parsed.type === 'failed' || parsed.type === 'error') {
      setCheckoutOrder(null);
      Alert.alert('Payment Failed', parsed.message || 'Could not complete payment.');
      return;
    }

    if (parsed.type === 'success' && parsed.payload) {
      setCheckoutOrder(null);
      setVerifying(true);
      try {
        await verifyRazorpayPayment(token, parsed.payload);
        await refreshUser?.();
        Alert.alert(
          'Upgraded to Premium',
          'Your payment is confirmed and your account is now on the Premium Plan.',
          [
            {
              text: 'View Billing History',
              onPress: () => navigation.replace('BillingHistory'),
            },
            { text: 'Done', onPress: () => navigation.goBack() },
          ]
        );
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          logout?.();
          return;
        }
        Alert.alert(
          'Verification Failed',
          err?.message || 'Payment could not be verified. Please contact support.'
        );
      } finally {
        setVerifying(false);
      }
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
        <AppText size="lg" weight="bold" color="navy">
          {plan.name}
        </AppText>
      </View>

      <AppCard style={styles.card}>
        <AppText size="xxl" weight="bold" color="navy">
          {plan.priceLabel}
          <AppText size="sm" color="secondary">
            {' '}
            / {plan.billingPeriod}
          </AppText>
        </AppText>
        <AppText size="xs" color="secondary" style={styles.meta}>
          {plan.storageSummary}
        </AppText>

        <AppText size="sm" weight="semibold" color="navy" style={styles.sectionTitle}>
          Included Features
        </AppText>
        {plan.features.map((feat) => (
          <View key={feat} style={styles.featureRow}>
            <Ionicons
              name="checkmark-circle"
              size={16}
              color={theme.colors.primaryBlue}
            />
            <AppText size="sm" color="primary" style={styles.featureText}>
              {feat}
            </AppText>
          </View>
        ))}
      </AppCard>

      {!isCurrent && currentPlan ? (
        <AppCard style={styles.card}>
          <AppText size="sm" weight="semibold" color="navy" style={styles.sectionTitle}>
            Comparison with Current Plan ({currentPlan.name})
          </AppText>
          <View style={styles.compareRow}>
            <AppText size="xs" color="secondary">
              Current Limits
            </AppText>
            <AppText size="xs" weight="medium" color="primary">
              {currentPlan.storageSummary}
            </AppText>
          </View>
          <View style={styles.compareRow}>
            <AppText size="xs" color="secondary">
              {plan.name} Limits
            </AppText>
            <AppText size="xs" weight="semibold" color="brand">
              {plan.storageSummary}
            </AppText>
          </View>
        </AppCard>
      ) : null}

      {!isCurrent ? (
        currentPlanId === 'premium' && plan.id === 'free' ? (
          <AppCard style={styles.card}>
            <AppText size="xs" color="secondary">
              Your Premium Plan is currently active. You will automatically return to the Free Plan when your Premium term expires.
            </AppText>
          </AppCard>
        ) : (
          <PrimaryButton
            title={
              verifying
                ? 'Verifying Payment...'
                : submitting
                ? 'Opening Checkout...'
                : plan.id === 'free'
                ? 'Switch to Free Plan'
                : `Pay ${plan.priceLabel} & Upgrade`
            }
            onPress={handlePlanAction}
            loading={submitting || verifying}
            disabled={submitting || verifying}
          />
        )
      ) : null}

      {/* In-app Razorpay Checkout Modal */}
      <Modal
        visible={Boolean(checkoutOrder)}
        animationType="slide"
        onRequestClose={() => setCheckoutOrder(null)}
      >
        <SafeAreaView style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <AppText size="md" weight="bold" color="navy">
              Razorpay Checkout
            </AppText>
            <Pressable
              onPress={() => setCheckoutOrder(null)}
              style={styles.closeBtn}
              accessibilityLabel="Close checkout"
            >
              <Ionicons name="close" size={20} color={theme.colors.deepNavy} />
            </Pressable>
          </View>
          {checkoutHtml ? (
            <WebView
              source={{ html: checkoutHtml, baseUrl: 'https://mngwell.xyz' }}
              onMessage={handleWebViewMessage}
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              renderLoading={() => (
                <View style={styles.webLoading}>
                  <LoadingIndicator message="Loading Razorpay checkout..." />
                </View>
              )}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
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
  card: {
    marginBottom: theme.spacing.md,
    padding: theme.spacing.lg,
  },
  meta: {
    marginTop: 4,
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.xs,
  },
  featureText: {
    flex: 1,
  },
  compareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.white,
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webLoading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
