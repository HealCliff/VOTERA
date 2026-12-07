import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { signOutAdmin } from '@/src/data/adminAuth';
import { clearVoteToken } from '@/src/data/preferences';

export function useAdminExit(): () => Promise<void> {
  const router = useRouter();
  return useCallback(async () => {
    await Promise.all([signOutAdmin(), clearVoteToken()]);
    router.replace('/scan');
  }, [router]);
}
