export interface CalendarExamEvent {
  uid: string;
  summary: string;
  targetDate: string;
  targetTime: string;
  startsAt: number;
}

export interface IcsParseResult {
  events: CalendarExamEvent[];
  skippedCount: number;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function localDateTime(parts: DateParts): number {
  return new Date(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  ).getTime();
}

function timezoneDateTime(parts: DateParts, timeZone: string): number | null {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const targetUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    let guess = targetUtc;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const fields = Object.fromEntries(
        formatter
          .formatToParts(new Date(guess))
          .filter((part) => part.type !== "literal")
          .map((part) => [part.type, Number(part.value)]),
      ) as Record<string, number>;
      const representedUtc = Date.UTC(
        fields.year,
        fields.month - 1,
        fields.day,
        fields.hour,
        fields.minute,
        fields.second,
      );
      const difference = targetUtc - representedUtc;
      if (difference === 0) return guess;
      guess += difference;
    }
    return null;
  } catch {
    return null;
  }
}

function formatLocalDateTime(timestamp: number): { date: string; time: string } {
  const date = new Date(timestamp);
  return {
    date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
    time: `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
  };
}

function unescapeText(value: string): string {
  return value.replace(/\\([nN,;:\\])/g, (_, escaped: string) => {
    if (escaped.toLowerCase() === "n") return "\n";
    return escaped;
  });
}

function parseStart(value: string, parameters: Map<string, string>): {
  date: string;
  time: string;
  timestamp: number;
} | null {
  const dateOnly = value.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly || parameters.get("VALUE")?.toUpperCase() === "DATE") {
    const match = dateOnly;
    if (!match) return null;
    const date = `${match[1]}-${match[2]}-${match[3]}`;
    const valid = new Date(`${date}T00:00:00Z`);
    if (
      Number.isNaN(valid.getTime()) ||
      valid.toISOString().slice(0, 10) !== date
    ) return null;
    const timestamp = new Date(`${date}T09:00:00`).getTime();
    return { date, time: "09:00", timestamp };
  }

  const match = value.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})?$/i,
  );
  if (!match) return null;
  const parts: DateParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? 0),
  };
  if (
    parts.month < 1 || parts.month > 12 ||
    parts.day < 1 || parts.day > 31 ||
    parts.hour > 23 || parts.minute > 59 || parts.second > 59
  ) return null;
  const baseUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const timezoneSuffix = match[7]?.toUpperCase();
  let timestamp: number;
  if (timezoneSuffix === "Z") {
    timestamp = baseUtc;
  } else if (timezoneSuffix) {
    const sign = timezoneSuffix[0] === "+" ? 1 : -1;
    const offsetMinutes = sign * (Number(timezoneSuffix.slice(1, 3)) * 60 + Number(timezoneSuffix.slice(3, 5)));
    timestamp = baseUtc - offsetMinutes * 60_000;
  } else {
    const timeZone = parameters.get("TZID");
    timestamp = timeZone
      ? (timezoneDateTime(parts, timeZone) ?? Number.NaN)
      : localDateTime(parts);
  }
  if (!Number.isFinite(timestamp)) return null;
  const local = formatLocalDateTime(timestamp);
  return { date: local.date, time: local.time, timestamp };
}

function parseProperty(line: string): { name: string; parameters: Map<string, string>; value: string } | null {
  const colon = line.indexOf(":");
  if (colon < 0) return null;
  const segments = line.slice(0, colon).split(";");
  const name = segments.shift()?.toUpperCase() ?? "";
  const parameters = new Map<string, string>();
  for (const segment of segments) {
    const equals = segment.indexOf("=");
    if (equals < 0) continue;
    const key = segment.slice(0, equals).toUpperCase();
    const value = segment.slice(equals + 1).replace(/^"|"$/g, "");
    parameters.set(key, value);
  }
  return { name, parameters, value: line.slice(colon + 1) };
}

export function parseIcsEvents(content: string): IcsParseResult {
  const unfolded = content.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const events: CalendarExamEvent[] = [];
  let current: { summary?: string; uid?: string; start?: ReturnType<typeof parseStart> } | null = null;
  let skippedCount = 0;

  for (const line of unfolded) {
    if (line.toUpperCase() === "BEGIN:VEVENT") {
      if (current) skippedCount += 1;
      current = {};
      continue;
    }
    if (line.toUpperCase() === "END:VEVENT") {
      if (current) {
        const summary = current.summary?.trim();
        if (summary && current.start && !/<\/?[a-z][^>]*>/i.test(summary)) {
          events.push({
            uid: (current.uid || `event-${events.length + 1}`).slice(0, 160),
            summary: summary.replace(/[\r\n\u0000-\u001f\u007f]/g, " ").trim().slice(0, 60),
            targetDate: current.start.date,
            targetTime: current.start.time,
            startsAt: current.start.timestamp,
          });
        } else {
          skippedCount += 1;
        }
      }
      current = null;
      continue;
    }
    if (!current) continue;
    const property = parseProperty(line);
    if (!property) continue;
    if (property.name === "SUMMARY") {
      current.summary = unescapeText(property.value).replace(/\r/g, "").trim();
    } else if (property.name === "UID") {
      current.uid = unescapeText(property.value).trim().slice(0, 160);
    } else if (property.name === "DTSTART") {
      current.start = parseStart(property.value.trim(), property.parameters);
    }
  }

  if (current) skippedCount += 1;
  events.sort((a, b) => a.startsAt - b.startsAt);
  return { events, skippedCount };
}
