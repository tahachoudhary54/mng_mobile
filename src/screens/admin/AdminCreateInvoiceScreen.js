import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AppCard,
  AppText,
  AppTextInput,
  LoadingIndicator,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '../../components';
import { useAuth } from '../../context/AuthContext';
import {
  createAdminInvoice,
  fetchAdminUsers,
} from '../../services/adminService';
import { theme } from '../../theme';

const CURRENCIES = ['INR', 'USD', 'EUR'];
const PLANS = ['premium', 'free'];

export default function AdminCreateInvoiceScreen({ navigation }) {
  const { token, logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userPickerOpen, setUserPickerOpen] = useState(false);

  const [selectedUser, setSelectedUser] = useState(null);
  const [planId, setPlanId] = useState('premium');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [description, setDescription] = useState('MngWell Premium Plan');
  const [service, setService] = useState('premium');
  const [currency, setCurrency] = useState('INR');
  const [amount, setAmount] = useState('');
  const [taxAmount, setTaxAmount] = useState('0');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let cancelled = false;
    async function loadUsers() {
      if (!token) return;
      try {
        const res = await fetchAdminUsers(token, { limit: 100 });
        if (!cancelled) {
          setUsers(res.users);
        }
      } catch (err) {
        if (!cancelled && (err?.status === 401 || err?.status === 403)) {
          logout?.();
        }
      } finally {
        if (!cancelled) setLoadingUsers(false);
      }
    }
    loadUsers();
    return () => {
      cancelled = true;
    };
  }, [token, logout]);

  const validate = () => {
    const next = {};
    if (!selectedUser) next.user = 'Please select a user.';
    if (!description.trim() || description.trim().length > 500) {
      next.description = 'Description is required (max 500 characters).';
    }
    const parsedAmount = Number(amount);
    if (amount.trim() === '' || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      next.amount = 'Enter a valid non-negative amount.';
    }
    const parsedTax = Number(taxAmount || 0);
    if (!Number.isFinite(parsedTax) || parsedTax < 0) {
      next.taxAmount = 'Tax must be a non-negative number.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (submitting || !validate()) return;

    Alert.alert(
      'Create Draft Invoice',
      `Create a draft invoice for ${selectedUser.name} (${currency} ${Number(amount) + Number(taxAmount || 0)})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create',
          onPress: async () => {
            setSubmitting(true);
            try {
              const created = await createAdminInvoice(token, {
                userId: selectedUser.id,
                planId,
                invoiceNumber: invoiceNumber.trim() || undefined,
                description: description.trim(),
                service: service.trim() || planId,
                currency,
                amount: Number(amount),
                taxAmount: Number(taxAmount || 0),
                invoiceDate: invoiceDate.trim() || undefined,
                dueDate: dueDate.trim() || undefined,
              });

              if (created) {
                navigation.replace('AdminInvoiceDetails', {
                  invoice: {
                    ...created,
                    customerName: selectedUser.name,
                    customerEmail: selectedUser.email,
                  },
                });
              } else {
                navigation.goBack();
              }
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                logout?.();
                return;
              }
              Alert.alert(
                'Could Not Create Invoice',
                err?.message || 'Unable to create invoice right now.'
              );
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScreenContainer scrollable edges={['top', 'bottom']}>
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
          Create Invoice
        </AppText>
      </View>

      <AppCard style={styles.card}>
        {/* Customer Picker */}
        <AppText size="xs" weight="semibold" color="secondary" style={styles.fieldLabel}>
          Customer
        </AppText>
        <Pressable
          onPress={() => setUserPickerOpen(true)}
          style={[styles.pickerBtn, errors.user && styles.pickerError]}
        >
          <AppText size="sm" color={selectedUser ? 'primary' : 'muted'}>
            {selectedUser
              ? `${selectedUser.name} (${selectedUser.email})`
              : 'Select user...'}
          </AppText>
          <Ionicons
            name="chevron-down"
            size={18}
            color={theme.colors.secondaryText}
          />
        </Pressable>
        {errors.user ? (
          <AppText size="xs" color="error" style={styles.errText}>
            {errors.user}
          </AppText>
        ) : null}

        {/* Plan */}
        <AppText size="xs" weight="semibold" color="secondary" style={styles.fieldLabel}>
          Plan
        </AppText>
        <View style={styles.chipsRow}>
          {PLANS.map((p) => {
            const active = planId === p;
            return (
              <Pressable
                key={p}
                onPress={() => setPlanId(p)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <AppText
                  size="xs"
                  weight="medium"
                  color={active ? 'inverse' : 'secondary'}
                >
                  {p === 'premium' ? 'Premium Plan' : 'Free Plan'}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppTextInput
          label="Description"
          value={description}
          onChangeText={(t) => {
            setDescription(t);
            if (errors.description) setErrors((p) => ({ ...p, description: null }));
          }}
          error={errors.description}
        />

        <AppTextInput
          label="Service Label (Optional)"
          value={service}
          onChangeText={setService}
          placeholder="Subscription / service"
        />

        <AppTextInput
          label="Invoice Number (Optional)"
          value={invoiceNumber}
          onChangeText={setInvoiceNumber}
          placeholder="Auto-generated if left blank"
        />

        {/* Currency */}
        <AppText size="xs" weight="semibold" color="secondary" style={styles.fieldLabel}>
          Currency
        </AppText>
        <View style={styles.chipsRow}>
          {CURRENCIES.map((c) => {
            const active = currency === c;
            return (
              <Pressable
                key={c}
                onPress={() => setCurrency(c)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <AppText
                  size="xs"
                  weight="medium"
                  color={active ? 'inverse' : 'secondary'}
                >
                  {c}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppTextInput
          label="Amount"
          value={amount}
          onChangeText={(t) => {
            setAmount(t);
            if (errors.amount) setErrors((p) => ({ ...p, amount: null }));
          }}
          keyboardType="decimal-pad"
          placeholder="0.00"
          error={errors.amount}
        />

        <AppTextInput
          label="Tax Amount"
          value={taxAmount}
          onChangeText={(t) => {
            setTaxAmount(t);
            if (errors.taxAmount) setErrors((p) => ({ ...p, taxAmount: null }));
          }}
          keyboardType="decimal-pad"
          placeholder="0"
          error={errors.taxAmount}
        />

        <AppTextInput
          label="Invoice Date (Optional, YYYY-MM-DD)"
          value={invoiceDate}
          onChangeText={setInvoiceDate}
          placeholder="YYYY-MM-DD"
        />

        <AppTextInput
          label="Due Date (Optional, YYYY-MM-DD)"
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="YYYY-MM-DD"
        />
      </AppCard>

      <PrimaryButton
        title={submitting ? 'Creating Draft...' : 'Save Draft Invoice'}
        onPress={handleSubmit}
        disabled={submitting}
      />

      {/* User Picker Modal */}
      <Modal
        visible={userPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setUserPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <AppCard style={styles.modalCard}>
            <AppText size="md" weight="bold" color="navy" style={styles.modalTitle}>
              Select Customer
            </AppText>
            {loadingUsers ? (
              <LoadingIndicator message="Loading users..." />
            ) : (
              <ScrollView style={styles.modalList}>
                {users.map((u) => (
                  <Pressable
                    key={u.id}
                    onPress={() => {
                      setSelectedUser(u);
                      setErrors((p) => ({ ...p, user: null }));
                      setUserPickerOpen(false);
                    }}
                    style={styles.userOption}
                  >
                    <AppText size="sm" weight="medium" color="primary">
                      {u.name}
                    </AppText>
                    <AppText size="xs" color="secondary">
                      {u.email}
                    </AppText>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <SecondaryButton
              title="Close"
              onPress={() => setUserPickerOpen(false)}
            />
          </AppCard>
        </View>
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
  },
  fieldLabel: {
    marginBottom: 6,
  },
  pickerBtn: {
    height: theme.layout.inputHeight,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.white,
    paddingHorizontal: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  pickerError: {
    borderColor: theme.colors.error,
  },
  errText: {
    marginTop: -theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  chip: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.background,
    borderWidth: theme.layout.borderWidth,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryBlue,
    borderColor: theme.colors.primaryBlue,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 19, 49, 0.45)',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    maxHeight: '75%',
  },
  modalTitle: {
    marginBottom: theme.spacing.sm,
  },
  modalList: {
    maxHeight: 280,
    marginBottom: theme.spacing.md,
  },
  userOption: {
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: theme.layout.borderWidth,
    borderBottomColor: theme.colors.border,
  },
});

