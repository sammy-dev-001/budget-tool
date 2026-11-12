import { DeviceEventEmitter } from 'react-native';
import { invalidateAllQueries } from './queryClient';

export const EVENTS = {
  DB_UPDATED: 'DB_UPDATED',
} as const;

export function emitDbUpdated() {
  DeviceEventEmitter.emit(EVENTS.DB_UPDATED);
  invalidateAllQueries();
}
