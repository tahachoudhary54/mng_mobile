export const REMINDER_SCHEDULES = [
  '30 days before',
  '14 days before',
  '7 days before',
  '1 day before',
];

export const MOCK_REMINDERS = [
  {
    id: 'rem-1',
    documentId: 'doc-1',
    documentName: 'Passport - Alex Morgan',
    expiryDate: 'Dec 28, 2026',
    schedule: '30 days before',
    status: 'Active',
    channels: {
      email: true,
      website: true,
      whatsapp: false,
    },
  },
  {
    id: 'rem-2',
    documentId: 'doc-4',
    documentName: 'Health Insurance Policy',
    expiryDate: 'Jan 05, 2027',
    schedule: '14 days before',
    status: 'Active',
    channels: {
      email: true,
      website: true,
      whatsapp: false,
    },
  },
  {
    id: 'rem-3',
    documentId: 'doc-2',
    documentName: 'Driver License',
    expiryDate: 'Jan 18, 2027',
    schedule: '7 days before',
    status: 'Scheduled',
    channels: {
      email: true,
      website: false,
      whatsapp: false,
    },
  },
];

