import type {
  DayMenu,
  DayOfWeek,
  MenuItem,
  ParseError,
  ParseResult,
  WeekMenu,
} from '../../shared/types';
import { DAY_ORDER } from '../../shared/types';
import { getWeekId } from '../get-menu/logic';

const DUTCH_MONTHS: Record<string, number> = {
  januari: 1,
  februari: 2,
  maart: 3,
  april: 4,
  mei: 5,
  juni: 6,
  juli: 7,
  augustus: 8,
  september: 9,
  oktober: 10,
  november: 11,
  december: 12,
};

const DAY_HEADERS = new Set<string>(['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag']);

// Trailing decimal price: "Soep van de dag (v) 1.70" or "Broodje 3,16"
const ITEM_PATTERN = /^(.+?)\s+(\d+[.,]\d{2})\s*$/;

// "Datum: 30 Maart tm 03 April" or "Datum: 30 Maart t/m 03 April"
const DATE_PATTERN = /datum[:\s]+(\d{1,2})\s+(\w+)\s+(?:t\/m|tm)\s+(\d{1,2})\s+(\w+)/i;

/**
 * Parses raw Tesseract.js OCR text into a structured WeekMenu.
 * Pure function — no I/O, deterministic, safe to call in Workers request handler.
 */
export function parseOcrText(text: string): ParseResult {
  const errors: ParseError[] = [];
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const dayLines = new Map<DayOfWeek, string[]>();
  let currentDay: DayOfWeek | null = null;
  let dateLine: string | null = null;

  for (const line of lines) {
    // Strip non-alpha chars for header matching (handles OCR noise like "MAANDAG:" or "MAANDAG ")
    const normalized = line.toLowerCase().replace(/[^a-z]/g, '');

    if (DAY_HEADERS.has(normalized)) {
      currentDay = normalized as DayOfWeek;
      if (!dayLines.has(currentDay)) {
        dayLines.set(currentDay, []);
      }
    } else if (DATE_PATTERN.test(line)) {
      dateLine = line;
    } else if (currentDay !== null) {
      dayLines.get(currentDay)?.push(line);
    }
    // Lines before first day header are discarded (decorative title text)
  }

  const weekDates = dateLine ? parseDateLine(dateLine) : null;
  if (!weekDates) {
    errors.push({
      line: 0,
      rawText: dateLine ?? '',
      reason: 'No valid date line found — week_id cannot be determined',
    });
    return { success: false, errors };
  }

  const days: DayMenu[] = [];
  for (const day of DAY_ORDER) {
    const rawLines = dayLines.get(day);
    if (!rawLines || rawLines.length === 0) continue;

    const { items, notes, lineErrors } = parseDayLines(rawLines);
    for (const e of lineErrors) errors.push(e);

    if (items.length > 0 || notes.length > 0) {
      days.push({ day, items, notes });
    }
  }

  const weekMenu: WeekMenu = {
    weekId: weekDates.weekId,
    weekStartDate: weekDates.weekStart,
    weekEndDate: weekDates.weekEnd,
    days,
  };

  return { success: true, weekMenu, errors };
}

function parseDateLine(
  line: string,
): { weekId: string; weekStart: string; weekEnd: string } | null {
  const match = DATE_PATTERN.exec(line);
  if (!match) return null;

  const [, startDayStr, startMonthStr, endDayStr, endMonthStr] = match;

  const startMonth = DUTCH_MONTHS[startMonthStr?.toLowerCase()];
  const endMonth = DUTCH_MONTHS[endMonthStr?.toLowerCase()];
  if (!startMonth || !endMonth) return null;

  const year = new Date().getUTCFullYear();
  const endYear = endMonth < startMonth ? year + 1 : year;

  const startDate = new Date(Date.UTC(year, startMonth - 1, Number(startDayStr ?? '')));
  const endDate = new Date(Date.UTC(endYear, endMonth - 1, Number(endDayStr ?? '')));

  return {
    weekId: getWeekId(startDate),
    weekStart: startDate.toISOString().slice(0, 10),
    weekEnd: endDate.toISOString().slice(0, 10),
  };
}

function parseDayLines(lines: string[]): {
  items: MenuItem[];
  notes: string[];
  lineErrors: ParseError[];
} {
  const items: MenuItem[] = [];
  const notes: string[] = [];
  const lineErrors: ParseError[] = [];

  for (const line of lines) {
    const match = ITEM_PATTERN.exec(line);

    if (match) {
      const rawName = match[1]?.trim();
      const price = Number.parseFloat(match[2]?.replace(',', '.'));
      const isVegetarian = /\(v\)/i.test(rawName);
      const name = rawName.replace(/\s*\(v\)\s*/gi, '').trim();
      items.push({ name, price, isVegetarian });
    } else {
      // No trailing price — treat as day note; deduplicate
      if (!notes.includes(line)) {
        notes.push(line);
      }
    }
  }

  return { items, notes, lineErrors };
}
