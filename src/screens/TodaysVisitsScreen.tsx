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
import {theme} from '../theme';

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

const statusColors = {
  pending: {dot: theme.colors.pending, tint: theme.colors.pendingTint, text: theme.colors.pending},
  syncing: {dot: theme.colors.syncing, tint: theme.colors.syncingTint, text: theme.colors.syncing},
  synced: {dot: theme.colors.success, tint: theme.colors.successTint, text: theme.colors.success},
  failed: {dot: theme.colors.error, tint: theme.colors.errorTint, text: theme.colors.error},
} as const;

function todayLabel(): string {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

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

  const navigateToForm = () => navigation.navigate('LogVisit');
  const syncedCount = visits.filter(visit => visit.syncStatus === 'synced').length;
  const pendingCount = visits.length - syncedCount;
  const fabBottom = Math.max(insets.bottom, theme.spacing.xxxl * 2) + theme.spacing.lg;
  const listBottomPadding = fabBottom + theme.touchTarget + theme.spacing.xs + theme.spacing.lg;

  const renderVisit = ({item}: {item: Visit}) => {
    const outcomeColor = theme.colors.outcomes[item.outcome];
    const statusColor = statusColors[item.syncStatus];
    return (
      <View style={styles.card}>
        <View style={[styles.accent, {backgroundColor: outcomeColor.accent}]} />
        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={styles.shopName} numberOfLines={1}>{item.shopName}</Text>
            <View style={styles.statusActions}>
              <View style={[styles.statusBadge, {backgroundColor: statusColor.tint}]}>
                {item.syncStatus === 'syncing' ? (
                  <ActivityIndicator size="small" color={statusColor.dot} style={styles.statusSpinner} />
                ) : (
                  <View style={[styles.statusDot, {backgroundColor: statusColor.dot}]} />
                )}
                <Text style={[styles.statusText, {color: statusColor.text}]}>{statusLabels[item.syncStatus]}</Text>
              </View>
              {item.syncStatus === 'failed' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Retry sync for ${item.shopName}`}
                  onPress={() => void syncService.syncNow()}
                  style={({pressed}) => [styles.retryButton, pressed && styles.pressed]}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
          <View style={styles.detailsRow}>
            <Text
              style={[styles.outcomeChip, {backgroundColor: outcomeColor.tint, color: outcomeColor.text}]}
              numberOfLines={1}>
              {outcomeLabels[item.outcome]}
            </Text>
            <Text style={styles.time}>
              {new Date(item.createdAt).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}
            </Text>
          </View>
          {item.note ? <Text style={styles.notePreview} numberOfLines={1}>{item.note}</Text> : null}
          {item.syncStatus === 'failed' && item.lastError ? (
            <Text style={styles.failureText} numberOfLines={2}>{item.lastError}</Text>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {offline ? (
        <Text style={styles.offlineBanner}>
          You're offline — visits are saved on this phone and will sync automatically.
        </Text>
      ) : null}
      <View style={styles.summaryStrip}>
        <SummaryPill label="Total" count={visits.length} />
        <SummaryPill label="Synced" count={syncedCount} kind="synced" />
        <SummaryPill label="Pending" count={pendingCount} kind="pending" />
      </View>
      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={theme.colors.primary} /></View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Could not load visits</Text>
          <Text style={styles.errorDetail}>{error.message}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry loading visits"
            onPress={() => void loadVisits()}
            style={({pressed}) => [styles.primaryButton, pressed && styles.pressed]}>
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
            {paddingBottom: listBottomPadding},
          ]}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No visits yet today</Text>
              <Text style={styles.emptySubtitle}>Tap Log visit to add your first one</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Log your first visit"
                onPress={navigateToForm}
                style={({pressed}) => [styles.emptyButton, pressed && styles.pressed]}>
                <Text style={styles.emptyButtonText}>Log visit</Text>
              </Pressable>
            </View>
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
        />
      )}
      {visits.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log visit"
          onPress={navigateToForm}
          style={({pressed}) => [
            styles.fab,
            {bottom: fabBottom},
            pressed && styles.fabPressed,
          ]}>
          <Text style={styles.fabText}>+ Log visit</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function SummaryPill({label, count, kind}: {label: string; count: number; kind?: 'synced' | 'pending'}) {
  return (
    <View style={[styles.summaryPill, kind === 'synced' && styles.syncedPill, kind === 'pending' && styles.pendingPill]}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryCount}>{count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: theme.colors.background},
  offlineBanner: {minHeight: theme.touchTarget, backgroundColor: theme.colors.offline, color: theme.colors.offlineText, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm, textAlign: 'center', textAlignVertical: 'center', fontSize: theme.fontSizes.small},
  summaryStrip: {flexDirection: 'row', gap: theme.spacing.sm, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md},
  summaryPill: {minHeight: theme.touchTarget, flex: 1, backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radii.md, paddingHorizontal: theme.spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  syncedPill: {backgroundColor: theme.colors.successTint, borderColor: theme.colors.successTint},
  pendingPill: {backgroundColor: theme.colors.pendingTint, borderColor: theme.colors.pendingTint},
  summaryLabel: {fontSize: theme.fontSizes.caption, color: theme.colors.textSecondary, fontWeight: '600'},
  summaryCount: {fontSize: theme.fontSizes.body, color: theme.colors.text, fontWeight: '700'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: theme.spacing.xxl},
  list: {padding: theme.spacing.lg},
  emptyList: {flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: theme.spacing.lg},
  emptyState: {alignItems: 'center', padding: theme.spacing.xl},
  emptyTitle: {fontSize: theme.fontSizes.title, fontWeight: '700', color: theme.colors.text, textAlign: 'center'},
  emptySubtitle: {fontSize: theme.fontSizes.body, color: theme.colors.textSecondary, marginTop: theme.spacing.sm, textAlign: 'center'},
  emptyButton: {minHeight: theme.touchTarget, justifyContent: 'center', alignItems: 'center', marginTop: theme.spacing.lg, paddingHorizontal: theme.spacing.xl, borderRadius: theme.radii.md, backgroundColor: theme.colors.primary},
  emptyButtonText: {fontSize: theme.fontSizes.body, color: theme.colors.surface, fontWeight: '700'},
  card: {flexDirection: 'row', backgroundColor: theme.colors.surface, borderRadius: theme.radii.md, marginBottom: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.border, overflow: 'hidden'},
  accent: {width: theme.spacing.xs},
  cardContent: {flex: 1, padding: theme.spacing.md, gap: theme.spacing.xs},
  cardHeader: {minHeight: theme.spacing.xxxl, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.sm},
  statusActions: {flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs},
  shopName: {fontSize: theme.fontSizes.body, fontWeight: '700', color: theme.colors.text},
  detailsRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.sm},
  outcomeChip: {overflow: 'hidden', borderRadius: theme.radii.pill, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.xs, fontSize: theme.fontSizes.caption, fontWeight: '700', flexShrink: 1},
  time: {fontSize: theme.fontSizes.small, color: theme.colors.textMuted},
  notePreview: {fontSize: theme.fontSizes.small, color: theme.colors.textSecondary},
  statusBadge: {minHeight: theme.spacing.xxl, flexDirection: 'row', alignItems: 'center', borderRadius: theme.radii.pill, paddingHorizontal: theme.spacing.sm, gap: theme.spacing.xs},
  statusDot: {width: theme.spacing.xs + 2, height: theme.spacing.xs + 2, borderRadius: theme.radii.pill},
  statusSpinner: {width: theme.spacing.md, height: theme.spacing.md},
  statusText: {fontSize: theme.fontSizes.caption - 1, fontWeight: '700'},
  retryButton: {minWidth: theme.touchTarget, minHeight: theme.touchTarget, justifyContent: 'center', paddingHorizontal: theme.spacing.sm},
  retryText: {fontSize: theme.fontSizes.small, color: theme.colors.error, fontWeight: '700'},
  failureText: {fontSize: theme.fontSizes.caption, color: theme.colors.error},
  errorTitle: {fontSize: theme.fontSizes.title, fontWeight: '700', color: theme.colors.error, marginBottom: theme.spacing.sm},
  errorDetail: {fontSize: theme.fontSizes.small, color: theme.colors.error},
  primaryButton: {minHeight: theme.touchTarget, justifyContent: 'center', marginTop: theme.spacing.lg, borderRadius: theme.radii.md, backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.xl},
  primaryButtonText: {fontSize: theme.fontSizes.body, color: theme.colors.surface, fontWeight: '700'},
  fab: {position: 'absolute', right: theme.spacing.xl, borderRadius: theme.radii.pill, backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.xl, minHeight: theme.touchTarget + theme.spacing.sm, justifyContent: 'center', elevation: theme.shadow.elevation},
  fabText: {fontSize: theme.fontSizes.body, color: theme.colors.surface, fontWeight: '700'},
  fabPressed: {opacity: 0.82, elevation: theme.shadow.elevation / 2},
  pressed: {opacity: 0.72},
});
