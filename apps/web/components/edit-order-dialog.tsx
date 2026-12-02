'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save } from 'lucide-react';
import {
  useCanNames,
  useCompanies,
  useFindType,
  useSizes,
  useUpdateOrder,
} from '@/lib/queries';
import { cn, formatNumber, toInputDate } from '@/lib/utils';
import { ApiError } from '@/lib/api';
import type { OrderView } from '@/lib/types';
import { useToast } from '@/components/toast';
import {
  Button,
  ConfirmDialog,
  Dialog,
  FieldError,
  Input,
  Label,
  Select,
} from '@/components/ui';

const schema = z.object({
  companyId: z.string().min(1, 'اختر الشركة'),
  name: z.string().trim().min(1, 'اكتب اسم العبوة').max(100, 'اسم العبوة طويل جدًا'),
  sizeId: z.string().min(1, 'اختر حجم العبوة'),
  quantityThousands: z
    .string()
    .regex(/^\d+(\.\d{1,3})?$/, 'أدخل الكمية بالألف، مثال: 18 أو 0.5')
    .refine((value) => Number(value) > 0, 'الكمية يجب أن تكون أكبر من صفر'),
  orderDate: z.string().min(1, 'اختر تاريخ الطلب'),
});

type FormValues = z.infer<typeof schema>;

export function EditOrderDialog({
  order,
  onClose,
}: {
  order: OrderView;
  onClose: () => void;
}) {
  const toast = useToast();
  const companies = useCompanies();
  const sizes = useSizes();
  const updateOrder = useUpdateOrder();
  const [printingPrompt, setPrintingPrompt] = useState<{
    values: FormValues;
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyId: String(order.companyId),
      name: order.name,
      sizeId: String(order.sizeId),
      quantityThousands: String(order.quantityCans / 1000),
      orderDate: toInputDate(order.orderDate),
    },
  });

  const companyId = Number(watch('companyId')) || null;
  const sizeId = Number(watch('sizeId')) || null;
  const name = watch('name') ?? '';
  const quantityThousands = Number(watch('quantityThousands')) || 0;

  useEffect(() => {
    if (companies.data) setValue('companyId', String(order.companyId));
  }, [companies.data, order.companyId, setValue]);

  useEffect(() => {
    if (sizes.data) setValue('sizeId', String(order.sizeId));
  }, [sizes.data, order.sizeId, setValue]);

  const canNames = useCanNames(companyId);
  const findType = useFindType(companyId, name, sizeId);

  const quantityCans = Math.round(quantityThousands * 1000);
  const available = findType.data?.stockCans ?? 0;
  const shortfall = Math.max(0, quantityCans - available);

  async function submit(values: FormValues, confirmPrintingMerge: boolean) {
    try {
      const result = await updateOrder.mutateAsync({
        id: order.id,
        companyId: Number(values.companyId),
        name: values.name.trim(),
        sizeId: Number(values.sizeId),
        quantityThousands: Number(values.quantityThousands),
        orderDate: values.orderDate,
        confirmPrintingMerge: confirmPrintingMerge || undefined,
      });
      toast.show(
        result.merged
          ? 'تم دمج الكمية مع طلب مفتوح آخر لنفس النوع'
          : 'تم تحديث بيانات الطلب',
      );
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ORDER_IN_PRINTING') {
        setPrintingPrompt({ values, message: error.message });
        return;
      }
      toast.show(error instanceof Error ? error.message : 'تعذر حفظ التعديل', 'error');
    }
  }

  function onSubmit(values: FormValues) {
    void submit(values, false);
  }

  async function confirmPrintingMerge() {
    if (!printingPrompt) return;
    const values = printingPrompt.values;
    setPrintingPrompt(null);
    await submit(values, true);
  }

  return (
    <>
      <Dialog
        open
        title="تعديل الطلب"
        description={`طلب «${order.name}» — ${order.company} (${order.sizeLabel})`}
        onClose={onClose}
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={updateOrder.isPending}>
              إلغاء
            </Button>
            <Button
              onClick={handleSubmit(onSubmit)}
              disabled={updateOrder.isPending}
            >
              <Save size={16} />
              {updateOrder.isPending ? 'جارٍ الحفظ...' : 'حفظ التعديل'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="edit-order-company">الشركة</Label>
            <Select id="edit-order-company" {...register('companyId')}>
              <option value="">اختر الشركة</option>
              {(companies.data ?? []).map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </Select>
            <FieldError>{errors.companyId?.message}</FieldError>
          </div>

          <div>
            <Label htmlFor="edit-order-name">اسم العبوة</Label>
            <Input
              id="edit-order-name"
              list="edit-order-can-names"
              {...register('name')}
            />
            <datalist id="edit-order-can-names">
              {(canNames.data ?? []).map((canName) => (
                <option key={canName} value={canName} />
              ))}
            </datalist>
            <FieldError>{errors.name?.message}</FieldError>
          </div>

          <div>
            <Label htmlFor="edit-order-size">حجم العبوة</Label>
            <Select id="edit-order-size" {...register('sizeId')}>
              <option value="">اختر الحجم</option>
              {(sizes.data ?? []).map((size) => (
                <option key={size.id} value={size.id}>
                  {size.label}
                </option>
              ))}
            </Select>
            <FieldError>{errors.sizeId?.message}</FieldError>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="edit-order-quantity">الكمية المطلوبة (بالألف)</Label>
              <Input
                id="edit-order-quantity"
                type="number"
                step="0.001"
                min="0.001"
                inputMode="decimal"
                {...register('quantityThousands')}
              />
              <FieldError>{errors.quantityThousands?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="edit-order-date">تاريخ الطلب</Label>
              <Input id="edit-order-date" type="date" {...register('orderDate')} />
              <FieldError>{errors.orderDate?.message}</FieldError>
            </div>
          </div>

          <div className="rounded-md border border-zinc-300 bg-zinc-100 p-3 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">الكمية بالعبوات</span>
              <span className="font-semibold">{formatNumber(quantityCans)} عبوة</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">رصيد النوع الحالي</span>
              <span className="font-semibold">
                {findType.isFetching ? '...' : `${formatNumber(available)} عبوة`}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">الناقص</span>
              <span
                className={cn(
                  'font-semibold',
                  shortfall > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400',
                )}
              >
                {formatNumber(shortfall)} عبوة
              </span>
            </div>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={printingPrompt !== null}
        title="النوع تحت الطباعة"
        description={printingPrompt?.message}
        confirmLabel="نعم، أضف الكمية للطلب المفتوح"
        busy={updateOrder.isPending}
        onConfirm={confirmPrintingMerge}
        onClose={() => setPrintingPrompt(null)}
      />
    </>
  );
}
