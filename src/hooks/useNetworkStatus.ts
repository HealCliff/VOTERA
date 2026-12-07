import { useNetworkState } from 'expo-network';

export type NetworkStatus = {
  online: boolean;
  checking: boolean;
};

export function useNetworkStatus(): NetworkStatus {
  const state = useNetworkState();
  const known = state.isInternetReachable !== undefined || state.isConnected !== undefined;
  const online = state.isInternetReachable ?? state.isConnected ?? true;
  return { online, checking: !known };
}
