import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

export function useBlockBack(enabled = true) {
  useEffect(() => {
    if (!enabled || Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [enabled]);
}
