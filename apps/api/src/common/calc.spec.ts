import { daysSince, shortfallCans, suggestedSheets, thousandsToCans, totalCans } from './calc';

describe('calc', () => {
  it('يحسب إجمالي العبوات من الأفرخ (مثال 1500 × 12)', () => {
    expect(totalCans(1500, 12)).toBe(18_000);
  });

  it('يحول الآلاف إلى عبوات', () => {
    expect(thousandsToCans(18)).toBe(18_000);
    expect(thousandsToCans(0.125)).toBe(125);
    expect(thousandsToCans(1.5)).toBe(1_500);
  });

  it('يحسب الناقص ولا يرجع قيمة سالبة', () => {
    expect(shortfallCans(18_000, 12_000)).toBe(6_000);
    expect(shortfallCans(18_000, 18_000)).toBe(0);
    expect(shortfallCans(18_000, 25_000)).toBe(0);
  });

  it('يحول الناقص إلى عدد أفرخ مقترح (تقريب لأعلى)', () => {
    expect(suggestedSheets(6_000, 12)).toBe(500);
    expect(suggestedSheets(6_001, 12)).toBe(501);
    expect(suggestedSheets(0, 12)).toBeNull();
    expect(suggestedSheets(100, null)).toBeNull();
    expect(suggestedSheets(100, 0)).toBeNull();
  });

  it('يحسب عدد الأيام منذ الطلب', () => {
    const now = new Date('2025-01-20T12:00:00.000Z');
    expect(daysSince(new Date('2025-01-15T12:00:00.000Z'), now)).toBe(5);
    expect(daysSince(new Date('2025-01-20T12:00:00.000Z'), now)).toBe(0);
    expect(daysSince(new Date('2025-01-25T12:00:00.000Z'), now)).toBe(0);
  });
});
