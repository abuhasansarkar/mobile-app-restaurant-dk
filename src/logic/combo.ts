/** Combo rules, the same as the web client (frontend/src/lib/customer/combo.ts). */
type Choice = { id: string; supplementOre: number };
type Slot = { id: string; minSelect: number; maxSelect: number; allowRepeat: boolean; choices: Choice[] };
type Combo = { priceOre: number; slots: Slot[] };
export type Picks = Record<string, Record<string, number>>;

export const slotCount = (picks: Picks, slot: string) =>
  Object.values(picks[slot] ?? {}).reduce((n, q) => n + q, 0);

/** A slot with one choice and a fixed count is filled in. */
export function initialPicks(combo: Combo): Picks {
  const picks: Picks = {};
  for (const s of combo.slots) {
    const only = s.choices.length === 1 ? s.choices[0] : undefined;
    if (only && s.minSelect === s.maxSelect && (s.minSelect === 1 || s.allowRepeat))
      picks[s.id] = { [only.id]: s.minSelect };
  }
  return picks;
}
export function setPick(picks: Picks, slot: Slot, choice: string, qty: number): Picks {
  if (slot.maxSelect === 1) return { ...picks, [slot.id]: qty > 0 ? { [choice]: 1 } : {} };
  const now = { ...(picks[slot.id] ?? {}) };
  const room = slot.maxSelect - (slotCount(picks, slot.id) - (now[choice] ?? 0));
  const next = Math.max(0, Math.min(qty, slot.allowRepeat ? room : 1, room));
  if (next) now[choice] = next;
  else delete now[choice];
  return { ...picks, [slot.id]: now };
}
export const comboReady = (combo: Combo, picks: Picks) =>
  combo.slots.every((s) => slotCount(picks, s.id) >= s.minSelect);
export const comboPrice = (combo: Combo, picks: Picks) =>
  combo.slots.reduce(
    (sum, s) => sum + s.choices.reduce((n, c) => n + c.supplementOre * (picks[s.id]?.[c.id] ?? 0), 0),
    combo.priceOre,
  );
export const comboChoices = (combo: Combo, picks: Picks) =>
  combo.slots.flatMap((s) =>
    s.choices
      .filter((c) => (picks[s.id]?.[c.id] ?? 0) > 0)
      .map((c) => ({ slotId: s.id, choiceId: c.id, qty: picks[s.id][c.id] })),
  );
