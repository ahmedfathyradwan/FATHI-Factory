export type DisplayStatus =
  | 'UNAVAILABLE'
  | 'PRINTING'
  | 'READY'
  | 'DONE'
  | 'CANCELLED';

export interface DisplayStatusInput {
  status: 'OPEN' | 'DONE' | 'CANCELLED';
  inPrinting: boolean;
  quantityCans: number;
}

/**
 * الحالة المعروضة تُحسب في كل مرة ولا تُخزَّن في قاعدة البيانات:
 * - تم التصنيع أو الإلغاء حسب الحالة المخزنة
 * - جاهز للتشغيل إذا كان رصيد المخزن يغطي الكمية (حتى لو كان تحت الطباعة)
 * - تحت الطباعة إذا كان معلمًا يدويًا
 * - غير متوفر إذا لم يتحقق أي شرط
 */
export function displayStatus(order: DisplayStatusInput, stockCans: number): DisplayStatus {
  if (order.status === 'DONE') return 'DONE';
  if (order.status === 'CANCELLED') return 'CANCELLED';
  if (stockCans >= order.quantityCans) return 'READY';
  if (order.inPrinting) return 'PRINTING';
  return 'UNAVAILABLE';
}
