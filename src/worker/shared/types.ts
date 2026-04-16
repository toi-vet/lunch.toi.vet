export interface Env {
  DB: D1Database;
  RATE_LIMITER: RateLimit;
  ALLOWED_ORIGIN: string;
  ENVIRONMENT: string;
}

export type DayOfWeek = 'maandag' | 'dinsdag' | 'woensdag' | 'donderdag' | 'vrijdag';

export const DAY_ORDER: DayOfWeek[] = [
  'maandag',
  'dinsdag',
  'woensdag',
  'donderdag',
  'vrijdag',
];

export interface MenuItem {
  name: string;
  price: number;
  isVegetarian: boolean;
}

export interface DayMenu {
  day: DayOfWeek;
  items: MenuItem[];
  notes: string[];
}

export interface WeekMenu {
  weekId: string;
  weekStartDate: string;
  weekEndDate: string;
  days: DayMenu[];
}

export interface ParseError {
  line: number;
  rawText: string;
  reason: string;
}

export interface ParseResult {
  success: boolean;
  weekMenu?: WeekMenu;
  errors?: ParseError[];
}
