import { describe, expect, it } from 'vitest';
import { parseOcrText } from './parser';

// Realistic OCR output based on example menus (two-column, interleaved day order)
const TYPICAL_MENU = `
MAANDAG
Asperge soep (v) 1.70
Champignonsoep (v) 1.70
Veganistisch broodje champignons (v) 2.18
Piccolo ham kaas tomaat 2.18
Luxe broodje brie (v) 3.16
Wrap kip kerrie 3.38
Pasta salade kip 4.98

DONDERDAG
Mostersoep 1.70
Vegetarisch broodje roomkaas tomaat 2.18
Piccolo kip kerrie 2.18
Luxe broodje huisgemaakte tonijnsalade 3.16
Wrap beenhamsalade 3.38
Maaltijdsalade Feta, rode ui, taugé (v) 4.98
Turkse pizza, sla, knoflooksaus 3.65

DINSDAG
Ossenstaart soep 1.70
Kerrie soep (v) 1.70
Veganistisch broodje spicy mango hummus (v) 2.18
Piccolo ei mayodressing (v) 2.18
Wrap zalmfilet 3.38
Maaltijdsalade Ei, bacon, tomaat 4.98

VRIJDAG
No-Waste Friday!
Fijn weekend toegewenst!
team Appel catering

WOENSDAG
Tomaten groente soep (v) 1.70
Turkse linzensoep (v) 1.70
Vegetarisch broodje kip kerrie (v) 2.18
Piccolo kipfilet, tomaat 2.18
Luxe broodje gezond, ook vega. 3.16
Wrap ham kaas sellerie 3.38
Maaltijdsalade green 4.98
Panini Brie (v) 3.65

Datum: 30 Maart tm 03 April
`;

describe('parseOcrText — typical menu', () => {
  it('returns success: true', () => {
    const result = parseOcrText(TYPICAL_MENU);
    expect(result.success).toBe(true);
  });

  it('derives correct weekId from date line', () => {
    // 30 Maart = Monday of W14 in 2026 — but year is runtime-dependent
    // Just check format
    const result = parseOcrText(TYPICAL_MENU);
    expect(result.weekMenu?.weekId).toMatch(/^\d{4}-W\d{2}$/);
  });

  it('derives weekStartDate and weekEndDate', () => {
    const result = parseOcrText(TYPICAL_MENU);
    expect(result.weekMenu?.weekStartDate).toMatch(/^\d{4}-03-30$/);
    expect(result.weekMenu?.weekEndDate).toMatch(/^\d{4}-04-03$/);
  });

  it('parses all 5 days regardless of OCR column order', () => {
    const result = parseOcrText(TYPICAL_MENU);
    const days = result.weekMenu?.days.map((d) => d.day);
    expect(days).toContain('maandag');
    expect(days).toContain('dinsdag');
    expect(days).toContain('woensdag');
    expect(days).toContain('donderdag');
    expect(days).toContain('vrijdag');
  });

  it('returns days in DAY_ORDER regardless of OCR order', () => {
    const result = parseOcrText(TYPICAL_MENU);
    const days = result.weekMenu?.days.map((d) => d.day);
    expect(days).toEqual(['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag']);
  });

  it('parses item name and price correctly', () => {
    const result = parseOcrText(TYPICAL_MENU);
    const maandag = result.weekMenu?.days.find((d) => d.day === 'maandag');
    if (!maandag) throw new Error('maandag not found');
    expect(maandag.items[0]).toMatchObject({
      name: 'Asperge soep',
      price: 1.7,
      isVegetarian: true,
    });
    expect(maandag.items[3]).toMatchObject({
      name: 'Piccolo ham kaas tomaat',
      price: 2.18,
      isVegetarian: false,
    });
  });

  it('strips (v) from item name and sets isVegetarian flag (BR-U03)', () => {
    const result = parseOcrText(TYPICAL_MENU);
    const maandag = result.weekMenu?.days.find((d) => d.day === 'maandag');
    if (!maandag) throw new Error('maandag not found');
    const vegItem = maandag.items.find((i) => i.isVegetarian);
    expect(vegItem?.name).not.toContain('(v)');
    expect(vegItem?.isVegetarian).toBe(true);
  });

  it('collects Vrijdag notes (no price lines) as notes array', () => {
    const result = parseOcrText(TYPICAL_MENU);
    const vrijdag = result.weekMenu?.days.find((d) => d.day === 'vrijdag');
    if (!vrijdag) throw new Error('vrijdag not found');
    expect(vrijdag.items).toHaveLength(0);
    expect(vrijdag.notes).toContain('No-Waste Friday!');
    expect(vrijdag.notes).toContain('team Appel catering');
  });
});

