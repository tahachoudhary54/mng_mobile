import { SUPPORT_ENDPOINTS } from '../config/api';
import { apiRequest } from './apiClient';

export async function submitSupportTicket(token, { name, email, subject, message }) {
  return apiRequest(SUPPORT_ENDPOINTS.SUBMIT, {
    method: 'POST',
    token,
    body: {
      name: String(name || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      subject: String(subject || '').trim(),
      message: String(message || '').trim(),
    },
  });
}

