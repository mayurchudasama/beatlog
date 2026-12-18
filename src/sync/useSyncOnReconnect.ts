import {useEffect} from 'react';
import NetInfo from '@react-native-community/netinfo';
import type {SyncService} from './SyncService';

export function useSyncOnReconnect(service: SyncService): void {
  useEffect(() => {
    let wasConnected: boolean | null = null;
    const unsubscribe = NetInfo.addEventListener(state => {
      const isConnected = Boolean(state.isConnected && state.isInternetReachable !== false);
      if (isConnected && wasConnected === false) {
        void service.syncNow();
      }
      wasConnected = isConnected;
    });
    void service.start();
    return unsubscribe;
  }, [service]);
}
