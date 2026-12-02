'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { PackagePlus, Pencil, Search } from 'lucide-react';
import { useMovements, useStock } from '@/lib/queries';
import { cn, formatDate, formatNumber } from '@/lib/utils';
import {
  Button,
  EmptyRow,
  Input,
  Table,
  TBody,
  THead,
  Td,
  Th,
} from '@/components/ui';
import { EditParcelDialog } from '@/components/edit-parcel-dialog';
import type { CanTypeRow, MovementType } from '@/lib/types';

const movementLabels: Record<MovementType, string> = {
  RECEIVE: 'إضافة طرد',
  CONSUME: 'خصم تصنيع',
  ADJUST: 'تعديل',
};

export default function StockPage() {
  const { data: stock, isLoading } = useStock();
  const { data: movements } = useMovements();
  const [search, setSearch] = useState('');
  const [editingType, setEditingType] = useState<CanTypeRow | null>(null);

  const filtered = useMemo(() => {
    if (!stock) return [];
    const query = search.trim();
    if (!query) return stock;
    return stock.filter(
      (type) =>
        type.company.name.includes(query) ||
        type.name.includes(query) ||
        type.size.label.includes(query),
    );
  }, [stock, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">المخزن</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            أرصدة الأنواع وسجل الحركات
          </p>
        </div>
        <Link href="/stock/new" className="btn btn-primary">
          <PackagePlus size={16} />
          إضافة طرد
        </Link>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-300 p-3 dark:border-zinc-700">
          <h2 className="text-sm font-semibold">أرصدة الأنواع</h2>
          <div className="relative w-full sm:w-64">
            <Search
              size={15}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <Input
              className="pr-9"
              placeholder="بحث بالشركة أو اسم العبوة..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        <Table>
          <THead>
            <tr>
              <Th>الشركة</Th>
              <Th>اسم العبوة</Th>
              <Th>الحجم</Th>
              <Th>الرصيد (عبوة)</Th>
              <Th>أفرخ آخر طرد</Th>
              <Th>عبوات/فرخ (آخر طرد)</Th>
              <Th>الإجراءات</Th>
            </tr>
          </THead>
          <TBody>
            {isLoading ? (
              <EmptyRow colSpan={7} message="جارٍ التحميل..." />
            ) : filtered.length === 0 ? (
              <EmptyRow colSpan={7} message="لا توجد أنواع مطابقة" />
            ) : (
              filtered.map((type) => (
                <tr key={type.id}>
                  <Td>{type.company.name}</Td>
                  <Td className="font-medium">{type.name}</Td>
                  <Td>{type.size.label}</Td>
                  <Td className="font-semibold">{formatNumber(type.stockCans)}</Td>
                  <Td>
                    {type.lastSheets !== null ? formatNumber(type.lastSheets) : '-'}
                  </Td>
                  <Td>
                    {type.lastCansPerSheet !== null
                      ? formatNumber(type.lastCansPerSheet)
                      : '-'}
                  </Td>
                  <Td>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingType(type)}
                    >
                      <Pencil size={13} />
                      تعديل
                    </Button>
                  </Td>
                </tr>
              ))
            )}
          </TBody>
        </Table>
      </div>

      <div className="card">
        <div className="border-b border-zinc-300 p-3 dark:border-zinc-700">
          <h2 className="text-sm font-semibold">آخر الحركات</h2>
        </div>
        <Table>
          <THead>
            <tr>
              <Th>الشركة</Th>
              <Th>اسم العبوة</Th>
              <Th>الحجم</Th>
              <Th>النوع</Th>
              <Th>الأفرخ</Th>
              <Th>عبوات/فرخ</Th>
              <Th>العبوات</Th>
              <Th>التاريخ</Th>
            </tr>
          </THead>
          <TBody>
            {!movements ? (
              <EmptyRow colSpan={8} message="جارٍ التحميل..." />
            ) : movements.length === 0 ? (
              <EmptyRow colSpan={8} message="لا توجد حركات مسجلة بعد" />
            ) : (
              movements.slice(0, 30).map((movement) => {
                const negative =
                  movement.type === 'CONSUME' || movement.cans < 0;
                return (
                  <tr key={movement.id}>
                    <Td>{movement.canType?.company.name ?? '-'}</Td>
                    <Td className="font-medium">{movement.canType?.name ?? '-'}</Td>
                    <Td>{movement.canType?.size.label ?? '-'}</Td>
                    <Td>{movementLabels[movement.type]}</Td>
                    <Td>{movement.sheets !== null ? formatNumber(movement.sheets) : '-'}</Td>
                    <Td>
                      {movement.cansPerSheet !== null
                        ? formatNumber(movement.cansPerSheet)
                        : '-'}
                    </Td>
                    <Td
                      className={cn(
                        'font-semibold',
                        negative && 'text-red-600 dark:text-red-400',
                      )}
                    >
                      {negative ? '-' : '+'}
                      {formatNumber(Math.abs(movement.cans))}
                    </Td>
                    <Td>{formatDate(movement.createdAt)}</Td>
                  </tr>
                );
              })
            )}
          </TBody>
        </Table>
      </div>

      {editingType ? (
        <EditParcelDialog
          key={editingType.id}
          row={editingType}
          onClose={() => setEditingType(null)}
        />
      ) : null}
    </div>
  );
}
