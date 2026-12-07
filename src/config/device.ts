const FALLBACK_DEVICE_ID = 'KIOSK-01';

function resolveDeviceId(): string {
  const raw = process.env.EXPO_PUBLIC_DEVICE_ID;
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return trimmed.length > 0 ? trimmed : FALLBACK_DEVICE_ID;
}

function resolveDeviceSecret(): string {
  const raw = process.env.EXPO_PUBLIC_DEVICE_SECRET;
  return typeof raw === 'string' ? raw.trim() : '';
}

export const deviceId = resolveDeviceId();

// Hanya untuk pengembangan. Di produksi secret di-provision ke SecureStore perangkat.
export const deviceSecret = resolveDeviceSecret();
