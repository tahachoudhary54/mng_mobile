import { File, Paths } from 'expo-file-system';

function getStateFile(userId) {
  const safeId = String(userId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '_');
  return new File(Paths.document, `mngwell_notif_state_${safeId}.json`);
}

export async function getNotificationLocalState(userId) {
  try {
    const file = getStateFile(userId);
    if (!file.exists) {
      return { readIds: [], dismissedIds: [] };
    }
    const raw = await file.text();
    const parsed = JSON.parse(raw);
    return {
      readIds: Array.isArray(parsed?.readIds) ? parsed.readIds : [],
      dismissedIds: Array.isArray(parsed?.dismissedIds) ? parsed.dismissedIds : [],
    };
  } catch {
    return { readIds: [], dismissedIds: [] };
  }
}

export async function saveNotificationLocalState(userId, { readIds, dismissedIds }) {
  try {
    const file = getStateFile(userId);
    file.write(
      JSON.stringify({
        readIds: Array.from(new Set(readIds || [])).slice(-300),
        dismissedIds: Array.from(new Set(dismissedIds || [])).slice(-300),
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Non-blocking if local filesystem is unavailable.
  }
}

