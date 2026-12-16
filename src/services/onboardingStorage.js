import { File, Paths } from 'expo-file-system';

const ONBOARDING_FILE = new File(Paths.document, 'mngwell_onboarding_state.json');
const ONBOARDING_VERSION = 2;

export async function getOnboardingCompleted() {
  try {
    if (!ONBOARDING_FILE.exists) {
      return false;
    }
    const raw = await ONBOARDING_FILE.text();
    const parsed = JSON.parse(raw);
    // Show the updated onboarding once to users who completed an older version.
    return Boolean(parsed?.completed) && parsed?.version === ONBOARDING_VERSION;
  } catch {
    return false;
  }
}

export async function setOnboardingCompleted(completed = true) {
  try {
    ONBOARDING_FILE.write(
      JSON.stringify({
        completed: Boolean(completed),
        version: ONBOARDING_VERSION,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Non-blocking: onboarding still proceeds if local filesystem is unavailable.
  }
}

