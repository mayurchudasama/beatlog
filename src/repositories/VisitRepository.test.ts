import type { Visit } from '../models/Visit';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

import {
  StorageCorruptError,
  VisitRepository,
  type KeyValueStorage,
} from './VisitRepository';

class MemoryStorage implements KeyValueStorage {
  value: string | null = null;

  async getItem(): Promise<string | null> {
    return this.value;
  }

  async setItem(_key: string, value: string): Promise<void> {
    this.value = value;
  }
}

const makeVisit = (id: string, syncStatus: Visit['syncStatus'] = 'pending'): Visit => ({
  id,
  shopName: `Shop ${id}`,
  outcome: 'FOLLOW_UP',
  note: '',
  createdAt: '2026-12-18T10:00:00.000Z',
  syncStatus,
  attempts: 0,
  lastError: null,
});

describe('VisitRepository', () => {
  it('saves a visit locally and returns it on read', async () => {
    const storage = new MemoryStorage();
    const repository = new VisitRepository(storage);
    const visit = makeVisit('visit-1');

    await repository.save(visit);

    expect(await repository.getAll()).toEqual([visit]);
    expect(storage.value).toContain('visit-1');
  });

  it('throws StorageCorruptError when stored JSON is malformed', async () => {
    const storage = new MemoryStorage();
    storage.value = '{not valid json';
    const repository = new VisitRepository(storage);

    await expect(repository.getAll()).rejects.toBeInstanceOf(StorageCorruptError);
  });

  it('resets visits left syncing when the app starts', async () => {
    const storage = new MemoryStorage();
    const repository = new VisitRepository(storage);
    await repository.save(makeVisit('pending'));
    await repository.save(makeVisit('interrupted', 'syncing'));
    await repository.save(makeVisit('synced', 'synced'));

    await repository.resetSyncingToPending();

    expect((await repository.getAll()).map(visit => visit.syncStatus)).toEqual([
      'pending',
      'pending',
      'synced',
    ]);
  });

  it('serializes concurrent updates without losing either change', async () => {
    const repository = new VisitRepository(new MemoryStorage());
    await repository.save(makeVisit('first'));
    await repository.save(makeVisit('second'));

    await Promise.all([
      repository.update('first', {syncStatus: 'synced'}),
      repository.update('second', {attempts: 2, lastError: 'offline'}),
    ]);

    const visits = await repository.getAll();
    expect(visits).toEqual([
      {...makeVisit('first'), syncStatus: 'synced'},
      {...makeVisit('second'), attempts: 2, lastError: 'offline'},
    ]);
  });
});
