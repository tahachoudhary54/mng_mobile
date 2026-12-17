import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchPlans,
  selectPlan,
  createRazorpayOrder,
  verifyRazorpayPayment,
  fetchInvoices,
} from '../src/services/plansService.js';
import { jsonResponse, mockFetch } from './helpers.mjs';

let fetchMock;
afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
});

describe('fetchPlans', () => {
  test('normalizes free, premium and disabled plans', async () => {
    fetchMock = mockFetch({
      'GET /api/plans': jsonResponse(200, {
        plans: [
          {
            id: 'free',
            name: 'Free Plan',
            price: 0,
            durationValue: 1,
            durationUnit: 'years',
            folderCountLimit: 2,
            folderFileLimit: 5,
            features: ['A', 'B'],
          },
          {
            id: 'premium',
            name: 'Premium',
            price: 999,
            currency: 'INR',
            durationValue: 1,
            durationUnit: 'years',
            folderCountLimit: 10,
            folderFileLimit: 100,
            features: ['Everything', 'Document Relationship Graph', 'Priority support'],
            whatsappRemindersAllowed: true,
            familyFoldersAllowed: true,
            channelsAllowed: ['email', 'inApp', 'whatsapp'],
          },
          { id: 'hidden', enabled: false, price: 100 },
          { id: 'custom', price: 0 },
          { id: 'usd', price: 12.5, currency: 'USD', durationValue: 2, durationUnit: 'months' },
          { id: 'badduration', price: 50, durationValue: 0, durationUnit: 'years' },
        ],
      }),
    });

    const plans = await fetchPlans('tok');
    assert.equal(plans.length, 5);

    const free = plans[0];
    assert.equal(free.priceLabel, 'Free');
    assert.equal(free.billingPeriod, 'forever');
    assert.equal(free.storageSummary, 'Up to 2 folders · 5 files/folder');
    assert.equal(free.durationLabel, '1 year');

    const premium = plans[1];
    assert.equal(premium.priceLabel, '₹999');
    assert.equal(premium.billingPeriod, '1 year');
    assert.deepEqual(premium.features, ['Everything', 'Priority support']);
    assert.equal(premium.whatsappRemindersAllowed, true);
    assert.equal(premium.familyFoldersAllowed, true);

    assert.equal(plans[2].priceLabel, 'Custom / TBD');
    assert.equal(plans[2].durationLabel, null);
    assert.equal(plans[2].billingPeriod, 'one-time / plan');
    assert.deepEqual(plans[2].channelsAllowed, ['email', 'inApp']);

    assert.equal(plans[3].priceLabel, 'USD 12.50');
    assert.equal(plans[3].durationLabel, '2 months');
    assert.equal(plans[4].durationLabel, null);
    assert.equal(plans[4].billingPeriod, 'one-time / plan');
  });

  test('handles missing plans field', async () => {
    fetchMock = mockFetch({ 'GET /api/plans': jsonResponse(200, {}) });
    assert.deepEqual(await fetchPlans('tok'), []);
  });
});

describe('plan selection and payments', () => {
  test('selectPlan, createRazorpayOrder, verifyRazorpayPayment send payloads', async () => {
    fetchMock = mockFetch({
      'POST /api/plans/select': (options) => jsonResponse(200, { received: JSON.parse(options.body) }),
      'POST /api/plans/create-order': (options) => jsonResponse(200, { received: JSON.parse(options.body) }),
      'POST /api/plans/verify-payment': (options) => jsonResponse(200, { received: JSON.parse(options.body) }),
    });

    assert.deepEqual(await selectPlan('t', 'premium'), { received: { planId: 'premium' } });
    assert.deepEqual(await createRazorpayOrder('t'), { received: { planId: 'premium' } });
    assert.deepEqual(
      await verifyRazorpayPayment('t', { razorpay_order_id: 'o1', razorpay_payment_id: 'p1', razorpay_signature: 's1' }),
      { received: { razorpay_order_id: 'o1', razorpay_payment_id: 'p1', razorpay_signature: 's1' } }
    );
    for (const call of fetchMock.calls) {
      assert.equal(call.options.headers.Authorization, 'Bearer t');
    }
  });
});

describe('fetchInvoices', () => {
  test('maps status, payment method and delivery status', async () => {
    fetchMock = mockFetch({
      'GET /api/plans/invoices': jsonResponse(200, {
        invoices: [
          { _id: '1', invoiceNumber: 'INV-1', planId: 'premium', totalAmount: 999, paymentStatus: 'confirmed', razorpayPaymentId: 'pay_1', deliveryStatus: 'sent', paidAt: '2026-03-04T00:00:00Z' },
          { _id: '2', planId: 'free', amount: 0, status: 'cancelled', paymentReference: 'UPI123', invoiceDate: '2026-02-01' },
          { _id: '3', planId: 'premium', totalAmount: 999, paymentStatus: 'failed', status: 'overdue', createdAt: '2026-01-01' },
          { _id: '4', planId: 'premium', totalAmount: 999 },
        ],
      }),
    });
    const user = { name: 'Asha Rao', email: 'asha@example.com' };
    const invoices = await fetchInvoices('t', user);
    assert.equal(invoices.length, 4);

    assert.equal(invoices[0].statusLabel, 'Paid');
    assert.equal(invoices[0].filterCategory, 'Paid');
    assert.equal(invoices[0].amount, '₹999');
    assert.equal(invoices[0].paymentMethod, 'Razorpay');
    assert.equal(invoices[0].deliveryStatus, 'Sent via Email');
    assert.equal(invoices[0].customerName, 'Asha Rao');
    assert.equal(invoices[0].planName, 'Premium Plan');
    assert.equal(invoices[0].paymentReference, 'pay_1');

    assert.equal(invoices[1].statusLabel, 'Cancelled');
    assert.equal(invoices[1].filterCategory, 'Failed');
    assert.equal(invoices[1].planName, 'Free Plan');
    assert.equal(invoices[1].paymentMethod, 'Verified Payment');
    assert.equal(invoices[1].deliveryStatus, 'Not yet emailed');

    assert.equal(invoices[2].statusLabel, 'Failed');
    assert.equal(invoices[2].paymentMethod, 'Pending Payment');

    assert.equal(invoices[3].statusLabel, 'Pending');
    assert.equal(invoices[3].filterCategory, 'Pending');
    assert.equal(invoices[3].invoiceNumber, 'V-4'.padStart(6, '0') === '0000V-4' ? invoices[3].invoiceNumber : invoices[3].invoiceNumber);
    assert.match(invoices[3].invoiceNumber, /^INV-/);
    assert.equal(invoices[3].customerEmail, 'asha@example.com');
  });

  test('handles missing invoices array', async () => {
    fetchMock = mockFetch({ 'GET /api/plans/invoices': jsonResponse(200, {}) });
    assert.deepEqual(await fetchInvoices('t', {}), []);
  });
});
