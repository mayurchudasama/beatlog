import type { Visit } from '../models/Visit';

export interface VisitApi {
  send(visit: Visit): Promise<void>;
}

export class StubApi implements VisitApi {
  private readonly seenIds = new Set<string>();

  constructor(
    private readonly failureRate = 0.3,
    private readonly random: () => number = Math.random,
  ) {
    if (failureRate < 0 || failureRate > 1) {
      throw new RangeError('failureRate must be between 0 and 1');
    }
  }

  async send(visit: Visit): Promise<void> {
    if (this.seenIds.has(visit.id)) {
      return;
    }
    if (this.random() < this.failureRate) {
      throw new Error('Stub API request failed.');
    }
    this.seenIds.add(visit.id);
  }

  get receivedIds(): string[] {
    return [...this.seenIds];
  }
}

export const stubApi = new StubApi();
