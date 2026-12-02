'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ClipboardList, Pencil, PlusCircle } from 'lucide-react';
import {
  useCompleteOrder,
  useDeleteOrder,
  useOrders,
  useTogglePrinting,
} from '@/lib/queries';
import { formatDate, formatNumber, cn } from '@/lib/utils';
import type { DisplayStatus, OrderView } from '@/lib/types';
import { displayStatusLabels, StatusBadge } from '@/components/status-badge';
import { SizeTag } from '@/components/size-tag';
import { EditOrderDialog } from '@/components/edit-order-dialog';
import {
  Button,
  ConfirmDialog,
  EmptyRow,
  Table,
  TBody,
  THead,
  Td,
  Th,
} from '@/components/ui';
import { useToast } from '@/components/toast';

type Filter = 'ALL' | DisplayStatus;

const filters: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'الكل' },
  { value: 'UNAVAILABLE', label: 'غير متوفر' },
  { value: 'PRINTING', label: 'تحت الطباعة' },
  { value: 'READY', label: 'جاهز للتشغيل' },
  { value: 'DONE', label: 'تم التصنيع' },
  { value: 'CANCELLED', label: 'ملغي' },
];

export default function OrdersPage() {
  const toast = useToast();
  const { data: orders, isLoading } = useOrders();
  const togglePrinting = useTogglePrinting();
  const completeOrder = useCompleteOrder();
  const deleteOrder = useDeleteOrder();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [editingOrder, setEditingOrder] = useState<OrderView | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'complete' | 'delete';
    order: OrderView;
  } | null>(null);

  const filtered = useMemo(() => {
    if (!orders) return [];
    if (filter === 'ALL') return orders;
    return orders.filter((order) => order.displayStatus === filter);
  }, [orders, filter]);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      ALL: orders?.length ?? 0,
      UNAVAILABLE: 0,
      PRINTING: 0,
      READY: 0,
      DONE: 0,
      CANCELLED: 0,
    };
    for (const order of orders ?? []) {
      result[order.displayStatus] += 1;
    }
    return result;
  }, [orders]);

  async function handleTogglePrinting(order: OrderView) {
    try {
      await togglePrinting.mutateAsync({ id: order.id, inPrinting: !order.inPrinting });
      toast.show(
        order.inPrinting ? 'تم إلغاء حالة «تحت الطباعة»' : 'تم تعليم الطلب كـ «تحت الطباعة»',
      );
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'تعذر تحديث الحالة', 'error');
    }
  }

  async function handleConfirmAction() {
    if (!confirmAction) return;
    try {
      if (confirmAction.kind === 'complete') {
        await completeOrder.mutateAsync(confirmAction.order.id);
        toast.show('تم تصنيع الطلب وخصم الكمية من المخزن');
      } else {
        await deleteOrder.mutateAsync(confirmAction.order.id);
        toast.show('تم حذف الطلب نهائيًا');
      }
      setConfirmAction(null);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'تعذر تنفيذ العملية', 'error');
    }
  }

  const busy = completeOrder.isPending || deleteOrder.isPending;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">الطلبات</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            مرتبة تصاعديًا حسب حجم العبوة، والطلبات المنفذة أسفل القائمة
          </p>
        </div>
        <Link href="/orders/new" className="btn btn-primary">
          <PlusCircle size={16} />
          إضافة طلب
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {filters.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            className={cn(
              'rounded-md border px-2.5 py-1.5 text-xs font-medium',
              filter === item.value
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-700',
            )}
          >
            {item.label}
            <span
              className={cn(
                'ms-1.5',
                filter === item.value
                  ? 'text-blue-100'
                  : 'text-zinc-400 dark:text-zinc-500',
              )}
            >
              {formatNumber(counts[item.value])}
            </span>
          </button>
        ))}
      </div>

      <div className="card">
        <Table>
          <THead>
            <tr>
              <Th>الشركة</Th>
              <Th>اسم العبوة</Th>
              <Th>الحجم</Th>
              <Th>المطلوب</Th>
              <Th>المتاح</Th>
              <Th>الناقص</Th>
              <Th>تاريخ الطلب</Th>
              <Th>منذ</Th>
              <Th>الحالة</Th>
              <Th>الإجراءات</Th>
            </tr>
          </THead>
          <TBody>
            {isLoading ? (
              <EmptyRow colSpan={10} message="جارٍ التحميل..." />
            ) : filtered.length === 0 ? (
              <EmptyRow colSpan={10} message="لا توجد طلبات في هذا التصنيف" />
            ) : (
              filtered.map((order) => (
                <tr key={order.id}>
                  <Td>{order.company}</Td>
                  <Td className="font-medium">{order.name}</Td>
                  <Td>
                    <SizeTag sortValue={order.sizeSortValue} label={order.sizeLabel} />
                  </Td>
                  <Td>{formatNumber(order.quantityCans)}</Td>
                  <Td>{formatNumber(order.stockCans)}</Td>
                  <Td
                    className={cn(
                      order.shortfallCans > 0 && 'font-semibold text-red-600 dark:text-red-400',
                    )}
                  >
                    {formatNumber(order.shortfallCans)}
                  </Td>
                  <Td>{formatDate(order.orderDate)}</Td>
                  <Td>
                    <span className="inline-flex items-center gap-1">
                      {order.needsAlert ? (
                        <AlertTriangle
                          size={14}
                          className="text-amber-600 dark:text-amber-400"
                          aria-label="تجاوز مدة التنبيه"
                        />
                      ) : null}
                      {formatNumber(order.daysSince)} يوم
                    </span>
                  </Td>
                  <Td>
                    <StatusBadge status={order.displayStatus} />
                  </Td>
                  <Td>
                    {order.status === 'OPEN' ? (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingOrder(order)}
                        >
                          <Pencil size={13} />
                          تعديل
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleTogglePrinting(order)}
                          disabled={togglePrinting.isPending}
                        >
                          {order.inPrinting ? 'إلغاء الطباعة' : 'تحت الطباعة'}
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setConfirmAction({ kind: 'complete', order })}
                        >
                          تم التصنيع
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                          onClick={() => setConfirmAction({ kind: 'delete', order })}
                        >
                          حذف
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-zinc-400 dark:text-zinc-500">-</span>
                    )}
                  </Td>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </div>

      <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <ClipboardList size={14} />
        الألوان: أحمر غير متوفر، أصفر تحت الطباعة، أخضر جاهز للتشغيل، رمادي تم التصنيع أو ملغي.
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        title={confirmAction?.kind === 'complete' ? 'تأكيد تم التصنيع' : 'تأكيد حذف الطلب'}
        description={
          confirmAction
            ? confirmAction.kind === 'complete'
              ? `سيتم خصم ${formatNumber(confirmAction.order.quantityCans)} عبوة من مخزن «${confirmAction.order.name}» — ${confirmAction.order.company} (${confirmAction.order.sizeLabel}). لا يمكن التراجع بعد التنفيذ.`
              : `سيتم حذف طلب «${confirmAction.order.name}» — ${confirmAction.order.company} (${confirmAction.order.sizeLabel}) نهائيًا من قاعدة البيانات وإزالته من القائمة.`
            : undefined
        }
        confirmLabel={confirmAction?.kind === 'complete' ? 'تم التصنيع' : 'حذف الطلب'}
        danger={confirmAction?.kind === 'delete'}
        busy={busy}
        onConfirm={handleConfirmAction}
        onClose={() => setConfirmAction(null)}
      />

      {editingOrder ? (
        <EditOrderDialog
          key={editingOrder.id}
          order={editingOrder}
          onClose={() => setEditingOrder(null)}
        />
      ) : null}
    </div>
  );
}
