'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save } from 'lucide-react';
import { useCanNames, useCompanies, useCreateOrder, useFindType, useSizes } from '@/lib/queries';
import { todayInputValue, formatNumber, cn } from '@/lib/utils';
import { ApiError } from '@/lib/api';
import { useToast } from '@/components/toast';
import { Button, ConfirmDialog, FieldError, Input, Label, Select } from '@/components/ui';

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

export default function NewOrderPage() {
  const router = useRouter();
  const toast = useToast();
  const companies = useCompanies();
  const sizes = useSizes();
  const createOrder = useCreateOrder();
  const [printingPrompt, setPrintingPrompt] = useState<{
    values: FormValues;
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyId: '',
      name: '',
      sizeId: '',
      quantityThousands: '',
      orderDate: todayInputValue(),
    },
  });

  const companyId = Number(watch('companyId')) || null;
  const sizeId = Number(watch('sizeId')) || null;
  const name = watch('name') ?? '';
  const quantityThousands = Number(watch('quantityThousands')) || 0;

  const canNames = useCanNames(companyId);
  const findType = useFindType(companyId, name, sizeId);

  const quantityCans = Math.round(quantityThousands * 1000);
  const available = findType.data?.stockCans ?? 0;
  const shortfall = Math.max(0, quantityCans - available);
  const willBeReady = findType.isSuccess && quantityCans > 0 && available >= quantityCans;

  async function submit(values: FormValues, confirmPrintingMerge: boolean) {
    try {
      const result = await createOrder.mutateAsync({
        companyId: Number(values.companyId),
        name: values.name.trim(),
        sizeId: Number(values.sizeId),
        quantityThousands: Number(values.quantityThousands),
        orderDate: values.orderDate,
        confirmPrintingMerge: confirmPrintingMerge || undefined,
      });
      toast.show(
        result.merged
          ? 'تمت إضافة الكمية إلى الطلب المفتوح لنفس النوع'
          : 'تم إنشاء طلب جديد',
      );
      router.push('/orders');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ORDER_IN_PRINTING') {
        setPrintingPrompt({ values, message: error.message });
        return;
      }
      toast.show(error instanceof Error ? error.message : 'تعذر حفظ الطلب', 'error');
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
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">إضافة طلب</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            تسجيل طلب جديد من شركة على عبوات مطبوعة
          </p>
        </div>
        <Link href="/orders" className="btn btn-outline">
          رجوع للطلبات
        </Link>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-5">
        <div>
          <Label htmlFor="companyId">الشركة</Label>
          <Select id="companyId" {...register('companyId')}>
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
          <Label htmlFor="name">اسم العبوة</Label>
          <Input
            id="name"
            list="order-can-names"
            placeholder="مثال: عبوة دهان بلاستيك"
            {...register('name')}
          />
          <datalist id="order-can-names">
            {(canNames.data ?? []).map((canName) => (
              <option key={canName} value={canName} />
            ))}
          </datalist>
          <FieldError>{errors.name?.message}</FieldError>
        </div>

        <div>
          <Label htmlFor="sizeId">حجم العبوة</Label>
          <Select id="sizeId" {...register('sizeId')}>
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
            <Label htmlFor="quantityThousands">الكمية المطلوبة (بالألف عبوة)</Label>
            <Input
              id="quantityThousands"
              type="number"
              step="0.001"
              min="0.001"
              inputMode="decimal"
              placeholder="مثال: 18"
              {...register('quantityThousands')}
            />
            <FieldError>{errors.quantityThousands?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="orderDate">تاريخ الطلب</Label>
            <Input id="orderDate" type="date" {...register('orderDate')} />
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
                shortfall > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400',
              )}
            >
              {formatNumber(shortfall)} عبوة
            </span>
          </div>
          {quantityCans > 0 ? (
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              {willBeReady
                ? 'الرصيد الحالي يغطي الكمية — سيظهر الطلب أخضر «جاهز للتشغيل».'
                : 'الرصيد الحالي لا يغطي الكمية — سيظهر الطلب أحمر حتى وصول طرد جديد.'}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={createOrder.isPending}>
            <Save size={16} />
            {createOrder.isPending ? 'جارٍ الحفظ...' : 'حفظ الطلب'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={printingPrompt !== null}
        title="النوع تحت الطباعة"
        description={printingPrompt?.message}
        confirmLabel="إضافة الكمية للطلب المفتوح"
        busy={createOrder.isPending}
        onConfirm={confirmPrintingMerge}
        onClose={() => setPrintingPrompt(null)}
      />
    </div>
  );
}
