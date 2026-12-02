'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ClipboardList,
  Factory,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  Settings as SettingsIcon,
  Warehouse,
} from 'lucide-react';
import { useMe } from '@/lib/queries';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

const navItems = [
  { href: '/dashboard', label: 'الرئيسية', icon: LayoutDashboard },
  { href: '/stock', label: 'المخزن', icon: Warehouse },
  { href: '/stock/new', label: 'إضافة طرد', icon: PackagePlus },
  { href: '/orders', label: 'الطلبات', icon: ClipboardList },
  { href: '/orders/new', label: 'إضافة طلب', icon: FilePlus2 },
  { href: '/settings', label: 'الإعدادات', icon: SettingsIcon },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: me } = useMe();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api('/auth/logout', { method: 'POST' });
      router.replace('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <Link href="/dashboard" className="flex items-center gap-2">
            <Factory size={22} className="text-blue-700 dark:text-blue-400" />
            <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              مصنع فتحي السيد
            </span>
          </Link>

          <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto md:order-2 md:w-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium',
                    active
                      ? 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-700',
                  )}
                >
                  <Icon size={15} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="order-2 ms-auto flex items-center gap-1 md:order-3">
            {me && !me.authDisabled ? (
              <span className="hidden text-xs text-zinc-500 dark:text-zinc-400 sm:block">
                {me.username}
              </span>
            ) : null}
            <ThemeToggle />
            {me && !me.authDisabled ? (
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
                className="rounded-md p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-700"
              >
                <LogOut size={18} />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
