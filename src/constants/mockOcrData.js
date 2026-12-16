export const OCR_STAGES = [
  'Preparing document...',
  'Reading document content...',
  'Identifying important information...',
  'Organizing extracted details...',
];

export const MOCK_OCR_FIELDS_BY_CATEGORY = {
  Identity: [
    { key: 'documentType', label: 'Document Type', value: 'Passport', required: true },
    { key: 'holderName', label: 'Holder Name', value: 'Alex Morgan', required: true },
    { key: 'documentNumber', label: 'Passport Number', value: 'P98421045', required: true },
    { key: 'dateOfBirth', label: 'Date of Birth', value: '1992-05-14', required: false },
    { key: 'issueDate', label: 'Issue Date', value: '2016-12-29', required: false },
    { key: 'expiryDate', label: 'Expiry Date', value: '2026-12-28', required: true },
  ],
  Vehicle: [
    { key: 'documentType', label: 'Document Type', value: 'Driving Licence', required: true },
    { key: 'holderName', label: 'Holder Name', value: 'Alex Morgan', required: true },
    { key: 'licenceNumber', label: 'Licence Number', value: 'DL-4482-9012', required: true },
    { key: 'issueDate', label: 'Issue Date', value: '2022-01-18', required: false },
    { key: 'expiryDate', label: 'Expiry Date', value: '2027-01-18', required: true },
  ],
  Insurance: [
    { key: 'documentType', label: 'Document Type', value: 'Insurance Policy', required: true },
    { key: 'policyNumber', label: 'Policy Number', value: 'HLTH-883920', required: true },
    { key: 'provider', label: 'Provider', value: 'BlueCross Shield', required: true },
    { key: 'policyholder', label: 'Policyholder', value: 'Alex Morgan', required: true },
    { key: 'startDate', label: 'Start Date', value: '2026-01-05', required: false },
    { key: 'expiryDate', label: 'Expiry Date', value: '2027-01-05', required: true },
  ],
  Warranties: [
    { key: 'documentType', label: 'Document Type', value: 'Warranty', required: true },
    { key: 'productName', label: 'Product Name', value: 'MacBook Pro 14-inch', required: true },
    { key: 'brand', label: 'Brand', value: 'Apple', required: true },
    { key: 'purchaseDate', label: 'Purchase Date', value: '2024-11-20', required: false },
    { key: 'warrantyExpiry', label: 'Warranty Expiry', value: '2027-11-20', required: true },
  ],
  Other: [
    { key: 'documentType', label: 'Document Type', value: 'General Record', required: true },
    { key: 'referenceNumber', label: 'Reference Number', value: 'REF-2026-019', required: false },
    { key: 'ownerName', label: 'Owner Name', value: 'Alex Morgan', required: true },
    { key: 'recordDate', label: 'Record Date', value: '2026-04-12', required: false },
  ],
};

