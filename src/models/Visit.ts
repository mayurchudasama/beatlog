export const VISIT_OUTCOMES = [
  'ORDER_PLACED',
  'NO_ORDER',
  'SHOP_CLOSED',
  'FOLLOW_UP',
] as const;

export type VisitOutcome = (typeof VISIT_OUTCOMES)[number];
export type VisitSyncStatus =
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'failed';

export interface Visit {
  id: string;
  shopName: string;
  outcome: VisitOutcome;
  note: string;
  createdAt: string;
  syncStatus: VisitSyncStatus;
  attempts: number;
  lastError: string | null;
}
