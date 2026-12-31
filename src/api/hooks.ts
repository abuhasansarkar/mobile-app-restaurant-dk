import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { waitFor } from '../logic/offers';
import { currentGuest, currentSession, onIdentity, useGuest, useSession } from './client';

type Entry = { data: unknown; at: number };
/** Last answers, so going back to a screen shows it at once while it refreshes. Memory only. */
const cache = new Map<string, Entry>();
let person = '';
onIdentity(() => {
  const now = currentSession()?.user.id ?? currentGuest()?.phone ?? '';
  if (now !== person) cache.clear();
  person = now;
});

export type Resource<T> = {
  data?: T;
  error?: unknown;
  busy: boolean;
  /** When `data` was fetched. */
  at: number;
  reload: (quiet?: boolean) => Promise<void>;
  mutate: (data: T) => void;
};
/**
 * Loads on focus, when the app returns to the front and every `poll` ms. Replies after leaving the
 * screen, a new key or a change of account are ignored. A failed refresh keeps the last answer.
 * `changesAt` tells from the data when prices change next (F42): it is loaded again right then.
 */
export function useResource<T>(
  load: () => Promise<T>,
  key: string,
  poll = 0,
  changesAt?: (data: T) => string | null | undefined,
): Resource<T> {
  const user = useSession()?.user.id,
    guest = useGuest()?.phone;
  const owner = (user ?? guest ?? 'guest') + ':' + key;
  type State = { owner: string; data?: T; error?: unknown; busy: boolean; at: number };
  const first = (): State => {
    const hit = cache.get(owner);
    return { owner, data: hit?.data as T | undefined, at: hit?.at ?? 0, busy: true };
  };
  const [stored, set] = useState<State>(first);
  const state = stored.owner === owner ? stored : first();
  const fn = useRef(load);
  useEffect(() => {
    fn.current = load;
  }, [load]);
  const generation = useRef(0);
  const save = useCallback(
    (data: T) => {
      const at = Date.now();
      cache.set(owner, { data, at });
      if (cache.size > 60) cache.delete(cache.keys().next().value!);
      set({ owner, data, at, busy: false });
    },
    [owner],
  );
  const reload = useCallback(
    async (quiet = false) => {
      const n = ++generation.current;
      if (!quiet) set((s) => (s.owner === owner ? { ...s, busy: true } : first()));
      try {
        const data = await fn.current();
        if (generation.current === n) save(data);
      } catch (error) {
        if (generation.current === n)
          set((s) => (s.owner === owner ? { ...s, error, busy: false } : { owner, error, busy: false, at: 0 }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `first` only reads `owner`.
    [owner, save],
  );
  const mutate = useCallback(
    (data: T) => {
      generation.current++;
      save(data);
    },
    [save],
  );
  useFocusEffect(
    useCallback(() => {
      void reload();
      const timer = poll ? setInterval(() => void reload(true), poll) : null;
      const app = AppState.addEventListener('change', (s) => {
        if (s === 'active') void reload(true);
      });
      return () => {
        generation.current++;
        if (timer) clearInterval(timer);
        app.remove();
      };
    }, [reload, poll]),
  );
  const next = state.data === undefined ? undefined : changesAt?.(state.data),
    { at, error } = state;
  useFocusEffect(
    useCallback(() => {
      const ms = waitFor(next);
      if (ms === null) return;
      const timer = setTimeout(() => void reload(true), ms);
      return () => clearTimeout(timer);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- every answer, also a failed one, starts a new wait.
    }, [next, at, error, reload]),
  );
  return { data: state.data, error: state.error, busy: state.busy, at: state.at, reload, mutate };
}
export function useAction() {
  const pending = useRef(false),
    [busy, set] = useState(false),
    [error, fail] = useState<unknown>();
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    set(true);
    fail(undefined);
    try {
      await action();
    } catch (e) {
      fail(e);
    } finally {
      pending.current = false;
      set(false);
    }
  }
  return { busy, error, run, clear: () => fail(undefined) };
}