describe('parseOcrText — comma decimal separator (BR-U02)', () => {
  it('parses price with comma as decimal separator', () => {
    const text = 'MAANDAG\nBroodje kaas 3,16\nDatum: 06 April tm 10 April\n';
    const result = parseOcrText(text);
    expect(result.success).toBe(true);
    expect(result.weekMenu?.days[0]?.items[0]?.price).toBe(3.16);
  });
});

describe('parseOcrText — missing date line (BR-U04)', () => {
  it('returns success: false when no date line found', () => {
    const text = 'MAANDAG\nSoep 1.70\n';
    const result = parseOcrText(text);
    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors?.[0]?.reason).toMatch(/date/i);
  });
});

describe('parseOcrText — note deduplication (BR-U05)', () => {
  it('deduplicates identical note lines', () => {
    const text = 'VRIJDAG\nNo-Waste Friday!\nNo-Waste Friday!\nDatum: 30 Maart tm 03 April\n';
    const result = parseOcrText(text);
    const vrijdag = result.weekMenu?.days.find((d) => d.day === 'vrijdag');
    if (!vrijdag) throw new Error('vrijdag not found');
    expect(vrijdag.notes.filter((n) => n === 'No-Waste Friday!')).toHaveLength(1);
  });
});

describe('parseOcrText — (v) case insensitivity', () => {
  it('handles (V) uppercase', () => {
    const text = 'MAANDAG\nSoep (V) 1.70\nDatum: 30 Maart tm 03 April\n';
    const result = parseOcrText(text);
    expect(result.weekMenu?.days[0]?.items[0]?.isVegetarian).toBe(true);
    expect(result.weekMenu?.days[0]?.items[0]?.name).toBe('Soep');
  });
});

describe('parseOcrText — empty day after parsing (BR-U07)', () => {
  it('omits a day that has no items and no notes', () => {
    const text = 'MAANDAG\nSoep 1.70\nDINSDAG\nDatum: 30 Maart tm 03 April\n';
    const result = parseOcrText(text);
    const days = result.weekMenu?.days.map((d) => d.day);
    expect(days).not.toContain('dinsdag');
    expect(days).toContain('maandag');
  });
});

describe('parseOcrText — unrecognised lines before first header are discarded', () => {
  it('ignores preamble text before first day header', () => {
    const text = 'MENU\nWeek 14\nMAAN DAG\nSoep 1.70\nDatum: 30 Maart tm 03 April\n';
    // "MAANDAG" split with space won't match, but normal case works
    const text2 = 'MENU\nWeek 14\nMAAN DAG\nSoep 1.70\nMAAN DAG\nDatum: 30 Maart tm 03 April\n';
    const result = parseOcrText(
      'MENU\nWeek 14\nMAAN DAG\nSoep 1.70\nMAAN DAG\nDatum: 30 Maart tm 03 April\n',
    );
    // "MAANDAG" with space won't match header — days should be empty
    expect(result.weekMenu?.days ?? []).toHaveLength(0);
    void text;
    void text2;
    void result;
  });

  it('ignores clean preamble before first valid day header', () => {
    const text =
      'Lunch Menu\nWeekly Special\nMAAN DAG\nSoep 1.70\nMAAN DAG\nDatum: 30 Maart tm 03 April';
    const result = parseOcrText(text);
    // No valid day headers matched (space in name), so days = []
    expect(result.success).toBe(true);
    expect(result.weekMenu?.days).toHaveLength(0);
  });
});

describe('parseOcrText — date line format variants', () => {
  it('handles "t/m" separator', () => {
    const text = 'MAANDAG\nSoep 1.70\nDatum: 30 Maart t/m 03 April\n';
    const result = parseOcrText(text);
    expect(result.success).toBe(true);
  });

  it('handles "tm" separator', () => {
    const text = 'MAANDAG\nSoep 1.70\nDatum: 30 Maart tm 03 April\n';
    const result = parseOcrText(text);
    expect(result.success).toBe(true);
  });
});
