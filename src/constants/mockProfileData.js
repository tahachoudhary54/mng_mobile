export const MOCK_USER = {
  fullName: 'Alex Morgan',
  initials: 'AM',
  email: 'alex.morgan@example.com',
  phone: '+1 555 234 8910',
  currentPlanId: 'plan-standard',
  currentPlanName: 'Standard',
  createdAt: 'January 10, 2026',
};

export const MOCK_PLANS = [
  {
    id: 'plan-free',
    name: 'Free',
    price: '$0',
    billingPeriod: 'forever',
    storage: '1 GB storage',
    renewalStatus: 'No renewal required',
    features: [
      'Up to 15 documents',
      'Basic expiry tracking',
      'Email & website reminders',
    ],
  },
  {
    id: 'plan-standard',
    name: 'Standard',
    price: '$9',
    billingPeriod: 'per month',
    storage: '15 GB storage',
    renewalStatus: 'Renews Feb 10, 2027',
    features: [
      'Unlimited documents & folders',
      'OCR document extraction',
      'Smart Helper assistant',
      'Email & website reminders',
    ],
  },
  {
    id: 'plan-premium',
    name: 'Premium',
    price: '$19',
    billingPeriod: 'per month',
    storage: '50 GB storage',
    renewalStatus: 'Available to upgrade',
    features: [
      'Everything in Standard',
      'WhatsApp expiry reminders',
      'Priority renewal guidance',
      'Family & asset sharing',
    ],
  },
];

export const INVOICE_FILTERS = ['All', 'Successful', 'Pending', 'Failed'];

export const MOCK_INVOICES = [
  {
    id: 'inv-1',
    invoiceNumber: 'INV-2026-0104',
    planName: 'Standard Plan',
    date: 'Dec 10, 2026',
    amount: '$9.00',
    status: 'Successful',
    paymentMethod: 'Card ending in 4242',
    customerName: 'Alex Morgan',
    customerEmail: 'alex.morgan@example.com',
  },
  {
    id: 'inv-2',
    invoiceNumber: 'INV-2026-0089',
    planName: 'Standard Plan',
    date: 'Nov 10, 2026',
    amount: '$9.00',
    status: 'Successful',
    paymentMethod: 'Card ending in 4242',
    customerName: 'Alex Morgan',
    customerEmail: 'alex.morgan@example.com',
  },
  {
    id: 'inv-3',
    invoiceNumber: 'INV-2026-0071',
    planName: 'Standard Plan',
    date: 'Oct 10, 2026',
    amount: '$9.00',
    status: 'Pending',
    paymentMethod: 'UPI',
    customerName: 'Alex Morgan',
    customerEmail: 'alex.morgan@example.com',
  },
];

