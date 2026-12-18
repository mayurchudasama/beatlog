import {useEffect} from 'react';
import NetInfo from '@react-native-community/netinfo';
import type {SyncService} from './SyncService';

export function useSyncOnReconnect(service: SyncService): void {
  useEffect(() => {
    let wasConnected: boolean | null = null;
    let started = false;
    const updateConnection = (state: {isConnected: boolean | null; isInternetReachable: boolean | null}) => {
      const isConnected = Boolean(state.isConnected && state.isInternetReachable !== false);
      service.setOnline(isConnected);
      if (!started) {
        started = true;
        void service.start();
      } else if (isConnected && wasConnected === false) {
        void service.syncNow();
      }
      wasConnected = isConnected;
    };
    const unsubscribe = NetInfo.addEventListener(updateConnection);
    void NetInfo.fetch().then(state => {
      if (!started) {
        updateConnection(state);
      }
    });
    return unsubscribe;
  }, [service]);
}
