/** The web client follows the same rules (frontend/src/lib/customer/payment.ts). */
export type Method = 'pay_on_delivery' | 'pay_at_pickup' | 'online_card' | 'online_mobilepay';
export const isOnline = (method: string | undefined | null) => !!method && method.startsWith('online_');

type Status = {
  status: 'not_required' | 'awaiting_payment' | 'paid' | 'partially_paid' | 'failed';
  session: { url: string | null; status: string } | null;
  orders: { orderStatus: string; paymentMethod: string; paymentStatus: string }[];
};
export type Outcome = 'none' | 'waiting' | 'paid' | 'partial' | 'failed' | 'expired';

export function paymentOutcome(s: Status): { kind: Outcome; url: string | null } {
  const online = s.orders.filter((o) => isOnline(o.paymentMethod));
  const url = s.session?.status === 'open' ? s.session.url : null;
  if (s.status === 'not_required' || !online.length) return { kind: 'none', url: null };
  if (online.every((o) => o.orderStatus === 'payment_expired')) return { kind: 'expired', url: null };
  if (s.status === 'paid') return { kind: 'paid', url: null };
  if (s.status === 'partially_paid') return { kind: 'partial', url };
  if (s.status === 'failed') return { kind: 'failed', url };
  return { kind: 'waiting', url };
}
/** Only an https page (or a local test page) may open as a payment page. */
export const safePaymentUrl = (url: string | null | undefined) =>
  url && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)([:/]|$))/i.test(url) ? url : null;

export const effectiveMethod = <M extends string>(chosen: M | undefined, allowed: readonly M[]): M | undefined =>
  chosen && allowed.includes(chosen) ? chosen : allowed[0];

/** The API takes one online method per checkout, so other online groups follow the new choice. */
export function chooseMethod<M extends string>(
  chosen: Record<string, M | undefined>,
  allowed: Record<string, readonly M[]>,
  id: string,
  method: M,
): Record<string, M | undefined> {
  const next = { ...chosen, [id]: method };
  if (!isOnline(method)) return next;
  for (const [other, methods] of Object.entries(allowed)) {
    if (other === id) continue;
    const now = effectiveMethod(chosen[other], methods);
    if (isOnline(now) && now !== method && methods.includes(method)) next[other] = method;
  }
  return next;
}
