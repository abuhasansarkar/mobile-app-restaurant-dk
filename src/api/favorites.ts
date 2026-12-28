import { useEffect, useSyncExternalStore } from 'react';
import { api, currentSession, onIdentity, useSession } from './client';

/** Saved restaurants, shared by every heart in the app. */
let ids: ReadonlySet<string> = new Set();
let owner = '';
const listeners = new Set<() => void>();
const set = (next: Iterable<string>) => {
  ids = new Set(next);
  listeners.forEach((fn) => fn());
};
onIdentity(() => {
  if (owner && owner !== currentSession()?.user.id) {
    owner = '';
    set([]);
  }
});
export function rememberFavorites(items: { restaurantId: string }[]) {
  owner = currentSession()?.user.id ?? '';
  set(items.map((i) => i.restaurantId));
}
export function useFavorites() {
  const user = useSession()?.user.id;
  useEffect(() => {
    if (!user || owner === user) return;
    owner = user;
    api.GET('/api/v1/me/favorites').then(
      (r) => {
        if (owner === user) rememberFavorites(r.data!.items);
      },
      () => {
        if (owner === user) owner = '';
      },
    );
  }, [user]);
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => ids,
    () => ids,
  );
}
/** Shows the change at once and takes it back when the server refuses. */
export async function toggleFavorite(restaurantId: string) {
  const on = !ids.has(restaurantId);
  const change = (add: boolean) => set(add ? [...ids, restaurantId] : [...ids].filter((i) => i !== restaurantId));
  change(on);
  try {
    if (on) await api.POST('/api/v1/me/favorites', { body: { restaurantId } });
    else await api.DELETE('/api/v1/me/favorites/{restaurantId}', { params: { path: { restaurantId } } });
  } catch (error) {
    change(!on);
    throw error;
  }
}
