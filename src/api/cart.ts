import { keepPriceNotices, type Cart } from '../logic/offers';

let last: Cart | undefined;
/**
 * Every cart the API answers with, also after a change, passes here: a changed price is told only
 * once (F42: an offer that ended), but it must stay in sight on the next screen too.
 */
export function seenCart<C extends Cart>(cart: C): C {
  const next = keepPriceNotices(last, cart);
  last = next;
  return next;
}
