export const INITIAL_SUGGESTIONS = [
  'Which of my documents expire soon?',
  'Help me understand my insurance policy.',
  'What do I need to renew next?',
  'Show me my important upcoming deadlines.',
];

export const MOCK_RESPONSES = {
  expiry: {
    text: 'You have 3 records that may need attention soon.',
    structuredItems: [
      { label: 'Passport', detail: '28 December 2026' },
      { label: 'Health Insurance', detail: '5 January 2027' },
      { label: 'Vehicle Registration', detail: '15 January 2027' },
    ],
    actionCta: { label: 'View Documents', targetTab: 'Documents' },
    sourceRef: {
      documentId: 'doc-1',
      name: 'Passport - Alex Morgan',
      category: 'Identity',
    },
    followUps: ['What should I renew next?', 'Tell me more'],
  },
  insurance: {
    text: 'Your insurance policy contains important details about your coverage, policy period and renewal date.',
    structuredItems: [
      { label: 'Provider', detail: 'BlueCross Shield' },
      { label: 'Policy Number', detail: 'HLTH-883920' },
      { label: 'Renewal Date', detail: '5 January 2027' },
    ],
    sourceRef: {
      documentId: 'doc-4',
      name: 'Health Insurance Policy',
      category: 'Insurance',
    },
    followUps: ['How do I renew it?', 'Which of my documents expire soon?'],
  },
  renewal: {
    text: 'Your passport renewal is currently one of the important upcoming responsibilities.',
    structuredItems: [
      { label: 'Record', detail: 'Passport - Alex Morgan' },
      { label: 'Due Date', detail: '28 December 2026' },
    ],
    sourceRef: {
      documentId: 'doc-1',
      name: 'Passport - Alex Morgan',
      category: 'Identity',
    },
    followUps: ['How do I renew it?', 'Show me my important upcoming deadlines.'],
  },
  deadlines: {
    text: 'Here are your upcoming deadlines based on your saved records.',
    structuredItems: [
      { label: 'Passport Renewal', detail: '28 December 2026' },
      { label: 'Health Insurance Policy', detail: '5 January 2027' },
      { label: 'Driver License Renewal', detail: '18 January 2027' },
    ],
    actionCta: { label: 'View Documents', targetTab: 'Documents' },
    followUps: ['Which of my documents expire soon?', 'What should I renew next?'],
  },
  default: {
    text: 'I can help you check upcoming expirations, understand saved policies, and review your responsibilities. Try asking about your passport, insurance, or upcoming deadlines.',
    structuredItems: [],
    followUps: [
      'Which of my documents expire soon?',
      'Help me understand my insurance policy.',
    ],
  },
};

