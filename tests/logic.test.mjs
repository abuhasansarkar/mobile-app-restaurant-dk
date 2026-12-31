import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appPath } from '../src/logic/links.ts';
import { chooseMethod, effectiveMethod, paymentOutcome, safePaymentUrl } from '../src/logic/payment.ts';
import { comboChoices, comboPrice, comboReady, initialPicks, setPick } from '../src/logic/combo.ts';
import { cashIn, cashResult, nextStep, parseKroner, sortTasks, waitsForKitchen } from '../src/logic/driver.ts';
import { canCancel, chatVisible, ORDER_STATUS, reportable, statusText, timeline } from '../src/logic/orders.ts';
import { beforeTotal, cartOfferEnd, dishPrice, keepPriceNotices, offerEnds, offerLater, saved, waitFor } from '../src/logic/offers.ts';
import { handoversFor, needsProof, proofOf } from '../src/logic/handover.ts';
import { storeLink, versionState } from '../src/logic/version.ts';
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
  assert.equal(appPath('https://restaurant.starpay.dk/en/group/Ab-c_123456789'), '/group?token=Ab-c_123456789');
  assert.equal(appPath('restaurantdk://group?token=Ab-c_123456789'), '/group?token=Ab-c_123456789');
  assert.equal(appPath('/group/a b'), '/');
  assert.equal(appPath('/group'), '/');
  assert.equal(appPath('/account/rewards'), '/rewards');
});
test('hand-over proof', () => {
  const task = (pinRequired, pinLocked = false, minAge = null) => ({ pinRequired, pinLocked, order: { minAge } });
  const state = (over = {}) => ({ pin: '', withoutPin: false, handover: null, idChecked: false, ...over });
  assert.equal(needsProof(task(false)), false);
  assert.deepEqual(proofOf(task(false), state()), {});
  assert.equal(proofOf(task(true), state({ pin: '12' })), null);
  assert.deepEqual(proofOf(task(true), state({ pin: '0123' })), { pin: '0123' });
  assert.equal(proofOf(task(true), state({ pin: '0123', withoutPin: true })), null);
  assert.deepEqual(proofOf(task(true), state({ withoutPin: true, handover: 'left_at_door' })), { handover: 'left_at_door' });
  // Locked after too many tries: only a reason counts, also when a code is still typed.
  assert.equal(proofOf(task(true, true), state({ pin: '0123' })), null);
  // Alcohol is never left at the door, and needs the ID check.
  assert.deepEqual(handoversFor(18), ['handed_to_other', 'customer_no_pin']);
  assert.equal(proofOf(task(true, false, 18), state({ withoutPin: true, handover: 'left_at_door', idChecked: true })), null);
  assert.equal(proofOf(task(true, false, 18), state({ pin: '0123' })), null);
  assert.deepEqual(proofOf(task(false, false, 16), state({ idChecked: true })), { idChecked: true });
});
test('minimum app version', () => {
  const app = (minBuild, latestBuild = 0) => ({ minBuild, latestBuild, storeUrl: null });
  assert.equal(versionState('9', app(10)), 'blocked');
  assert.equal(versionState('10', app(10, 12)), 'newer');
  assert.equal(versionState('12', app(10, 12)), 'ok');
  assert.equal(versionState('1', app(0)), 'ok');
  assert.equal(versionState(null, app(10)), 'ok');
  assert.equal(versionState('1.0.0', app(10)), 'ok');
  assert.equal(versionState('9', undefined), 'ok');
  assert.equal(storeLink('https://play.google.com/store/apps/details?id=x'), 'https://play.google.com/store/apps/details?id=x');
  assert.equal(storeLink('https://evil.test/play.google.com/'), null);
  assert.equal(storeLink(null), null);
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
  const now = Date.parse('2026-01-10T00:00:00Z');
  assert.equal(chatVisible({ status: 'awaiting_payment', createdAt: '2026-01-09T23:00:00Z' }, now), false);
  assert.equal(chatVisible({ status: 'preparing', createdAt: '2026-01-01T00:00:00Z' }, now), true);
  assert.equal(chatVisible({ status: 'delivered', createdAt: '2026-01-09T00:00:00Z' }, now), true);
  assert.equal(chatVisible({ status: 'delivered', createdAt: '2026-01-01T00:00:00Z' }, now), false);
  assert.equal(chatVisible({ status: 'delivered', createdAt: '2026-01-01T00:00:00Z', unreadMessages: 1 }, now), true);
  assert.equal(reportable({ status: 'delivered', createdAt: '2026-01-01T00:00:00Z' }, Date.parse('2026-02-01T00:00:00Z')), false);
});
test('Danish time in winter and summer', () => {
  assert.match(clock('2026-01-01T12:00:00Z', 1), /13.00/);
  assert.match(clock('2026-07-01T12:00:00Z', 0), /14.00/);
  assert.equal(dayKey('2026-06-30T22:30:00Z'), '2026-07-01');
  assert.match(eta('2026-01-01T12:00:00Z', 25, 35, 1), /13.25–13.35/);
});
test('offers: the price on a dish', () => {
  const size = (priceOre, beforePriceOre) => ({ priceOre, ...(beforePriceOre ? { beforePriceOre } : {}) });
  assert.deepEqual(dishPrice({ priceOre: 7920, beforePriceOre: 9900, variants: [] }), { ore: 7920, before: 9900, from: false });
  // Without a before price from the API nothing is struck through.
  assert.deepEqual(dishPrice({ priceOre: 7920, variants: [] }), { ore: 7920, before: null, from: false });
  assert.deepEqual(dishPrice({ priceOre: 5000, variants: [size(9000, 12000), size(7000, 8000)] }), { ore: 7000, before: 8000, from: true });
});
test('offers: when they end and begin, Danish time', () => {
  const now = Date.parse('2027-01-08T14:00:00Z');
  assert.equal(offerEnds('2027-01-08T16:00:00Z', 0, now), 'Slutter kl. 17.00');
  assert.equal(offerEnds('2027-01-08T16:00:00Z', 1, now), 'Ends 17:00');
  assert.equal(offerEnds('2027-01-08T23:00:00Z', 0, now), 'Slutter ved midnat');
  assert.match(offerEnds('2027-01-09T23:00:00Z', 1, now), /^Until Sat,? 9 Jan, that day included$/);
  assert.match(offerEnds('2027-01-09T23:00:00Z', 0, now), /^Til og med lør\.? .*9\. jan/);
  assert.match(offerEnds('2027-01-10T16:00:00Z', 0, now), /^Slutter .*10\. jan.* kl\. 17\.00$/);
  // Summer time: midnight is 22:00 UTC.
  assert.equal(offerEnds('2027-07-01T22:00:00Z', 1, Date.parse('2027-07-01T10:00:00Z')), 'Ends at midnight');
  const later = { startsAt: '2027-01-08T16:00:00Z', endsAt: '2027-01-08T19:00:00Z' };
  assert.equal(offerLater(later, '79,20 kr.', 0), 'Tilbud i dag kl. 17.00–20.00: 79,20 kr.');
  assert.equal(offerLater({ ...later, endsAt: '2027-01-08T23:00:00Z' }, 'DKK 79.20', 1), 'Offer today from 17:00: DKK 79.20');
});
test('offers: savings count only lines with a before price', () => {
  const line = (qty, lineTotalOre, before) => ({ qty, lineTotalOre, offer: before === undefined ? null : { beforeUnitPriceOre: before } });
  assert.equal(beforeTotal(line(2, 15840, 9900)), 19800);
  assert.equal(beforeTotal(line(2, 15840, null)), null);
  assert.equal(beforeTotal(line(1, 9900, 9900)), null);
  assert.equal(saved([line(2, 15840, 9900), line(1, 5000, null), line(1, 3000)]), 3960);
});
test('offers: the cart follows its prices', () => {
  const line = (id, unitPriceOre, endsAt) => ({ id, unitPriceOre, offer: endsAt ? { endsAt } : null });
  const group = (lines, issues = [], scheduledFor = null) => ({ lines, issues, scheduledFor });
  const early = '2027-01-08T16:00:00Z',
    late = '2027-01-08T19:00:00Z';
  assert.equal(cartOfferEnd({ groups: [group([line('a', 1, late), line('b', 1, early)]), group([line('c', 1)])] }), early);
  // A scheduled order has the price of its own time, whatever the clock says.
  assert.equal(cartOfferEnd({ groups: [group([line('a', 1, early)], [], '2027-01-09T16:00:00Z')] }), undefined);
  assert.equal(cartOfferEnd(undefined), undefined);

  const notice = { code: 'PRICE_CHANGED', lineId: 'a', unitPriceOre: 9900 };
  const told = { groups: [group([line('a', 9900)], [notice])] };
  assert.deepEqual(keepPriceNotices(told, { groups: [group([line('a', 9900)])] }).groups[0].issues, [notice]);
  assert.deepEqual(keepPriceNotices(told, told).groups[0].issues, [notice]);
  // Gone when the price moved again or the dish left the cart.
  assert.deepEqual(keepPriceNotices(told, { groups: [group([line('a', 7920)])] }).groups[0].issues, []);
  assert.deepEqual(keepPriceNotices(told, { groups: [group([line('b', 9900)])] }).groups[0].issues, []);

  const now = Date.parse(early);
  assert.equal(waitFor(null, now), null);
  assert.equal(waitFor(late, now), 3 * 3_600_000 + 1000);
  assert.equal(waitFor(early, now), 15_000);
  // A longer timer would fire at once.
  assert.equal(waitFor('2027-12-31T00:00:00Z', now), 2 ** 31 - 1);
});
