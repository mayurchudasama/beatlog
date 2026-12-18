import {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {Visit} from '../models/Visit';
import {visitRepository, StorageCorruptError} from '../repositories/VisitRepository';
import {syncService} from '../sync';

function isToday(dateString: string): boolean {
  const visitDate = new Date(dateString);
  const now = new Date();
  return (
    visitDate.getFullYear() === now.getFullYear() &&
    visitDate.getMonth() === now.getMonth() &&
    visitDate.getDate() === now.getDate()
  );
}

const outcomeLabels: Record<Visit['outcome'], string> = {
  ORDER_PLACED: 'Order placed',
  NO_ORDER: 'No order',
  SHOP_CLOSED: 'Shop closed',
  FOLLOW_UP: 'Follow up',
};

const statusLabels: Record<Visit['syncStatus'], string> = {
  pending: 'Pending',
  syncing: 'Syncing',
  synced: 'Synced',
  failed: 'Failed',
};

export function TodaysVisitsScreen({navigation}: any) {
  const insets = useSafeAreaInsets();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [offline, setOffline] = useState(false);

  const loadVisits = useCallback(async () => {
    try {
      setError(null);
      const allVisits = await visitRepository.getAll();
      setVisits(
        allVisits
          .filter(visit => isToday(visit.createdAt))
          .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)),
      );
    } catch (caught) {
      setError(
        caught instanceof StorageCorruptError
          ? caught
          : caught instanceof Error
            ? caught
            : new Error(String(caught)),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => visitRepository.subscribe(() => void loadVisits()), [loadVisits]);
  useEffect(() => {
    void loadVisits();
  }, [loadVisits]);
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setOffline(!(state.isConnected && state.isInternetReachable !== false));
    });
    return unsubscribe;
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await syncService.syncNow();
    } finally {
      await loadVisits();
    }
  }, [loadVisits]);

  const renderVisit = ({item}: {item: Visit}) => (
    <View style={styles.card}>
      <View style={styles.visitHeading}>
        <Text style={styles.shopName}>{item.shopName}</Text>
        <Text style={[styles.badge, styles[`badge_${item.syncStatus}`]]}>
          {statusLabels[item.syncStatus]}
        </Text>
      </View>
      <Text style={styles.detail}>{outcomeLabels[item.outcome]}</Text>
      <Text style={styles.time}>
        {new Date(item.createdAt).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}
      </Text>
      {item.syncStatus === 'failed' && item.lastError ? (
        <Text style={styles.errorDetail}>{item.lastError}</Text>
      ) : null}
    </View>
  );

  return (
    <View style={styles.screen}>
      {offline ? <Text style={styles.offlineBanner}>Offline — visits are saved on this device</Text> : null}
      <View style={styles.toolbar}>
        <Text style={styles.heading}>Today</Text>
        <Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.syncButton}>
          <Text style={styles.syncButtonText}>Sync now</Text>
        </Pressable>
      </View>
      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" /></View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Could not load visits</Text>
          <Text style={styles.errorDetail}>{error.message}</Text>
          <Pressable onPress={() => void loadVisits()} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={visits}
          keyExtractor={visit => visit.id}
          renderItem={renderVisit}
          contentContainerStyle={[
            visits.length ? styles.list : styles.emptyList,
            {paddingBottom: Math.max(insets.bottom, 48) + 96},
          ]}
          ListEmptyComponent={<Text style={styles.emptyText}>No visits yet today</Text>}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log visit"
        onPress={() => navigation.navigate('LogVisit')}
        style={[styles.fab, {bottom: Math.max(insets.bottom, 48) + 16}]}>
        <Text style={styles.fabText}>+ Log visit</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#F5F7F6'},
  offlineBanner: {backgroundColor: '#FFF0CF', color: '#624500', padding: 10, textAlign: 'center'},
  toolbar: {paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  heading: {fontSize: 24, fontWeight: '700', color: '#172A24'},
  syncButton: {padding: 10},
  syncButtonText: {color: '#176B58', fontWeight: '700'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24},
  list: {padding: 16, paddingBottom: 100},
  emptyList: {flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 70},
  emptyText: {fontSize: 16, color: '#64716C'},
  card: {backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E4EAE7'},
  visitHeading: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  shopName: {fontSize: 17, fontWeight: '700', color: '#172A24', flexShrink: 1},
  badge: {overflow: 'hidden', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, fontSize: 12, fontWeight: '700'},
  badge_pending: {backgroundColor: '#FFF0CF', color: '#624500'},
  badge_syncing: {backgroundColor: '#DCEBFF', color: '#164A80'},
  badge_synced: {backgroundColor: '#DDF3E8', color: '#17623D'},
  badge_failed: {backgroundColor: '#FCE2E0', color: '#9B2821'},
  detail: {marginTop: 9, fontSize: 14, color: '#3E514A'},
  time: {marginTop: 5, fontSize: 13, color: '#78847F'},
  errorTitle: {fontSize: 18, fontWeight: '700', color: '#81251F', marginBottom: 8},
  errorDetail: {marginTop: 6, color: '#81251F'},
  primaryButton: {marginTop: 16, borderRadius: 9, backgroundColor: '#176B58', paddingHorizontal: 20, paddingVertical: 11},
  primaryButtonText: {color: '#FFFFFF', fontWeight: '700'},
  fab: {position: 'absolute', right: 20, bottom: 20, borderRadius: 28, backgroundColor: '#176B58', paddingHorizontal: 20, paddingVertical: 15, elevation: 4},
  fabText: {color: '#FFFFFF', fontWeight: '700'},
});
