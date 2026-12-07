/**
 * Small, dependency free date formatter using the well known
 * Moment.js / Day.js format tokens.
 *
 * Text inside square brackets is emitted literally: `[KW]WW` -> `KW07`.
 */

const TOKEN_RE =
  /\[([^\]]*)\]|YYYY|YY|GGGG|Q|MMMM|MMM|MM|M|DDDD|DDD|DD|D|dddd|ddd|dd|d|E|WW|W|HH|H|hh|h|kk|k|mm|m|ss|s|SSS|A|a|X|x/g;

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

/** ISO-8601 week number and week based year. */
export function isoWeek(date: Date): { week: number; year: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7; // Monday = 1 ... Sunday = 7
  d.setUTCDate(d.getUTCDate() + 4 - day); // Thursday of this week
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week, year: d.getUTCFullYear() };
}

function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getFullYear(), 0, 1);
  const now = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((now - start) / 86400000) + 1;
}

function intlPart(date: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat('en', options).format(date);
  }
}

export function formatDate(date: Date, format: string, locale = 'de'): string {
  return format.replace(TOKEN_RE, (token: string, literal: string | undefined) => {
    if (literal !== undefined) {
      return literal;
    }
    const hours = date.getHours();
    switch (token) {
      case 'YYYY': return pad(date.getFullYear(), 4);
      case 'YY': return pad(date.getFullYear() % 100, 2);
      case 'GGGG': return pad(isoWeek(date).year, 4);
      case 'Q': return String(Math.floor(date.getMonth() / 3) + 1);
      case 'MMMM': return intlPart(date, locale, { month: 'long' });
      case 'MMM': return intlPart(date, locale, { month: 'short' }).replace(/\.$/, '');
      case 'MM': return pad(date.getMonth() + 1, 2);
      case 'M': return String(date.getMonth() + 1);
      case 'DDDD': return pad(dayOfYear(date), 3);
      case 'DDD': return String(dayOfYear(date));
      case 'DD': return pad(date.getDate(), 2);
      case 'D': return String(date.getDate());
      case 'dddd': return intlPart(date, locale, { weekday: 'long' });
      case 'ddd': return intlPart(date, locale, { weekday: 'short' }).replace(/\.$/, '');
      case 'dd': return intlPart(date, locale, { weekday: 'short' }).replace(/\.$/, '').slice(0, 2);
      case 'd': return String(date.getDay());
      case 'E': return String(date.getDay() || 7);
      case 'WW': return pad(isoWeek(date).week, 2);
      case 'W': return String(isoWeek(date).week);
      case 'HH': return pad(hours, 2);
      case 'H': return String(hours);
      case 'hh': return pad(hours % 12 || 12, 2);
      case 'h': return String(hours % 12 || 12);
      case 'kk': return pad(hours || 24, 2);
      case 'k': return String(hours || 24);
      case 'mm': return pad(date.getMinutes(), 2);
      case 'm': return String(date.getMinutes());
      case 'ss': return pad(date.getSeconds(), 2);
      case 's': return String(date.getSeconds());
      case 'SSS': return pad(date.getMilliseconds(), 3);
      case 'A': return hours < 12 ? 'AM' : 'PM';
      case 'a': return hours < 12 ? 'am' : 'pm';
      case 'X': return String(Math.floor(date.getTime() / 1000));
      case 'x': return String(date.getTime());
      default: return token;
    }
  });
}

/**
 * Applies an offset such as `+1d`, `-2w`, `+3M`, `-1y`, `+90m`, `+2h` to a date.
 * Several offsets may be chained: `+1M-1d`.
 */
export function applyDateOffset(date: Date, offset: string): Date {
  const result = new Date(date.getTime());
  const re = /([+-])(\d+)([yMwdhms])/g;
  let consumed = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(offset)) !== null) {
    if (m.index !== consumed) {
      break;
    }
    consumed += m[0].length;
    const n = Number(m[2]) * (m[1] === '-' ? -1 : 1);
    switch (m[3]) {
      case 'y': result.setFullYear(result.getFullYear() + n); break;
      case 'M': result.setMonth(result.getMonth() + n); break;
      case 'w': result.setDate(result.getDate() + 7 * n); break;
      case 'd': result.setDate(result.getDate() + n); break;
      case 'h': result.setHours(result.getHours() + n); break;
      case 'm': result.setMinutes(result.getMinutes() + n); break;
      case 's': result.setSeconds(result.getSeconds() + n); break;
    }
  }
  if (consumed !== offset.length) {
    throw new Error(`Ungültiger Datums-Offset "${offset}" (Beispiel: +1d, -2w, +1M-1d)`);
  }
  return result;
}
