import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { BootScreen } from '@/src/components/BootScreen';
import { finishBoot } from '@/src/boot/bootState';
import { clearVoteToken, getVoteToken } from '@/src/data/preferences';
import { repository } from '@/src/data/repository';

export default function BootRoute() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    function leaveTo(target: Parameters<typeof router.replace>[0]) {
      router.replace(target);
      // Beri satu frame agar rute tujuan sempat terpasang sebelum overlay dilepas.
      setTimeout(finishBoot, 60);
    }

    getVoteToken()
      .then(async (token) => {
        if (!active) return;
        if (!token) {
          leaveTo('/scan');
          return;
        }
        if (token.expiresAt <= Date.now()) {
          try {
            await repository.recordInvalidVote({
              tokenId: token.id,
              uid: token.uid,
              issuedAt: token.issuedAt,
              expiredAt: token.expiresAt,
              serverToken: token.serverToken,
            });
          } catch {
            // Pencatatan gagal tidak boleh menahan bilik.
          }
          await clearVoteToken();
          if (active) leaveTo('/scan?reason=expired');
          return;
        }
        leaveTo('/vote');
      })
      .catch(async () => {
        await clearVoteToken();
        if (active) leaveTo('/scan');
      });

    return () => {
      active = false;
    };
  }, [router]);

  return <BootScreen />;
}
