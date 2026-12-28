const zone = 'Europe/Copenhagen';
const make = (en: number, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(en ? 'en-GB' : 'da-DK', { timeZone: zone, ...options });
export const clock = (iso: string | number | Date, en: number) =>
  make(en, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const day = (iso: string | number | Date, en: number) =>
  make(en, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso));
export const dateTime = (iso: string | number | Date, en: number) => day(iso, en) + ' ' + clock(iso, en);
/** Same calendar day in Denmark. */
export const dayKey = (iso: string | number | Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
export const eta = (from: string, min: number | null, max: number | null, en: number) =>
  min == null || max == null
    ? null
    : clock(Date.parse(from) + min * 60_000, en) + '–' + clock(Date.parse(from) + max * 60_000, en);
