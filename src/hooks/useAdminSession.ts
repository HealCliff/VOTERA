import { useEffect, useState } from 'react';

import { getActiveAdmin } from '@/src/data/adminAuth';
import type { AdminSession } from '@/src/data/preferences';

export function useAdminSession(): AdminSession | null {
  const [session, setSession] = useState<AdminSession | null>(null);

  useEffect(() => {
    let active = true;
    getActiveAdmin()
      .then((value) => {
        if (active) setSession(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return session;
}
