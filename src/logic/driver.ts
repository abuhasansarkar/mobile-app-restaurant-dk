export type Step = 'accept' | 'picked-up' | 'out-for-delivery';
type TaskLike = {
  status: string;
  assignedAt: string;
  order: { status: string; estimatedReadyAt: string | null; scheduledFor: string | null };
  payment: {
    status: string;
    amountDueOre: number;
    collectionMethod: string | null;
    collectedDifferenceOre: number | null;
  } | null;
};
export const nextStep = (status: string): Step | null =>
  status === 'assigned' ? 'accept' : status === 'accepted' ? 'picked-up' : status === 'picked_up' ? 'out-for-delivery' : null;
/** Picking up needs the kitchen to have marked the order ready. */
export const waitsForKitchen = (t: TaskLike) => t.status === 'accepted' && t.order.status !== 'ready';

const RANK: Record<string, number> = { out_for_delivery: 0, picked_up: 1, accepted: 2, assigned: 3 };
const readyAt = (t: TaskLike) => t.order.estimatedReadyAt ?? t.order.scheduledFor ?? t.assignedAt;
export const sortTasks = <T extends TaskLike>(tasks: T[]) =>
  [...tasks].sort((a, b) => (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) || readyAt(a).localeCompare(readyAt(b)));

export const amountDue = (t: Pick<TaskLike, 'payment'>) =>
  !t.payment || t.payment.status === 'paid' ? 0 : t.payment.amountDueOre;

/** What a finished delivery brought in as cash. */
export function cashIn(t: Pick<TaskLike, 'payment' | 'status'>): number {
  const p = t.payment;
  return t.status === 'delivered' && p?.collectionMethod === 'cash' ? p.amountDueOre + (p.collectedDifferenceOre ?? 0) : 0;
}
/** "249,50" or "1.249,50" → øre; null when it is not an amount. */
export function parseKroner(text: string): number | null {
  const v = text.trim().replace(/\s|kr\.?$/gi, '');
  const plain = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(v) ? v.replaceAll('.', '') : v;
  if (!/^\d{1,6}([.,]\d{1,2})?$/.test(plain)) return null;
  return Math.round(Number(plain.replace(',', '.')) * 100);
}
/**
 * Cash at the door (design 08): the driver types what the customer hands over, the app shows the
 * change, and the order's amount is what is recorded as collected. Handing back no change
 * (a tip) records the full amount.
 */
export function cashResult(due: number, received: number | null, keepChange: boolean) {
  if (received === null) return { ok: false, change: 0, collected: 0 };
  // Danish coins stop at 50 øre, so a cash payment may be up to 25 øre short.
  const ok = received >= due - 25;
  return { ok, change: Math.max(0, received - due), collected: keepChange || received < due ? received : due };
}
