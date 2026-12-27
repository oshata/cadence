import type { PersistedState } from '../hooks/useLocalProgress';

export const BACKUP_FORMAT_VERSION = 1;

export interface CadenceBackupPayload {
  app: 'cadence';
  version: number;
  exportedAt: string;
  state: PersistedState;
}

export function serializeProfileBackup(state: PersistedState): string {
  const payload: CadenceBackupPayload = {
    app: 'cadence',
    version: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    state,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseProfileBackup(
  jsonText: string,
  sanitize: (raw: Partial<PersistedState>) => PersistedState,
): PersistedState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Backup file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid Cadence backup format.');
  }

  const obj = parsed as Partial<CadenceBackupPayload>;
  if (obj.app !== 'cadence') {
    throw new Error('This file is not a Cadence profile backup (missing "app": "cadence").');
  }
  if (!obj.state || typeof obj.state !== 'object') {
    throw new Error('Backup file is missing its "state" data.');
  }

  return sanitize(obj.state);
}
