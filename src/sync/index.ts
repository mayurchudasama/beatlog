import {stubApi} from '../api/stubApi';
import {visitRepository} from '../repositories/VisitRepository';
import {SyncService} from './SyncService';

export const syncService = new SyncService(visitRepository, stubApi);
// Wait for NetInfo's initial state before allowing app-triggered sync requests.
syncService.setOnline(false);
