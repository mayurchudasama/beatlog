import {stubApi} from '../api/stubApi';
import {visitRepository} from '../repositories/VisitRepository';
import {SyncService} from './SyncService';

export const syncService = new SyncService(visitRepository, stubApi);
