import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Visit } from '../models/Visit';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const VISITS_STORAGE_KEY = '@field-visits/visits-v1';

export class StorageCorruptError extends Error {
  constructor(message = 'Saved visits data is invalid or corrupted.') {
    super(message);
    this.name = 'StorageCorruptError';
  }
}

/** Persists visit mutations through one queue to prevent lost read-modify-write updates. */
export class VisitRepository {
  private writeQueue: Promise<void> = Promise.resolve();
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly storage: KeyValueStorage = AsyncStorage,
    private readonly storageKey = VISITS_STORAGE_KEY,
  ) {}

  getAll(): Promise<Visit[]> {
    return this.enqueue(() => this.readWithinQueue());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  save(visit: Visit): Promise<void> {
    return this.enqueue(async () => {
      const visits = await this.readWithinQueue();
      const existingIndex = visits.findIndex(item => item.id === visit.id);
      if (existingIndex === -1) {
        visits.push(visit);
      } else {
        visits[existingIndex] = visit;
      }
      await this.writeWithinQueue(visits);
    });
  }

  update(id: string, changes: Partial<Omit<Visit, 'id'>>): Promise<void> {
    return this.enqueue(async () => {
      const visits = await this.readWithinQueue();
      const index = visits.findIndex(visit => visit.id === id);
      if (index === -1) {
        throw new Error(`Visit not found: ${id}`);
      }
      visits[index] = {...visits[index], ...changes, id};
      await this.writeWithinQueue(visits);
    });
  }

  resetSyncingToPending(): Promise<void> {
    return this.enqueue(async () => {
      const visits = await this.readWithinQueue();
      let changed = false;
      const recovered = visits.map(visit => {
        if (visit.syncStatus !== 'syncing') {
          return visit;
        }
        changed = true;
        return {...visit, syncStatus: 'pending' as const};
      });
      if (changed) {
        await this.writeWithinQueue(recovered);
      }
    });
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(operation);
    this.writeQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async readWithinQueue(): Promise<Visit[]> {
    const serialized = await this.storage.getItem(this.storageKey);
    if (serialized === null) {
      return [];
    }
    try {
      return JSON.parse(serialized) as Visit[];
    } catch {
      throw new StorageCorruptError();
    }
  }

  private writeWithinQueue(visits: Visit[]): Promise<void> {
    return this.storage
      .setItem(this.storageKey, JSON.stringify(visits))
      .then(() => {
        this.listeners.forEach(listener => listener());
      });
  }
}

export const visitRepository = new VisitRepository();
