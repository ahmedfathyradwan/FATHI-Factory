'use client';

import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save } from 'lucide-react';
import {
  useCompanies,
  useSizes,
  useUpdateParcel,
} from '@/lib/queries';
import { formatNumber } from '@/lib/utils';
import type { CanTypeRow } from '@/lib/types';
import { useToast } from '@/components/toast';
import {
  Button,
  Dialog,
  FieldError,
  Input,
  Label,
  Select,
} from '@/components/ui';

const baseSchema = z.object({
  companyId: z.string().min(1, 'اختر الشركة'),
  name: z.string().trim().min(1, 'اكتب اسم العبوة').max(100, 'اسم العبوة طويل جدًا'),
  sizeId: z.string().min(1, 'اختر حجم العبوة'),
  sheets: z.string(),
  cansPerSheet: z.string(),
  stockCans: z.string().regex(/^\d+$/, 'أدخل رصيدًا صحيحًا (0 أو أكثر)'),
});

type FormValues = z.infer<typeof baseSchema>;

function buildSchema(hasParcel: boolean) {
  return baseSchema.superRefine((values, ctx) => {
    if (!hasParcel) return;
    const positiveInt = (value: string) => /^\d+$/.test(value) && Number(value) >= 1;
    if (!positiveInt(values.sheets)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sheets'],
        message: 'أدخل عدد أفرخ صحيحًا',
      });
    }
    if (!positiveInt(values.cansPerSheet)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cansPerSheet'],
        message: 'أدخل عدد عبوات/فرخ صحيحًا',
      });
    }
  });
}

export function EditParcelDialog({
  row,
  onClose,
}: {
  row: CanTypeRow;
  onClose: () => void;
}) {
  const toast = useToast();
  const companies = useCompanies();
  const sizes = useSizes();
  const updateParcel = useUpdateParcel();

  const hasParcel = row.lastSheets !== null;
  const schema = useMemo(() => buildSchema(hasParcel), [hasParcel]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyId: String(row.companyId),
      name: row.name,
      sizeId: String(row.sizeId),
      sheets: row.lastSheets !== null ? String(row.lastSheets) : '',
      cansPerSheet:
        row.lastCansPerSheet !== null ? String(row.lastCansPerSheet) : '',
      stockCans: String(row.stockCans),
    },
  });

  const sheetsValue = watch('sheets');
  const cansPerSheetValue = watch('cansPerSheet');
  const baseParcelCans = (row.lastSheets ?? 0) * (row.lastCansPerSheet ?? 0);

  useEffect(() => {
    if (companies.data) setValue('companyId', String(row.companyId));
  }, [companies.data, row.companyId, setValue]);

  useEffect(() => {
    if (sizes.data) setValue('sizeId', String(row.sizeId));
  }, [sizes.data, row.sizeId, setValue]);

  useEffect(() => {
    if (!hasParcel) return;
    const sheets = Number(sheetsValue);
    const perSheet = Number(cansPerSheetValue);
    if (!Number.isInteger(sheets) || sheets < 1) return;
    if (!Number.isInteger(perSheet) || perSheet < 1) return;
    setValue(
      'stockCans',
      String(Math.max(0, row.stockCans + sheets * perSheet - baseParcelCans)),
    );
  }, [sheetsValue, cansPerSheetValue, hasParcel, baseParcelCans, row.stockCans, setValue]);

  const parcelCans =
    Number.isInteger(Number(sheetsValue)) && Number.isInteger(Number(cansPerSheetValue))
      ? Number(sheetsValue) * Number(cansPerSheetValue)
      : 0;

  async function onSubmit(values: FormValues) {
    try {
      await updateParcel.mutateAsync({
        id: row.id,
        companyId: Number(values.companyId),
        name: values.name.trim(),
        sizeId: Number(values.sizeId),
        stockCans: Number(values.stockCans),
        ...(hasParcel
          ? {
              sheets: Number(values.sheets),
              cansPerSheet: Number(values.cansPerSheet),
            }
          : {}),
      });
      toast.show('تم تحديث بيانات الطرد');
      onClose();
    } catch (error) {
      toast.show(
        error instanceof Error ? error.message : 'تعذر حفظ التعديل',
        'error',
      );
    }
  }

  return (
    <Dialog
      open
      title="تعديل الطرد"
      description={`${row.company.name} — ${row.name} (${row.size.label})`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={updateParcel.isPending}>
            إلغاء
          </Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={updateParcel.isPending}>
            <Save size={16} />
            {updateParcel.isPending ? 'جارٍ الحفظ...' : 'حفظ التعديل'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="edit-parcel-company">الشركة</Label>
          <Select id="edit-parcel-company" {...register('companyId')}>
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
          <Label htmlFor="edit-parcel-name">اسم العبوة</Label>
          <Input id="edit-parcel-name" {...register('name')} />
          <FieldError>{errors.name?.message}</FieldError>
        </div>

        <div>
          <Label htmlFor="edit-parcel-size">حجم العبوة</Label>
          <Select id="edit-parcel-size" {...register('sizeId')}>
            <option value="">اختر الحجم</option>
            {(sizes.data ?? []).map((size) => (
              <option key={size.id} value={size.id}>
                {size.label}
              </option>
            ))}
          </Select>
          <FieldError>{errors.sizeId?.message}</FieldError>
        </div>

        {hasParcel ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="edit-parcel-sheets">عدد الأفرخ</Label>
              <Input
                id="edit-parcel-sheets"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                {...register('sheets')}
              />
              <FieldError>{errors.sheets?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="edit-parcel-cans-per-sheet">عبوات/فرخ</Label>
              <Input
                id="edit-parcel-cans-per-sheet"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                {...register('cansPerSheet')}
              />
              <FieldError>{errors.cansPerSheet?.message}</FieldError>
            </div>
          </div>
        ) : (
          <p className="rounded-md border border-zinc-300 bg-zinc-100 p-3 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
            لا يوجد طرد مسجل لهذا النوع بعد، لذلك لا توجد أفرخ لتعديلها.
          </p>
        )}

        <div>
          <Label htmlFor="edit-parcel-stock">الرصيد الحالي (عبوة)</Label>
          <Input
            id="edit-parcel-stock"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            {...register('stockCans')}
          />
          <FieldError>{errors.stockCans?.message}</FieldError>
          {hasParcel ? (
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              عبوات الطرد بعد التعديل: {formatNumber(parcelCans)} — يُضبط الرصيد
              تلقائيًا عند تغيير الأفرخ أو عبوات/فرخ.
            </p>
          ) : null}
        </div>
      </form>
    </Dialog>
  );
}
