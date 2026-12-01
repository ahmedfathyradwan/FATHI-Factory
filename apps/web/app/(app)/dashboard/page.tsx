'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  PackagePlus,
  PackageX,
  Printer,
  Warehouse,
} from 'lucide-react';
import { useDashboard } from '@/lib/queries';
import { cn, formatNumber } from '@/lib/utils';
import { StatusBadge } from '@/components/status-badge';
import { EmptyRow, Table, TBody, THead, Td, Th } from '@/components/ui';
import type { ReactNode } from 'react';

const toneStyles = {
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400',
  red: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  zinc: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
};

function StatCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  tone: keyof typeof toneStyles;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-zinc-500 dark:text-zinc-400">{label}</span>
        <span className={cn('rounded-md p-1.5', toneStyles[tone])}>{icon}</span>
      </div>
      <p className="mt-2 text-xl font-bold">{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { data, isLoading, isError } = useDashboard();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">الرئيسية</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            ملخص حالة الطلبات والنواقص في المخزن
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/orders/new" className="btn btn-primary">
            <ClipboardList size={16} />
            إضافة طلب
          </Link>
          <Link href="/stock/new" className="btn btn-outline">
            <PackagePlus size={16} />
            إضافة طرد
          </Link>
        </div>
      </div>

      {isError ? (
        <p className="card p-4 text-sm text-red-600 dark:text-red-400">
          تعذر تحميل بيانات اللوحة، حدّث الصفحة وحاول مرة أخرى.
        </p>
      ) : null}

      {isLoading && !data ? (
        <p className="card p-4 text-sm text-zinc-500 dark:text-zinc-400">جارٍ التحميل...</p>
      ) : null}

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard
              label="إجمالي المخزن (عبوة)"
              value={formatNumber(data.totalStockCans)}
              icon={<Warehouse size={16} />}
              tone="blue"
            />
            <StatCard
              label="غير متوفر"
              value={formatNumber(data.counts.UNAVAILABLE)}
              icon={<PackageX size={16} />}
              tone="red"
            />
            <StatCard
              label="تحت الطباعة"
              value={formatNumber(data.counts.PRINTING)}
              icon={<Printer size={16} />}
              tone="amber"
            />
            <StatCard
              label="جاهز للتشغيل"
              value={formatNumber(data.counts.READY)}
              icon={<CheckCircle2 size={16} />}
              tone="emerald"
            />
            <StatCard
              label="تم التصنيع"
              value={formatNumber(data.counts.DONE)}
              icon={<ClipboardList size={16} />}
              tone="zinc"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">النواقص المطلوب توفيرها</h2>
              <Link
                href="/orders"
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                عرض كل الطلبات
              </Link>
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
                    <Th>أفرخ مقترحة</Th>
                    <Th>الحالة</Th>
                    <Th>منذ الطلب</Th>
                  </tr>
                </THead>
                <TBody>
                  {data.shortfalls.length === 0 ? (
                    <EmptyRow colSpan={9} message="لا توجد نواقص حاليًا" />
                  ) : (
                    data.shortfalls.map((row) => (
                      <tr key={row.orderId}>
                        <Td>{row.company}</Td>
                        <Td className="font-medium">{row.name}</Td>
                        <Td>{row.sizeLabel}</Td>
                        <Td>{formatNumber(row.requiredCans)}</Td>
                        <Td>{formatNumber(row.availableCans)}</Td>
                        <Td className="font-semibold text-red-600 dark:text-red-400">
                          {formatNumber(row.shortfallCans)}
                        </Td>
                        <Td>
                          {row.suggestedSheets !== null ? formatNumber(row.suggestedSheets) : '-'}
                        </Td>
                        <Td>
                          <StatusBadge status={row.displayStatus} />
                        </Td>
                        <Td>
                          <span className="inline-flex items-center gap-1">
                            {row.needsAlert ? (
                              <AlertTriangle
                                size={14}
                                className="text-amber-600 dark:text-amber-400"
                              />
                            ) : null}
                            {formatNumber(row.daysSince)} يوم
                          </span>
                        </Td>
                      </tr>
                    ))
                  )}
                </TBody>
              </Table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
