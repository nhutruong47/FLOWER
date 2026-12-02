// Vietnamese date and time display (TASK-032). The API sends ISO-8601 UTC; screens show shop time in Vietnam.

/** The time zone every FlowerChain shop works in. */
export const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh";

export type DateInput = string | number | Date;

export interface VietnameseDateOptions {
  /** Show the year. Default true. */
  withYear?: boolean;
  /** IANA time zone. Default VIETNAM_TIME_ZONE. */
  timeZone?: string;
}

type DateParts = { day: string; month: string; year: string; hour: string; minute: string };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("vi-VN", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

// The parts are assembled by hand: ICU puts the time first for vi-VN ("15:30 24/11/2026"), and the order
// may differ between engines. Assembling the parts keeps one format everywhere.
function dateParts(value: DateInput, timeZone: string): DateParts | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts: DateParts = { day: "", month: "", year: "", hour: "", minute: "" };
  for (const part of formatterFor(timeZone).formatToParts(date)) {
    if (part.type in parts) parts[part.type as keyof DateParts] = part.value;
  }
  return parts;
}

function datePart(parts: DateParts, withYear: boolean) {
  return withYear ? `${parts.day}/${parts.month}/${parts.year}` : `${parts.day}/${parts.month}`;
}

/** "24/11/2026", or "24/11" without the year. An invalid date shows "—". */
export function formatDateVi(value: DateInput, { withYear = true, timeZone = VIETNAM_TIME_ZONE }: VietnameseDateOptions = {}) {
  const parts = dateParts(value, timeZone);
  return parts ? datePart(parts, withYear) : "—";
}

/** "15:30" (24-hour clock). An invalid date shows "—". */
export function formatTimeVi(value: DateInput, { timeZone = VIETNAM_TIME_ZONE }: Pick<VietnameseDateOptions, "timeZone"> = {}) {
  const parts = dateParts(value, timeZone);
  return parts ? `${parts.hour}:${parts.minute}` : "—";
}

/** "24/11/2026 15:30", or "24/11 15:30" without the year. An invalid date shows "—". */
export function formatDateTimeVi(value: DateInput, { withYear = true, timeZone = VIETNAM_TIME_ZONE }: VietnameseDateOptions = {}) {
  const parts = dateParts(value, timeZone);
  return parts ? `${datePart(parts, withYear)} ${parts.hour}:${parts.minute}` : "—";
}

/** "01/11 – 24/11/2026" within one year, otherwise "15/12/2025 – 10/01/2026". */
export function formatDateRangeVi(from: DateInput, to: DateInput, { timeZone = VIETNAM_TIME_ZONE }: Pick<VietnameseDateOptions, "timeZone"> = {}) {
  const start = dateParts(from, timeZone);
  const end = dateParts(to, timeZone);
  if (!start || !end) return "—";
  return `${datePart(start, start.year !== end.year)} – ${datePart(end, true)}`;
}
