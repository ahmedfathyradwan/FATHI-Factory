import type { DisplayStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

export const displayStatusLabels: Record<DisplayStatus, string> = {
  UNAVAILABLE: 'غير متوفر',
  PRINTING: 'تحت الطباعة',
  READY: 'جاهز للتشغيل',
  DONE: 'تم التصنيع',
  CANCELLED: 'ملغي',
};

const statusStyles: Record<DisplayStatus, string> = {
  UNAVAILABLE:
    'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400',
  PRINTING:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400',
  READY:
    'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400',
  DONE: 'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  CANCELLED:
    'border-zinc-300 bg-transparent text-zinc-500 dark:border-zinc-700 dark:text-zinc-400',
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium',
        statusStyles[status],
      )}
    >
      {displayStatusLabels[status]}
    </span>
  );
}
