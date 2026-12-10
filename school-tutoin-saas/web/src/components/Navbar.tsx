'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  CreditCard,
  Globe,
  GraduationCap,
  LogOut,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '@/context/AuthContext';
import { type CurrencyCode, useCurrency } from '@/context/CurrencyContext';
import { apiFetch } from '@/lib/api';

interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

export function Navbar() {
  const { user, demoLogin, logout } = useAuth();
  const { currency, currencies, setCurrencyCode } = useCurrency();
  const pathname = usePathname();
  const router = useRouter();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [switching, setSwitching] = useState(false);

  const loadNotifications = async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ unread_count: number; notifications: NotificationItem[] }>(
        '/notifications'
      );
      setUnreadCount(res.unread_count);
      setNotifications(res.notifications);
    } catch {
      // ignore if guest
    }
  };

  useEffect(() => {
    if (user) {
      loadNotifications();
    } else {
      setUnreadCount(0);
      setNotifications([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'POST' });
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || 'read' })));
  };

  const navItems = [
    { href: '/student', label: 'Student Studio', icon: BookOpen },
    { href: '/parent', label: 'Parent Portal', icon: Users },
    { href: '/school', label: 'School ERP', icon: Building2 },
    { href: '/admin', label: 'SaaS Admin', icon: Sparkles },
    { href: '/pricing', label: 'Plans', icon: CreditCard },
  ];

  const handleDemoSwitch = async (email: string, route: string) => {
    setSwitching(true);
    setSwitcherOpen(false);
    try {
      await demoLogin(email);
      router.push(route);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-500 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 text-base font-bold tracking-tight text-slate-900">
                School Tutoin
                <span className="rounded-md bg-rose-900 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                  Qatar
                </span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                International AI Learning SaaS
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Global Multi-Currency Switcher (QAR / USD / AED / SAR / GBP / INR) */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
            <Globe className="h-3.5 w-3.5 text-indigo-600" />
            <select
              aria-label="Select currency"
              value={currency.code}
              onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
              className="bg-transparent text-xs font-extrabold text-slate-800 focus:outline-none cursor-pointer"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>

          {/* Live Notification Center Bell */}
          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setSwitcherOpen(false);
                  if (!notifOpen) loadNotifications();
                }}
                aria-label="Notifications"
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-indigo-700"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] font-bold text-indigo-600 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        You are all caught up!
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.action_url) router.push(n.action_url);
                          }}
                          className={`block w-full rounded-xl p-2.5 text-left text-xs transition hover:bg-slate-50 ${
                            !n.read_at ? 'bg-indigo-50/70' : 'bg-white'
                          }`}
                        >
                          <div className="font-extrabold text-slate-900">{n.title}</div>
                          <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                            {n.body}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1-Click Qatar Demo Role Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((v) => !v)}
              disabled={switching}
              className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {switching ? 'Switching...' : 'Switch Role'}
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {switcherOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  1-Click Qatar Region Demo Accounts
                </div>
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => handleDemoSwitch(acc.email, acc.route)}
                    className={`flex w-full flex-col rounded-xl px-3 py-2 text-left transition hover:bg-slate-50 ${
                      user?.email === acc.email ? 'bg-indigo-50/80 ring-1 ring-indigo-200' : ''
                    }`}
                  >
                    <span className="text-sm font-semibold text-slate-900">{acc.label}</span>
                    <span className="text-xs text-slate-500">{acc.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden text-right lg:block">
                <div className="text-xs font-semibold text-slate-900">{user.name}</div>
                <div className="text-[11px] font-medium text-emerald-600">
                  {user.entitlement?.plan_name || user.role}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.push('/');
                }}
                title="Sign out"
                className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
