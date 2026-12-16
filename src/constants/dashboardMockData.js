export const DASHBOARD_USER = {
  firstName: 'Alex',
  fullName: 'Alex Morgan',
  initials: 'AM',
};

export const OVERVIEW_ZERO = [
  {
    id: 'total-documents',
    label: 'Total Documents',
    subtitle: 'Saved files',
    value: '0',
    icon: 'document-text-outline',
  },
  {
    id: 'active-records',
    label: 'Active Records',
    subtitle: 'Organized items',
    value: '0',
    icon: 'folder-open-outline',
  },
  {
    id: 'expiring-soon',
    label: 'Expiring Soon',
    subtitle: 'Next 30 days',
    value: '0',
    icon: 'time-outline',
  },
  {
    id: 'needs-attention',
    label: 'Needs Attention',
    subtitle: 'Action required',
    value: '0',
    icon: 'alert-circle-outline',
  },
];

export const OVERVIEW_EXISTING = [
  {
    id: 'total-documents',
    label: 'Total Documents',
    subtitle: 'Saved files',
    value: '48',
    icon: 'document-text-outline',
  },
  {
    id: 'active-records',
    label: 'Active Records',
    subtitle: 'Organized items',
    value: '36',
    icon: 'folder-open-outline',
  },
  {
    id: 'expiring-soon',
    label: 'Expiring Soon',
    subtitle: 'Next 30 days',
    value: '5',
    icon: 'time-outline',
  },
  {
    id: 'needs-attention',
    label: 'Needs Attention',
    subtitle: 'Action required',
    value: '3',
    icon: 'alert-circle-outline',
  },
];

export const ONBOARDING_STEPS = [
  {
    step: '01',
    title: 'Add your records',
    description:
      'Keep important documents, identity records, insurance policies and warranties organized.',
  },
  {
    step: '02',
    title: 'Stay informed',
    description:
      'Track expiry dates, renewals and upcoming responsibilities.',
  },
  {
    step: '03',
    title: 'Know what to do next',
    description:
      'Get helpful guidance and use Smart Helper to understand your records.',
  },
];

export const NEEDS_ATTENTION_ITEMS = [
  {
    id: 'na-1',
    name: 'Passport Renewal',
    category: 'Identity',
    deadline: 'Due Dec 28, 2026',
    status: 'Urgent',
    explanation: 'Your passport requires attention soon.',
    actionLabel: 'Review',
  },
  {
    id: 'na-2',
    name: 'Health Insurance Policy',
    category: 'Insurance',
    deadline: 'Due Jan 05, 2027',
    status: 'Action Required',
    explanation: 'Annual policy renewal window is open.',
    actionLabel: 'View Details',
  },
];

export const UPCOMING_DATES = [
  {
    id: 'date-1',
    title: 'Driver License Renewal',
    date: 'Jan 18, 2027',
    day: '18',
    month: 'JAN',
    category: 'Identity',
    status: 'Expiring Soon',
  },
  {
    id: 'date-2',
    title: 'Home Lease Agreement',
    date: 'Feb 01, 2027',
    day: '01',
    month: 'FEB',
    category: 'Housing',
    status: 'Upcoming',
  },
  {
    id: 'date-3',
    title: 'Annual Tax Filing',
    date: 'Apr 15, 2027',
    day: '15',
    month: 'APR',
    category: 'Finance',
    status: 'Scheduled',
  },
];

export const EXPLORE_MODULES = [
  {
    id: 'my-documents',
    title: 'My Documents',
    description:
      'Keep identity documents, vehicle records, insurance policies, warranties and other important files organized in one place.',
    cta: 'Explore Documents',
    icon: 'folder-outline',
    targetTab: 'Documents',
  },
  {
    id: 'smart-helper',
    title: 'Smart Helper',
    description:
      'Get assistance understanding your records and finding answers based on your saved information.',
    cta: 'Explore Smart Helper',
    icon: 'sparkles-outline',
    targetTab: 'Smart Helper',
  },
  {
    id: 'notifications',
    title: 'Notifications & Reminders',
    description:
      'Stay updated about upcoming expirations, important deadlines and account notifications.',
    cta: 'View Notifications',
    icon: 'notifications-outline',
    targetTab: 'Notifications',
  },
  {
    id: 'renewal-guidance',
    title: 'Renewal Guidance',
    description:
      'Understand renewal requirements and find helpful guidance for important documents and services.',
    cta: 'Explore Renewal Guidance',
    icon: 'compass-outline',
    targetTab: 'RenewalGuidance',
  },
  {
    id: 'my-assets',
    title: 'My Assets',
    description:
      'Track your vehicles, electronics, property, warranties and maintenance schedules.',
    cta: 'Explore My Assets',
    icon: 'cube-outline',
    targetTab: 'MyAssets',
  },
];
