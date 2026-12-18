import type { Visit } from '../models/Visit';
import type { VisitApi } from '../api/stubApi';

export interface SyncRepository {
  getAll(): Promise<Visit[]>;
  update(id: string, changes: Partial<Omit<Visit, 'id'>>): Promise<void>;
  resetSyncingToPending(): Promise<void>;
}

export interface SyncClock {
  setTimeout(callback: () => void, delayMs: number): ReturnType<typeof setTimeout>;
  clearTimeout(timer: ReturnType<typeof setTimeout>): void;
}

const systemClock: SyncClock = {
  setTimeout: (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimeout: timer => clearTimeout(timer),
};

const BASE_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;

export function getRetryDelay(attempts: number): number {
  return Math.min(BASE_BACKOFF_MS * 2 ** Math.max(0, attempts - 1), MAX_BACKOFF_MS);
}

export class SyncService {
  private inFlight?: Promise<void>;
  private rerunRequested = false;
  private started = false;
  private online = true;
  private readonly retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly retryAt = new Map<string, number>();

  constructor(
    private readonly repository: SyncRepository,
    private readonly api: VisitApi,
    private readonly clock: SyncClock = systemClock,
    private readonly now: () => number = Date.now,
  ) {}

  async start(): Promise<void> {
    if (!this.started) {
      this.started = true;
      await this.repository.resetSyncingToPending();
    }
    await this.syncNow();
  }

  setOnline(online: boolean): void {
    this.online = online;
  }

  syncNow(): Promise<void> {
    if (this.inFlight) {
      this.rerunRequested = true;
      return this.inFlight;
    }
    this.inFlight = this.runUntilQuiet().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  private async runUntilQuiet(): Promise<void> {
    do {
      this.rerunRequested = false;
      await this.syncAvailable();
    } while (this.rerunRequested);
  }

  private async syncAvailable(): Promise<void> {
    if (!this.online) {
      return;
    }
    const visits = await this.repository.getAll();
    for (const visit of visits) {
      if (visit.syncStatus !== 'pending' && visit.syncStatus !== 'failed') {
        continue;
      }
      if ((this.retryAt.get(visit.id) ?? 0) > this.now()) {
        continue;
      }

      await this.repository.update(visit.id, {syncStatus: 'syncing'});
      try {
        await this.api.send(visit);
        this.clearRetry(visit.id);
        await this.repository.update(visit.id, {
          syncStatus: 'synced',
          lastError: null,
        });
      } catch (error) {
        const attempts = visit.attempts + 1;
        const lastError = error instanceof Error ? error.message : String(error);
        await this.repository.update(visit.id, {
          syncStatus: 'failed',
          attempts,
          lastError,
        });
        this.scheduleRetry(visit.id, getRetryDelay(attempts));
      }
    }
  }

  private scheduleRetry(id: string, delayMs: number): void {
    this.clearRetry(id);
    this.retryAt.set(id, this.now() + delayMs);
    const timer = this.clock.setTimeout(() => {
      this.retryTimers.delete(id);
      this.retryAt.delete(id);
      void this.syncNow();
    }, delayMs);
    this.retryTimers.set(id, timer);
  }

  private clearRetry(id: string): void {
    const timer = this.retryTimers.get(id);
    if (timer !== undefined) {
      this.clock.clearTimeout(timer);
      this.retryTimers.delete(id);
    }
    this.retryAt.delete(id);
  }
}
