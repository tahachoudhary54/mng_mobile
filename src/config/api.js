export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.mngwell.xyz';

export const REQUEST_TIMEOUT_MS = 15000;

export const AUTH_ENDPOINTS = {
  SIGNUP: '/api/auth/signup',
  LOGIN: '/api/auth/login',
  GOOGLE: '/api/auth/google',
  GOOGLE_MOBILE_SESSION: (sessionId) => `/api/auth/google/mobile-session/${sessionId}`,
  VERIFY_EMAIL: '/api/auth/verify-email',
  RESEND_VERIFICATION: '/api/auth/resend-verification',
  ME: '/api/auth/me',
  UPDATE_ME: '/api/auth/me',
  ACCOUNT_OTP_SEND: '/api/auth/account-otp/send',
  ACCOUNT_OTP_VERIFY_UPDATE: '/api/auth/account-otp/verify-update',
};

export const DASHBOARD_ENDPOINTS = {
  DOCUMENTS: '/api/documents',
  FOLDERS: '/api/folders',
  NOTIFICATIONS: '/api/notifications',
};

export const DOCUMENT_ENDPOINTS = {
  LIST: '/api/documents',
  DETAIL: (id) => `/api/documents/${id}`,
  OCR: '/api/documents/ocr',
  CREATE: '/api/documents',
  CONFIRM: (id) => `/api/documents/${id}/confirm`,
  RENEW: (id) => `/api/documents/${id}/renew`,
  DELETE: (id) => `/api/documents/${id}`,
  REMINDERS: (id) => `/api/documents/${id}/reminders`,
  SEND_REMINDER: (id) => `/api/documents/${id}/send-reminder`,
  RELATIONSHIP_GRAPH: '/api/documents/relationship-graph',
  ADD_LINK: (id) => `/api/documents/${id}/links`,
  REMOVE_LINK: (id, targetId) => `/api/documents/${id}/links/${targetId}`,
};

export const FOLDER_ENDPOINTS = {
  LIST: '/api/folders',
  CREATE: '/api/folders',
  RENAME: (id) => `/api/folders/${id}`,
  DELETE: (id) => `/api/folders/${id}`,
};

export const ASSISTANT_ENDPOINTS = {
  ASK: '/api/assistant/ask',
};

export const CONSISTENCY_ENDPOINTS = {
  REPORT: '/api/consistency',
  ASSIGN_IDENTITY: (documentId) => `/api/consistency/documents/${encodeURIComponent(documentId)}/identity`,
  RESOLVE: '/api/consistency/resolutions',
  REOPEN: (resolutionId) => `/api/consistency/resolutions/${encodeURIComponent(resolutionId)}/reopen`,
  CORRECT_OCR: (documentId) => `/api/consistency/documents/${encodeURIComponent(documentId)}/correct-ocr`,
};

export const SECURITY_ENDPOINTS = {
  STATUS: '/api/security/status',
  PASSWORD: '/api/security/password',
  VERIFY: '/api/security/verify',
  SESSION_SETTINGS: '/api/security/session-settings',
  END_SESSION: '/api/security/end-session',
};

export const NOTIFICATION_ENDPOINTS = {
  LIST: '/api/notifications',
};

export const GUIDANCE_ENDPOINTS = {
  RENEWAL_GUIDES: '/api/plans/renewal-guides',
};

export const SUPPORT_ENDPOINTS = {
  SUBMIT: '/api/support',
};

export const PLAN_ENDPOINTS = {
  LIST: '/api/plans',
  SELECT: '/api/plans/select',
  CREATE_ORDER: '/api/plans/create-order',
  VERIFY_PAYMENT: '/api/plans/verify-payment',
  INVOICES: '/api/plans/invoices',
};

export const ADMIN_ENDPOINTS = {
  OVERVIEW: '/api/admin/overview',
  SEARCH: '/api/admin/search',
  USERS: '/api/admin/users',
  USER_DETAILS: (id) => `/api/admin/users/${id}`,
  USER_STATUS: (id) => `/api/admin/users/${id}/status`,
  INVOICES: '/api/admin/invoices',
  INVOICE_UPDATE: (id) => `/api/admin/invoices/${id}`,
  INVOICE_PDF: (id) => `/api/admin/invoices/${id}/pdf`,
  PLANS: '/api/admin/plans',
  GUIDES: '/api/admin/guides',
  GUIDE_DETAIL: (id) => `/api/admin/guides/${id}`,
  ANNOUNCEMENTS: '/api/admin/announcements',
  WHATSAPP_STATUS: '/api/admin/whatsapp/status',
  WHATSAPP_QR: '/api/admin/whatsapp/qr',
  WHATSAPP_RECONNECT: '/api/admin/whatsapp/reconnect',
  WHATSAPP_DISCONNECT: '/api/admin/whatsapp/disconnect',
  WHATSAPP_TEST: '/api/admin/whatsapp/test',
  WHATSAPP_LOGS: '/api/admin/whatsapp/logs',
  WHATSAPP_REMINDERS: '/api/admin/whatsapp/reminders',
  WHATSAPP_RUN_REMINDERS: '/api/admin/whatsapp/run-reminders',
  SUPPORT: '/api/admin/support',
  SUPPORT_UPDATE: (id) => `/api/admin/support/${id}`,
  ACTIVITY: '/api/admin/activity',
  SETTINGS: '/api/admin/settings',
  SETTINGS_PROFILE: '/api/admin/settings/profile',
  SETTINGS_PASSWORD: '/api/admin/settings/password',
  LOGOUT: '/api/admin/logout',
};

export const WARRANTY_CLAIM_ENDPOINTS = {
  LIST: '/api/warranty-claims',
  ASSESS: '/api/warranty-claims/assess',
  LETTER: '/api/warranty-claims/letter',
  CREATE: '/api/warranty-claims',
  UPDATE: (id) => `/api/warranty-claims/${id}`,
};

