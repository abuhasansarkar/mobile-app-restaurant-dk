import * as Crypto from 'expo-crypto';
import { api, vault } from './client';

/**
 * One order attempt. Its key is saved before the order is sent, so an order that was placed just
 * as the connection dropped or the app closed is found again instead of being placed twice.
 * Only the key and a hash of the contents are stored.
 */
export type Attempt = { key: string; print: string; at: number };
const slot = (who: string) => 'attempt.' + who.replace(/[^\w.-]/g, '_');
export async function readAttempt(who: string): Promise<Attempt | null> {
  try {
    const a = JSON.parse((await vault.read(slot(who))) ?? 'null') as Attempt | null;
    return a && typeof a.key === 'string' && Date.now() - a.at < 86_400_000 ? a : null;
  } catch {
    return null;
  }
}
export const clearAttempt = (who: string) => vault.write(slot(who), null);
export async function prepareAttempt(who: string, contents: unknown): Promise<Attempt> {
  const print = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, JSON.stringify(contents));
  const previous = await readAttempt(who);
  if (previous?.print === print) return previous;
  const next = { key: Crypto.randomUUID(), print, at: Date.now() };
  await vault.write(slot(who), JSON.stringify(next));
  return next;
}
/** The order an earlier attempt made, if any. */
export async function recoverAttempt(key: string) {
  const { data } = await api.GET('/api/v1/checkouts/recover', { params: { header: { 'idempotency-key': key } } });
  return data?.checkoutId ?? null;
}
const GUEST_ORDERS = 'guest.orders';
/** Guests have no order history on the server; this phone remembers which orders it placed. */
export async function guestOrders(): Promise<string[]> {
  try {
    const list: unknown = JSON.parse((await vault.read(GUEST_ORDERS)) ?? '[]');
    return Array.isArray(list) ? list.filter((i) => typeof i === 'string') : [];
  } catch {
    return [];
  }
}
export async function rememberGuestOrder(id: string) {
  const list = await guestOrders();
  await vault.write(GUEST_ORDERS, JSON.stringify([id, ...list.filter((i) => i !== id)].slice(0, 20)));
}
