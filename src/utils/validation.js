export function isValidEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidIsoDate(value) {
  const str = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function createActionCooldown(cooldownMs = 2000) {
  let lastTriggeredAt = 0;
  return () => {
    const now = Date.now();
    if (now - lastTriggeredAt < cooldownMs) {
      return false;
    }
    lastTriggeredAt = now;
    return true;
  };
}

