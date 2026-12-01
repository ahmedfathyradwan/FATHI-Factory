'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save, Settings as SettingsIcon, UserRound } from 'lucide-react';
import { useMe, useSettings, useUpdateSettings } from '@/lib/queries';
import { useToast } from '@/components/toast';
import { Button, FieldError, Input, Label } from '@/components/ui';

const schema = z.object({
  alertDays: z
    .string()
    .regex(/^\d+$/, 'أدخل عددًا صحيحًا')
    .refine((value) => Number(value) >= 1 && Number(value) <= 365, 'القيمة من 1 إلى 365'),
});

type FormValues = z.infer<typeof schema>;

export default function SettingsPage() {
  const toast = useToast();
  const settings = useSettings();
  const me = useMe();
  const updateSettings = useUpdateSettings();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { alertDays: '' },
  });

  useEffect(() => {
    if (settings.data) {
      reset({ alertDays: String(settings.data.alertDays) });
    }
  }, [settings.data, reset]);

  async function onSubmit(values: FormValues) {
    try {
      await updateSettings.mutateAsync(Number(values.alertDays));
      toast.show('تم حفظ الإعدادات');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'تعذر حفظ الإعدادات', 'error');
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-lg font-bold">الإعدادات</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          إعدادات النظام الأساسية
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SettingsIcon size={16} className="text-blue-700 dark:text-blue-400" />
          تنبيه تأخر الطلبات
        </div>
        <div>
          <Label htmlFor="alertDays">عدد الأيام بعدها يظهر تنبيه على الطلب</Label>
          <Input
            id="alertDays"
            type="number"
            min={1}
            max={365}
            inputMode="numeric"
            className="max-w-[160px]"
            {...register('alertDays')}
          />
          <FieldError>{errors.alertDays?.message}</FieldError>
          <p className="mt-2 text-xs leading-6 text-zinc-500 dark:text-zinc-400">
            يظهر التنبيه على أي طلب غير جاهز ولا مكتمل تجاوز عدد الأيام المحدد منذ تاريخ الطلب.
          </p>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={updateSettings.isPending || settings.isLoading}>
            <Save size={16} />
            {updateSettings.isPending ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
          </Button>
        </div>
      </form>

      <div className="card space-y-3 p-5 text-sm">
        <div className="flex items-center gap-2 font-semibold">
          <UserRound size={16} className="text-blue-700 dark:text-blue-400" />
          حساب المستخدم
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-zinc-500 dark:text-zinc-400">اسم المستخدم</span>
          <span className="font-medium">{me.data?.username ?? '...'}</span>
        </div>
        <p className="text-xs leading-6 text-zinc-500 dark:text-zinc-400">
          بيانات الدخول تُدار من متغيرات البيئة عند تشغيل الـ seed. قوائم الشركات وأحجام العبوات
          والأسماء الافتراضية موجودة في ملف الـ seed ويمكن تعديلها من هناك.
        </p>
      </div>
    </div>
  );
}
