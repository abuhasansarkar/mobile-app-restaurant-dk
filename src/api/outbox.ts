import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { api, ApiError, currentSession, isOffline } from './client';

/**
 * Offline queue for driver steps, the same rules as the web driver app. A step that never got an
 * answer is kept with its idempotency key and sent again, so it counts once even when the first
 * try did reach the server. One waiting step per task.
 */
export type Kind = 'accept' | 'picked-up' | 'out-for-delivery' | 'complete' | 'fail';
export type Queued = { key: string; user: string; taskId: string; number: string; kind: Kind; body: object };
const KEY = 'rdk.driver.outbox.v1';
let items: Queued[] = [];
/** The steps the driver should know about: saved, and not being sent at this moment. */
let waiting: Queued[] = [];
const sending = new Set<string>();
const notify = () => {
  waiting = items.filter((i) => !sending.has(i.key));
  listeners.forEach((fn) => fn());
};
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const load = () =>
  (loaded ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const saved: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(saved)) items = saved as Queued[];
      notify();
    })
    .catch(() => undefined));
async function save(next: Queued[]) {
  items = next;
  notify();
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
}
async function post(q: Queued) {
  const params = { path: { taskId: q.taskId }, header: { 'idempotency-key': q.key } };
  const body = q.body as never;
  if (q.kind === 'accept') await api.POST('/api/v1/delivery/tasks/{taskId}/accept', { params, body });
  else if (q.kind === 'picked-up') await api.POST('/api/v1/delivery/tasks/{taskId}/picked-up', { params, body });
  else if (q.kind === 'out-for-delivery')
    await api.POST('/api/v1/delivery/tasks/{taskId}/out-for-delivery', { params, body });
  else if (q.kind === 'complete') await api.POST('/api/v1/delivery/tasks/{taskId}/complete', { params, body });
  else await api.POST('/api/v1/delivery/tasks/{taskId}/fail', { params, body });
}
/** No answer, or an answer that says nothing about the step itself. */
const later = (error: unknown) =>
  isOffline(error) || (error instanceof ApiError && (error.status >= 500 || [0, 401, 429].includes(error.status)));
/** True when the step was saved for later because there is no connection. */
export async function sendStep(taskId: string, number: string, kind: Kind, body: object): Promise<boolean> {
  await load();
  const step: Queued = { key: randomUUID(), user: currentSession()?.user.id ?? '', taskId, number, kind, body };
  sending.add(step.key);
  try {
    // Stored first: closing the app in the middle of sending must not lose a delivery.
    await save([...items.filter((i) => i.taskId !== taskId), step]);
    let error: unknown;
    try {
      await post(step);
    } catch (e) {
      error = e;
    }
    if (error && isOffline(error)) return true;
    await save(items.filter((i) => i.key !== step.key));
    if (error) throw error;
    return false;
  } finally {
    sending.delete(step.key);
    notify();
  }
}
let replaying: Promise<{ sent: number; refused: { step: Queued; error: unknown }[] }> | null = null;
export function replaySteps() {
  return (replaying ??= (async () => {
    await load();
    const result = { sent: 0, refused: [] as { step: Queued; error: unknown }[] };
    const user = currentSession()?.user.id;
    for (const step of waiting.filter((i) => i.user === user)) {
      try {
        await post(step);
        result.sent++;
      } catch (error) {
        if (later(error)) break;
        result.refused.push({ step, error });
      }
      await save(items.filter((i) => i.key !== step.key));
    }
    return result;
  })().finally(() => {
    replaying = null;
  }));
}
export function useSteps() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      void load();
      return () => {
        listeners.delete(fn);
      };
    },
    () => waiting,
    () => waiting,
  );
}
