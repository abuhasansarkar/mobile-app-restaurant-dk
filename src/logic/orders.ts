type Text = [da: string, en: string];
export const ORDER_STATUS: Record<string, Text> = {
  placed: ['Ordre modtaget', 'Order received'],
  accepted: ['Accepteret', 'Accepted'],
  preparing: ['Tilberedes', 'Preparing'],
  ready: ['Klar', 'Ready'],
  picked_up: ['Afhentet', 'Picked up'],
  out_for_delivery: ['På vej', 'On the way'],
  delivered: ['Leveret', 'Delivered'],
  completed: ['Gennemført', 'Completed'],
  delivery_failed: ['Levering mislykkedes', 'Delivery failed'],
  rejected: ['Afvist af restauranten', 'Rejected by the restaurant'],
  cancelled_by_customer: ['Annulleret', 'Cancelled'],
  cancelled_by_restaurant: ['Annulleret af restauranten', 'Cancelled by the restaurant'],
  cancelled_by_admin: ['Annulleret af support', 'Cancelled by support'],
  expired: ['Udløbet', 'Expired'],
  awaiting_payment: ['Afventer betaling', 'Awaiting payment'],
  payment_expired: ['Betaling udløbet', 'Payment expired'],
};
export const PAYMENT_STATUS: Record<string, Text> = {
  unpaid: ['Ikke betalt', 'Unpaid'],
  pending: ['Afventer', 'Pending'],
  paid: ['Betalt', 'Paid'],
  failed: ['Fejlet', 'Failed'],
  uncollected: ['Ikke opkrævet', 'Uncollected'],
  cancelled: ['Annulleret', 'Cancelled'],
  partially_refunded: ['Delvist refunderet', 'Partially refunded'],
  refunded: ['Refunderet', 'Refunded'],
};
export const METHOD: Record<string, Text> = {
  pay_on_delivery: ['Kontant eller kort ved døren', 'Cash or card at the door'],
  pay_at_pickup: ['Betal ved afhentning', 'Pay at pickup'],
  online_card: ['Kort', 'Card'],
  online_mobilepay: ['MobilePay', 'MobilePay'],
};
const FINAL = new Set([
  'delivered',
  'completed',
  'delivery_failed',
  'rejected',
  'cancelled_by_customer',
  'cancelled_by_restaurant',
  'cancelled_by_admin',
  'expired',
  'payment_expired',
]);
export const isFinal = (status: string) => FINAL.has(status);
export const isDone = (status: string) => status === 'delivered' || status === 'completed';

const DELIVERY: Text[] = [ORDER_STATUS.placed, ORDER_STATUS.preparing, ORDER_STATUS.out_for_delivery, ORDER_STATUS.delivered];
const PICKUP: Text[] = [
  ORDER_STATUS.placed,
  ORDER_STATUS.preparing,
  ['Klar til afhentning', 'Ready for pickup'],
  ['Afhentet', 'Collected'],
];
/** The four steps of the design, and how far the order is (-1: not on the timeline). */
export function timeline(order: { status: string; fulfilment: string }): { steps: Text[]; index: number } {
  const pickup = order.fulfilment === 'pickup';
  const map: Record<string, number> = pickup
    ? { placed: 0, accepted: 1, preparing: 1, ready: 2, picked_up: 3, completed: 3 }
    : { placed: 0, accepted: 1, preparing: 1, ready: 1, picked_up: 2, out_for_delivery: 2, delivered: 3, completed: 3 };
  return { steps: pickup ? PICKUP : DELIVERY, index: map[order.status] ?? -1 };
}
/** The big line on the order. */
export function statusText(order: { status: string; fulfilment: string }): Text {
  if (order.fulfilment === 'pickup' && order.status === 'ready') return PICKUP[2];
  if (order.fulfilment === 'delivery' && order.status === 'ready') return ['Klar · venter på buddet', 'Ready · waiting for the driver'];
  if (order.fulfilment === 'delivery' && order.status === 'picked_up') return ['Buddet har din mad', 'The driver has your food'];
  return ORDER_STATUS[order.status] ?? [order.status.replaceAll('_', ' '), order.status.replaceAll('_', ' ')];
}
/** Cancelling is free until the restaurant accepts. */
export const canCancel = (status: string) => status === 'placed';

/** F38: messages stay open for a day after the order ended, so new ones may still come in. */
const CHAT_DAYS = 2;
export const chatVisible = (o: { status: string; createdAt: string; unreadMessages?: number }, now = Date.now()) =>
  !['awaiting_payment', 'payment_expired'].includes(o.status) &&
  (!isFinal(o.status) || now - Date.parse(o.createdAt) < CHAT_DAYS * 86_400_000 || (o.unreadMessages ?? 0) > 0);

export const REPORT_DAYS = 14;
export const reportable = (order: { status: string; createdAt: string }, now = Date.now()) =>
  order.status !== 'placed' &&
  order.status !== 'awaiting_payment' &&
  now - Date.parse(order.createdAt) <= REPORT_DAYS * 86_400_000;
