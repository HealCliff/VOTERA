let booted = false;
const listeners = new Set<() => void>();

export function isBooted(): boolean {
  return booted;
}

export function finishBoot(): void {
  if (booted) return;
  booted = true;
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Listener yang gagal tidak boleh menghentikan proses boot.
    }
  }
}

export function subscribeBoot(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
