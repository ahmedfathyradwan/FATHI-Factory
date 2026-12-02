'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PackagePlus, Save } from 'lucide-react';
import { useCanNames, useCompanies, useFindType, useReceiveStock, useSizes } from '@/lib/queries';
import { formatNumber } from '@/lib/utils';
import { useToast } from '@/components/toast';
import { Button, FieldError, Input, Label, Select } from '@/components/ui';
import type { ReceiveResult } from '@/lib/types';

const schema = z.object({
  companyId: z.string().min(1, 'اختر الشركة'),
  name: z.string().trim().min(1, 'اكتب اسم العبوة').max(100, 'اسم العبوة طويل جدًا'),
  sizeId: z.string().min(1, 'اختر حجم العبوة'),
  sheets: z
    .string()
    .regex(/^\d+$/, 'أدخل عددًا صحيحًا')
    .refine((value) => Number(value) >= 1, 'الحد الأدنى 1'),
  cansPerSheet: z
    .string()
    .regex(/^\d+$/, 'أدخل عددًا صحيحًا')
    .refine((value) => Number(value) >= 1, 'الحد الأدنى 1'),
});

type FormValues = z.infer<typeof schema>;

export default function NewStockPage() {
  const toast = useToast();
  const companies = useCompanies();
  const sizes = useSizes();
  const receive = useReceiveStock();
  const [lastResult, setLastResult] = useState<ReceiveResult | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { companyId: '', name: '', sizeId: '', sheets: '', cansPerSheet: '' },
  });

  const companyId = Number(watch('companyId')) || null;
  const sizeId = Number(watch('sizeId')) || null;
  const name = watch('name') ?? '';
  const sheets = Number(watch('sheets')) || 0;
  const cansPerSheet = Number(watch('cansPerSheet')) || 0;

  const canNames = useCanNames(companyId);
  const findType = useFindType(companyId, name, sizeId);

  const total = sheets * cansPerSheet;
  const currentStock = findType.data?.stockCans ?? 0;
  const afterStock = currentStock + total;
  const typeIsNew = findType.isSuccess && findType.data?.canType === null;

  async function onSubmit(values: FormValues) {
    try {
      const result = await receive.mutateAsync({
        companyId: Number(values.companyId),
        name: values.name.trim(),
        sizeId: Number(values.sizeId),
        sheets: Number(values.sheets),
        cansPerSheet: Number(values.cansPerSheet),
      });
      setLastResult(result);
      toast.show('تم تسجيل الطرد وتحديث رصيد النوع');
      reset({ companyId: values.companyId, name: values.name, sizeId: values.sizeId, sheets: '', cansPerSheet: '' });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'تعذر تسجيل الطرد', 'error');
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">إضافة طرد</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            تسجيل طرود الصفيح الواصلة وحساب العبوات
          </p>
        </div>
        <Link href="/stock" className="btn btn-outline">
          رجوع للمخزن
        </Link>
      </div>

      {lastResult ? (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
          تمت إضافة {formatNumber(lastResult.movement.cans)} عبوة إلى «{lastResult.canType.name}» —{' '}
          {lastResult.canType.company.name} ({lastResult.canType.size.label}). الرصيد:{' '}
          {formatNumber(lastResult.before)} ← {formatNumber(lastResult.after)} عبوة.
        </div>
      ) : null}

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
            list="can-names"
            placeholder="مثال: عبوة دهان بلاستيك"
            {...register('name')}
          />
          <datalist id="can-names">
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
            <Label htmlFor="sheets">عدد الأفرخ في الطرد</Label>
            <Input id="sheets" type="number" min={1} inputMode="numeric" {...register('sheets')} />
            <FieldError>{errors.sheets?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="cansPerSheet">عدد العبوات في الفرخ</Label>
            <Input
              id="cansPerSheet"
              type="number"
              min={1}
              inputMode="numeric"
              {...register('cansPerSheet')}
            />
            <FieldError>{errors.cansPerSheet?.message}</FieldError>
          </div>
        </div>

        <div className="rounded-md border border-zinc-300 bg-zinc-100 p-3 text-sm dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">إجمالي العبوة في الطرد</span>
            <span className="font-semibold">{formatNumber(total)} عبوة</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">رصيد النوع الحالي</span>
            <span className="font-semibold">
              {findType.isFetching ? '...' : `${formatNumber(currentStock)} عبوة`}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-zinc-500 dark:text-zinc-400">الرصيد بعد الإضافة</span>
            <span className="font-semibold text-blue-700 dark:text-blue-400">
              {formatNumber(afterStock)} عبوة
            </span>
          </div>
          {typeIsNew ? (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              هذا النوع غير موجود في المخزن وسيتم إنشاؤه تلقائيًا برصيد صفر قبل الإضافة.
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={receive.isPending}>
            <Save size={16} />
            {receive.isPending ? 'جارٍ الحفظ...' : 'تسجيل الطرد'}
          </Button>
        </div>
      </form>

      <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <PackagePlus size={14} />
        كل إضافة تُسجل كحركة في المخزن مع عدد الأفرخ وعبوات الفرخ.
      </div>
    </div>
  );
}
