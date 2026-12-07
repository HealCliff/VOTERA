import { useCallback, useEffect, useRef, useState } from 'react';

import {
  cardReader,
  type ReaderActivity,
  type ReaderState,
  type TapResult,
} from '@/src/data/reader';

type UseCardReaderOptions = {
  networkBlocked?: boolean;
  onAccepted?: (result: Extract<TapResult, { status: 'accepted' }>) => void;
};

export function useCardReader({ networkBlocked = false, onAccepted }: UseCardReaderOptions = {}) {
  const [online, setOnline] = useState(() => cardReader.isOnline());
  const [activity, setActivity] = useState<ReaderActivity>('idle');
  const [reasonText, setReasonText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const onAcceptedRef = useRef(onAccepted);
  onAcceptedRef.current = onAccepted;

  useEffect(() => {
    setOnline(cardReader.isOnline());
    return cardReader.subscribeConnection((connected) => {
      setOnline(connected);
      setActivity('idle');
      setReasonText(null);
    });
  }, []);

  useEffect(() => {
    return cardReader.subscribeTap((result) => {
      if (result.status === 'accepted') {
        setActivity('accepted');
        setReasonText(null);
        onAcceptedRef.current?.(result);
      } else if (result.reason !== 'busy') {
        setActivity('rejected');
        setReasonText(result.message);
      }
    });
  }, []);

  const rejectLocal = useCallback((message: string) => {
    setActivity('rejected');
    setReasonText(message);
  }, []);

  const resetActivity = useCallback(() => {
    setActivity('idle');
    setReasonText(null);
  }, []);

  const tap = useCallback(
    async (uid: string): Promise<TapResult> => {
      if (networkBlocked) {
        const blocked: TapResult = {
          status: 'rejected',
          reason: 'network_offline',
          message: 'Tidak ada koneksi internet. Panggil petugas.',
        };
        rejectLocal(blocked.message);
        return blocked;
      }

      if (!cardReader.isOnline()) {
        const offline: TapResult = {
          status: 'rejected',
          reason: 'offline',
          message: 'Reader tidak terhubung. Panggil petugas.',
        };
        rejectLocal(offline.message);
        return offline;
      }

      setBusy(true);
      setActivity('reading');
      setReasonText(null);
      try {
        return await cardReader.processTap(uid);
      } finally {
        setBusy(false);
      }
    },
    [networkBlocked, rejectLocal],
  );

  const toggleSimulatedOffline = useCallback(() => {
    if (!cardReader.setSimulatedOffline) return;
    cardReader.setSimulatedOffline(cardReader.isOnline());
  }, []);

  const readerState: ReaderState = online ? activity : 'offline';

  return {
    deviceId: cardReader.deviceId,
    supportsSimulation: cardReader.supportsSimulation,
    readerOnline: online,
    readerState,
    activity,
    reasonText,
    busy,
    tap,
    resetActivity,
    toggleSimulatedOffline,
  };
}
