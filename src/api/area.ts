import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { seenCart } from './cart';
import { api } from './client';

/** A whole postcode ("2200 København N"): enough to look around, not to deliver to. */
export type Area = { text: string; postcode: string; city: string; location: { lat: number; lng: number } };
const KEY = 'rdk.area.v1';
let area: Area | null = null;
const listeners = new Set<() => void>();

/** Used while the cart has no address; the cart's address always goes first. */
export const currentArea = () => area;
export const useArea = () =>
  useSyncExternalStore((on) => {
    listeners.add(on);
    return () => void listeners.delete(on);
  }, currentArea);

function show(next: Area | null) {
  area = next;
  listeners.forEach((on) => on());
}
/** At start, before the first screen. */
export async function restoreArea() {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Area | null;
    if (saved?.text && typeof saved.location?.lat === 'number' && typeof saved.location.lng === 'number') show(saved);
  } catch {
    // Unreadable: the customer chooses again.
  }
}
/** The cart forgets its address first, so no order goes to the place from before. */
export async function chooseArea(next: Area) {
  seenCart((await api.DELETE('/api/v1/cart/address')).data!);
  show(next);
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
}
/** After choosing a real address, or signing out. */
export function clearArea() {
  show(null);
  void AsyncStorage.removeItem(KEY).catch(() => undefined);
}
