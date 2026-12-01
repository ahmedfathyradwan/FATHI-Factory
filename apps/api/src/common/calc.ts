export function totalCans(sheets: number, cansPerSheet: number): number {
  return sheets * cansPerSheet;
}

export function thousandsToCans(thousands: number): number {
  return Math.round(thousands * 1000);
}

export function shortfallCans(requiredCans: number, availableCans: number): number {
  return Math.max(0, requiredCans - availableCans);
}

export function suggestedSheets(
  shortfall: number,
  cansPerSheet: number | null | undefined,
): number | null {
  if (!cansPerSheet || cansPerSheet <= 0 || shortfall <= 0) return null;
  return Math.ceil(shortfall / cansPerSheet);
}

export function daysSince(date: Date | string, now: Date = new Date()): number {
  const diff = now.getTime() - new Date(date).getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}
