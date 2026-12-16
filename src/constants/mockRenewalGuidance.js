export const GUIDANCE_CATEGORIES = [
  'All',
  'Identity',
  'Driving & Vehicle',
  'Insurance',
  'Other',
];

export const MOCK_RENEWAL_GUIDANCE = [
  {
    id: 'rg-1',
    title: 'Passport Renewal',
    category: 'Identity',
    documentType: 'Passport',
    description: 'General steps to prepare and submit a passport renewal.',
    status: 'Expiring Soon',
    prepSummary: '4 items to prepare',
    disclaimer:
      'General guidance only. Always verify official requirements with your local issuing authority.',
    documentsToPrepare: [
      'Current passport',
      'Recent passport-sized photographs',
      'Completed renewal application form',
      'Proof of address or identity (if requested)',
    ],
    steps: [
      'Check your current passport expiry date and travel plans.',
      'Gather your current passport and supporting identity documents.',
      'Complete the renewal application and schedule an appointment if required.',
      'Submit your application and keep your receipt for tracking.',
    ],
    importantNotes: [
      'Many destinations require at least 6 months of passport validity.',
      'Update your new passport details in MngWell once received.',
    ],
    relatedDocumentId: 'doc-1',
    checklist: [
      { id: 'c1', label: 'Locate current passport', done: true },
      { id: 'c2', label: 'Take compliant passport photos', done: false },
      { id: 'c3', label: 'Complete renewal form', done: false },
      { id: 'c4', label: 'Submit application', done: false },
    ],
  },
  {
    id: 'rg-2',
    title: 'Driving Licence Renewal',
    category: 'Driving & Vehicle',
    documentType: 'Driving Licence',
    description: 'Checklist and preparation steps for renewing your driving licence.',
    status: 'Upcoming',
    prepSummary: '3 items to prepare',
    disclaimer:
      'General guidance only. Check your regional transport authority for exact rules.',
    documentsToPrepare: [
      'Existing driving licence',
      'Proof of residence',
      'Vision test or medical form (if applicable)',
    ],
    steps: [
      'Confirm whether you are eligible for online or in-person renewal.',
      'Prepare your current licence and proof of address.',
      'Complete any required vision screening and submit renewal.',
    ],
    importantNotes: [
      'Avoid driving with an expired licence.',
    ],
    relatedDocumentId: 'doc-2',
    checklist: [
      { id: 'c1', label: 'Check eligibility for online renewal', done: false },
      { id: 'c2', label: 'Prepare proof of address', done: false },
      { id: 'c3', label: 'Complete renewal submission', done: false },
    ],
  },
  {
    id: 'rg-3',
    title: 'Vehicle Insurance Renewal',
    category: 'Insurance',
    documentType: 'Vehicle Insurance',
    description: 'Review coverage and renew your vehicle insurance before expiry.',
    status: 'Active',
    prepSummary: '3 items to prepare',
    disclaimer:
      'General guidance only. Review your policy terms with your insurer.',
    documentsToPrepare: [
      'Current insurance policy number',
      'Vehicle registration details',
      'Updated mileage or driver information',
    ],
    steps: [
      'Review your current coverage limits and deductible.',
      'Compare renewal quotes if needed.',
      'Confirm renewal payment before the policy end date.',
    ],
    importantNotes: [
      'Keep your digital insurance card accessible in MngWell.',
    ],
    relatedDocumentId: 'doc-3',
    checklist: [
      { id: 'c1', label: 'Review current policy coverage', done: false },
      { id: 'c2', label: 'Confirm renewal terms', done: false },
    ],
  },
  {
    id: 'rg-4',
    title: 'Health Insurance Renewal',
    category: 'Insurance',
    documentType: 'Health Insurance',
    description: 'Steps to review benefits and renew your health coverage.',
    status: 'Action Required',
    prepSummary: '3 items to prepare',
    disclaimer:
      'General guidance only. Confirm plan details directly with your provider.',
    documentsToPrepare: [
      'Current policy ID and member card',
      'Updated dependent or beneficiary details',
      'Preferred payment method',
    ],
    steps: [
      'Review any changes in premiums or covered benefits.',
      'Verify dependent and contact information.',
      'Confirm renewal before the deadline to avoid coverage gaps.',
    ],
    importantNotes: [
      'Save your updated policy PDF in MngWell after renewal.',
    ],
    relatedDocumentId: 'doc-4',
    checklist: [
      { id: 'c1', label: 'Review plan summary', done: false },
      { id: 'c2', label: 'Confirm renewal before Jan 05', done: false },
    ],
  },
];

