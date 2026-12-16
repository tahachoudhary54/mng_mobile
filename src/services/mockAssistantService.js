import { MOCK_RESPONSES } from '../constants/mockAssistantData';

/**
 * Mock Smart Helper service.
 * Replace with /api/assistant/ask in a future phase.
 */
export async function askSmartHelper(query) {
  const normalized = (query || '').toLowerCase();

  let template = MOCK_RESPONSES.default;
  if (normalized.includes('expire') || normalized.includes('soon')) {
    template = MOCK_RESPONSES.expiry;
  } else if (normalized.includes('insurance') || normalized.includes('policy')) {
    template = MOCK_RESPONSES.insurance;
  } else if (normalized.includes('renew')) {
    template = MOCK_RESPONSES.renewal;
  } else if (normalized.includes('deadline') || normalized.includes('upcoming')) {
    template = MOCK_RESPONSES.deadlines;
  }

  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        id: `ast-${Date.now()}`,
        sender: 'assistant',
        ...template,
      });
    }, 900);
  });
}

