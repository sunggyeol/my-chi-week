// Feed times are floating wall-clock values encoded as UTC (docs/data-audit.md §5): always format in UTC.
const fmtTime = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
const fmtShort = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'short', day: 'numeric' });
const fmtDay = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const fmtDayLong = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

export const time = (ms: number) => fmtTime.format(ms);
export const range = (a: number, b: number) => `${time(a)}-${time(b)}`;
/** date is "YYYY-MM-DD" (local conference date). */
export const dayLabel = (date: string, long = false) => (long ? fmtDayLong : fmtDay).format(Date.parse(`${date}T12:00:00Z`));
/** Compact day label for tabs: "Mon 13". */
export const dayShort = (date: string) => fmtShort.format(Date.parse(`${date}T12:00:00Z`)).replace(',', '');
