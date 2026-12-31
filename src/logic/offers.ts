import { clock, day, dayKey } from './time.ts';

/*
 * Timed offers (F42), the same rules as the web client (frontend/src/lib/customer/offers.ts). The API's
 * prices already are what the food costs now. A before price, and so a saving, is shown only when the
 * API sends one: Danish law decides when it may be shown.
 */
type Priced = { priceOre: number; beforePriceOre?: number };
type Dish = Priced & { variants: Priced[] };
/** The price on a dish: its only one, or "from" the cheapest size, with that one's before price. */
export function dishPrice(d: Dish) {
  const shown = d.variants.reduce<Priced | undefined>((a, v) => (a && a.priceOre <= v.priceOre ? a : v), undefined) ?? d;
  return { ore: shown.priceOre, before: shown.beforePriceOre ?? null, from: d.variants.length > 1 };
}

const isMidnight = (iso: string) => clock(iso, 1) === '00:00';
/** "Slutter kl. 17.00", "Slutter ved midnat" or "Til og med fre. 8. jan.". An end at 00:00 is the end of the day before. */
export function offerEnds(endsAt: string, en: number, now = Date.now()) {
  const end = Date.parse(endsAt);
  if (isMidnight(endsAt)) {
    const last = end - 60_000;
    if (dayKey(last) === dayKey(now)) return en ? 'Ends at midnight' : 'Slutter ved midnat';
    return en ? `Until ${day(last, en)}, that day included` : `Til og med ${day(last, en)}`;
  }
  // The night's last hours, 22–02, still read as "ends 02.00".
  const date = end - now < 20 * 3_600_000 ? '' : day(end, en) + ' ';
  return en ? `Ends ${date}${clock(end, en)}` : `Slutter ${date}kl. ${clock(end, en)}`;
}
/** An offer that starts later today. */
export function offerLater(o: { startsAt: string; endsAt: string }, price: string, en: number) {
  const from = clock(o.startsAt, en);
  if (isMidnight(o.endsAt)) return en ? `Offer today from ${from}: ${price}` : `Tilbud i dag fra kl. ${from}: ${price}`;
  return (en ? 'Offer today ' : 'Tilbud i dag kl. ') + `${from}–${clock(o.endsAt, en)}: ${price}`;
}

type Line = { qty: number; lineTotalOre: number; offer: { beforeUnitPriceOre: number | null } | null };
/** What the line cost before the offer; null when no before price may be shown. */
export function beforeTotal(l: Line) {
  const before = (l.offer?.beforeUnitPriceOre ?? 0) * l.qty;
  return before > l.lineTotalOre ? before : null;
}
/** Saved by offers; lines without a before price do not count. */
export const saved = (lines: Line[]) => lines.reduce((n, l) => n + (beforeTotal(l) ?? l.lineTotalOre) - l.lineTotalOre, 0);

type Issue = { code: string; lineId?: string; unitPriceOre?: number };
export type Cart = {
  groups: {
    scheduledFor: string | null;
    issues: Issue[];
    lines: { id: string; unitPriceOre: number | null; offer: { endsAt: string | null } | null }[];
  }[];
};
/** When the first offer price in the cart ends. A scheduled order keeps the price of its own time. */
export const cartOfferEnd = (cart: Cart | null | undefined) =>
  cart?.groups
    .filter((g) => !g.scheduledFor)
    .flatMap((g) => g.lines.flatMap((l) => l.offer?.endsAt ?? []))
    .sort((a, b) => Date.parse(a) - Date.parse(b))[0];
/**
 * The API tells about a changed price once, and several screens read the cart. What it said stays with
 * the line while its price stays the same, so nobody misses that an offer ended.
 */
export function keepPriceNotices<C extends Cart>(old: Cart | undefined, next: C): C {
  const before = old?.groups.flatMap((g) => g.issues.filter((i) => i.code === 'PRICE_CHANGED')) ?? [];
  if (!before.length) return next;
  return {
    ...next,
    groups: next.groups.map((g) => {
      const kept = before.filter(
        (i) =>
          g.lines.some((l) => l.id === i.lineId && l.unitPriceOre === i.unitPriceOre) &&
          !g.issues.some((n) => n.code === 'PRICE_CHANGED' && n.lineId === i.lineId),
      );
      return kept.length ? { ...g, issues: [...g.issues, ...kept] } : g;
    }),
  };
}
/**
 * How long to wait before loading again when prices change at `at`: just after it, or every 15 s while
 * the server still names a moment that has passed. Never longer than a timer can run (24.8 days).
 */
export function waitFor(at: string | null | undefined, now = Date.now()) {
  if (!at) return null;
  const ms = Date.parse(at) - now;
  return ms > 0 ? Math.min(ms + 1000, 2 ** 31 - 1) : 15_000;
}
