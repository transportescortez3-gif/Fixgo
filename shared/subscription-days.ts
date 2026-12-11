export const SUBSCRIPTION_TIME_ZONE = "America/Santiago";
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function calendarDayNumber(value: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value);
  return Date.UTC(part("year"), part("month") - 1, part("day")) / MS_PER_DAY;
}

export function calendarDaysUntil(
  end: Date | string | null | undefined,
  now: Date = new Date(),
  timeZone = SUBSCRIPTION_TIME_ZONE,
): number {
  const endDate = end instanceof Date ? end : new Date(end ?? NaN);
  if (!Number.isFinite(endDate.getTime()) || !Number.isFinite(now.getTime())) return 0;

  return Math.max(
    0,
    calendarDayNumber(endDate, timeZone) - calendarDayNumber(now, timeZone),
  );
}
