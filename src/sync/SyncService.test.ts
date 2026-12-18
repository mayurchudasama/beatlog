import type {Visit} from '../models/Visit';
import {StubApi} from '../api/stubApi';
import {SyncService} from './SyncService';

class MemoryRepository {
  visits: Visit[] = [];

  async getAll(): Promise<Visit[]> {
    return this.visits.map(visit => ({...visit}));
  }

  async update(id: string, changes: Partial<Omit<Visit, 'id'>>): Promise<void> {
    const index = this.visits.findIndex(visit => visit.id === id);
    if (index < 0) {
      throw new Error(`Visit not found: ${id}`);
    }
    this.visits[index] = {...this.visits[index], ...changes};
  }

  async resetSyncingToPending(): Promise<void> {
    this.visits = this.visits.map(visit =>
      visit.syncStatus === 'syncing' ? {...visit, syncStatus: 'pending'} : visit,
    );
  }
}

const makeVisit = (overrides: Partial<Visit> = {}): Visit => ({
  id: 'visit-1',
  shopName: 'Corner Shop',
  outcome: 'ORDER_PLACED',
  note: '',
  createdAt: '2026-12-18T10:00:00.000Z',
  syncStatus: 'pending',
  attempts: 0,
  lastError: null,
  ...overrides,
});

describe('SyncService', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('marks a failed send failed and retries with backoff until synced', async () => {
    const repository = new MemoryRepository();
    repository.visits = [makeVisit()];
    const api = new StubApi(0, () => 1);
    const send = jest
      .fn<Promise<void>, [Visit]>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(undefined);
    const service = new SyncService(repository, {send});

    await service.syncNow();
    expect(repository.visits[0]).toMatchObject({
      syncStatus: 'failed',
      attempts: 1,
      lastError: 'offline',
    });

    await jest.advanceTimersByTimeAsync(1_000);
    expect(repository.visits[0]).toMatchObject({
      syncStatus: 'synced',
      attempts: 1,
      lastError: null,
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(api.receivedIds).toEqual([]);
  });

  it('treats a repeated server id as success without a second copy', async () => {
    const api = new StubApi(0, () => 1);
    const visit = makeVisit();

    await api.send(visit);
    await api.send(visit);

    expect(api.receivedIds).toEqual(['visit-1']);
  });

  it('keeps offline visits pending and syncs them after reconnect', async () => {
    const repository = new MemoryRepository();
    repository.visits = [makeVisit()];
    const send = jest.fn().mockResolvedValue(undefined);
    const service = new SyncService(repository, {send});

    service.setOnline(false);
    await service.start();
    expect(send).not.toHaveBeenCalled();
    expect(repository.visits[0].syncStatus).toBe('pending');

    service.setOnline(true);
    await service.syncNow();
    expect(send).toHaveBeenCalledTimes(1);
    expect(repository.visits[0].syncStatus).toBe('synced');
  });

  it('runs only one sync pass for concurrent triggers', async () => {
    const repository = new MemoryRepository();
    repository.visits = [makeVisit()];
    let finishSend!: () => void;
    const send = jest.fn(
      () => new Promise<void>(resolve => (finishSend = resolve)),
    );
    const service = new SyncService(repository, {send});

    const first = service.syncNow();
    const second = service.syncNow();
    await Promise.resolve();
    await Promise.resolve();
    expect(send).toHaveBeenCalledTimes(1);

    finishSend();
    await Promise.all([first, second]);

    expect(send).toHaveBeenCalledTimes(1);
    expect(repository.visits[0].syncStatus).toBe('synced');
  });

  it('caps retry backoff at 30 seconds', async () => {
    const repository = new MemoryRepository();
    repository.visits = [makeVisit({attempts: 6})];
    const send = jest.fn().mockRejectedValue(new Error('offline'));
    const service = new SyncService(repository, {send});

    await service.syncNow();
    await jest.advanceTimersByTimeAsync(29_999);
    expect(send).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
