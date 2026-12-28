import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appPath } from '../src/logic/links.ts';
import { chooseMethod, effectiveMethod, paymentOutcome, safePaymentUrl } from '../src/logic/payment.ts';
import { comboChoices, comboPrice, comboReady, initialPicks, setPick } from '../src/logic/combo.ts';
import { cashIn, cashResult, nextStep, parseKroner, sortTasks, waitsForKitchen } from '../src/logic/driver.ts';
import { canCancel, ORDER_STATUS, reportable, statusText, timeline } from '../src/logic/orders.ts';
import { clock, dayKey, eta } from '../src/logic/time.ts';

const id = '01a2b1ab-f024-76d1-b56b-e0229a1d0edf';
test('links open only known screens', () => {
  assert.equal(appPath(`https://restaurant.starpay.dk/en/orders/${id}?payment=return`), `/tracking?id=${id}`);
  assert.equal(appPath(`/delivery/task/${id}`), `/task?id=${id}`);
  assert.equal(appPath(`restaurantdk://payment?id=${id}`), `/payment?id=${id}`);
  assert.equal(appPath('https://restaurant.starpay.dk/reset?token=abc_DEF-1'), '/reset?token=abc_DEF-1');
  assert.equal(appPath('/reset?token=a b<script>'), '/login');
  assert.equal(appPath('/en/r/demo-pizzeria'), '/restaurant?slug=demo-pizzeria');
  assert.equal(appPath('restaurantdk://login/google#code=secret'), '/login');
  assert.equal(appPath('https://evil.test/admin/users'), '/');
  assert.equal(appPath('restaurantdk://'), '/');
  assert.equal(appPath('/orders'), '/orders');
});
test('payment outcome', () => {
  const o = (paymentStatus, orderStatus = 'awaiting_payment') => ({ paymentStatus, orderStatus, paymentMethod: 'online_card' });
  const session = { url: 'https://pay.test/x', status: 'open' };
  assert.deepEqual(paymentOutcome({ status: 'awaiting_payment', session, orders: [o('pending')] }), { kind: 'waiting', url: session.url });
  assert.equal(paymentOutcome({ status: 'paid', session: null, orders: [o('paid', 'placed')] }).kind, 'paid');
  assert.equal(paymentOutcome({ status: 'failed', session: null, orders: [o('failed', 'payment_expired')] }).kind, 'expired');
  assert.equal(paymentOutcome({ status: 'not_required', session: null, orders: [] }).kind, 'none');
  assert.equal(paymentOutcome({ status: 'failed', session: { ...session, status: 'expired' }, orders: [o('failed')] }).url, null);
  assert.equal(safePaymentUrl('javascript:alert(1)'), null);
  assert.equal(safePaymentUrl('http://pay.test'), null);
  assert.equal(safePaymentUrl('https://checkout.stripe.com/c/1'), 'https://checkout.stripe.com/c/1');
});
test('one online method per checkout', () => {
  const allowed = { a: ['online_card', 'online_mobilepay'], b: ['online_card', 'online_mobilepay'], c: ['pay_on_delivery'] };
  assert.deepEqual(chooseMethod({ b: 'online_card' }, allowed, 'a', 'online_mobilepay'), { a: 'online_mobilepay', b: 'online_mobilepay' });
  assert.equal(effectiveMethod('online_card', ['pay_on_delivery']), 'pay_on_delivery');
});
test('combo picks', () => {
  const combo = {
    priceOre: 10000,
    slots: [
      { id: 'p', minSelect: 1, maxSelect: 1, allowRepeat: false, choices: [{ id: 'a', supplementOre: 0 }, { id: 'b', supplementOre: 1500 }] },
      { id: 'd', minSelect: 2, maxSelect: 2, allowRepeat: true, choices: [{ id: 'c', supplementOre: 200 }] },
    ],
  };
  let picks = initialPicks(combo);
  assert.equal(comboReady(combo, picks), false);
  picks = setPick(setPick(picks, combo.slots[0], 'a', 1), combo.slots[0], 'b', 1);
  picks = setPick(picks, combo.slots[1], 'c', 9);
  assert.equal(comboReady(combo, picks), true);
  assert.equal(comboPrice(combo, picks), 11900);
  assert.deepEqual(comboChoices(combo, picks), [{ slotId: 'p', choiceId: 'b', qty: 1 }, { slotId: 'd', choiceId: 'c', qty: 2 }]);
});
test('driver money and steps', () => {
  assert.equal(parseKroner('1.249,50'), 124950);
  assert.equal(parseKroner('200'), 20000);
  assert.equal(parseKroner('12,345'), null);
  assert.equal(parseKroner(''), null);
  assert.deepEqual(cashResult(15800, 20000, false), { ok: true, change: 4200, collected: 15800 });
  assert.deepEqual(cashResult(15800, 20000, true), { ok: true, change: 4200, collected: 20000 });
  assert.deepEqual(cashResult(15820, 15800, false), { ok: true, change: 0, collected: 15800 });
  assert.equal(cashResult(15800, 10000, false).ok, false);
  assert.equal(nextStep('accepted'), 'picked-up');
  assert.equal(nextStep('out_for_delivery'), null);
  const task = (status, ready) => ({ status, assignedAt: '2026-01-01', order: { status: 'preparing', estimatedReadyAt: ready, scheduledFor: null }, payment: null });
  assert.equal(waitsForKitchen(task('accepted', null)), true);
  assert.deepEqual(sortTasks([task('assigned', null), task('out_for_delivery', null)]).map((t) => t.status), ['out_for_delivery', 'assigned']);
  assert.equal(cashIn({ status: 'delivered', payment: { status: 'paid', amountDueOre: 100, collectionMethod: 'cash', collectedDifferenceOre: 20 } }), 120);
});
test('order timeline', () => {
  assert.equal(timeline({ status: 'ready', fulfilment: 'pickup' }).index, 2);
  assert.equal(timeline({ status: 'ready', fulfilment: 'delivery' }).index, 1);
  assert.equal(timeline({ status: 'rejected', fulfilment: 'delivery' }).index, -1);
  for (const status of Object.keys(ORDER_STATUS)) assert.ok(statusText({ status, fulfilment: 'delivery' })[1]);
  assert.equal(canCancel('accepted'), false);
  assert.equal(reportable({ status: 'delivered', createdAt: '2026-01-01T00:00:00Z' }, Date.parse('2026-02-01T00:00:00Z')), false);
});
test('Danish time in winter and summer', () => {
  assert.match(clock('2026-01-01T12:00:00Z', 1), /13.00/);
  assert.match(clock('2026-07-01T12:00:00Z', 0), /14.00/);
  assert.equal(dayKey('2026-06-30T22:30:00Z'), '2026-07-01');
  assert.match(eta('2026-01-01T12:00:00Z', 25, 35, 1), /13.25–13.35/);
});
