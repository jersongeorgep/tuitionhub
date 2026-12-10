'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  Home,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [switching, setSwitching] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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
    { href: '/', label: 'Home', icon: Home, exact: true },
    { href: '/student', label: 'Learn', icon: BookOpen, exact: false },
    { href: '/parent', label: 'Parents', icon: Users, exact: false },
    { href: '/school', label: 'School', icon: Building2, exact: false },
    { href: '/tuition', label: 'Tuition', icon: GraduationCap, exact: false },
    { href: '/admin', label: 'Admin', icon: Sparkles, exact: false },
    { href: '/pricing', label: 'Plans', icon: CreditCard, exact: false },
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

  const runSearchQuery = (term: string) => {
    const q = term.trim();
    setQuickSearch(q);
    setSearchOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('school-tutoin-search', { detail: q }));
    }
    router.push(q ? `/student?q=${encodeURIComponent(q)}` : '/student');
  };

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runSearchQuery(quickSearch);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 shadow-[0_1px_12px_rgba(15,23,42,0.05)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Clean Brand */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-pink-500 text-white shadow-md shadow-indigo-500/20">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="hidden leading-tight sm:block">
              <div className="flex items-center gap-1.5 text-[15px] font-extrabold tracking-tight text-slate-900">
                School Tutoin
                <span className="rounded-md bg-rose-900 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                  Qatar
                </span>
              </div>
              <div className="text-[10px] font-bold text-slate-400">
                Interactive Learning Hub
              </div>
            </div>
          </Link>
        </div>

        {/* Center: Facebook-Style Familiar Icon-Tab Bar with Active Bottom Indicator */}
        <nav className="hidden h-full items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex h-full items-center gap-1.5 px-3.5 text-xs font-extrabold transition lg:px-4 ${
                  active
                    ? 'text-indigo-600'
                    : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'scale-110' : ''}`} />
                <span className="hidden lg:inline">{item.label}</span>
                {active && (
                  <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-indigo-600" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: Circular Utility Pills (Currency, Bell, Switch Role, User Avatar) */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100/80 px-2.5 py-1.5">
            <Globe className="h-3.5 w-3.5 text-indigo-600" />
            <select
              aria-label="Select currency"
              value={currency.code}
              onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
              className="cursor-pointer bg-transparent text-xs font-extrabold text-slate-800 focus:outline-none"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>

          {/* Search Icon Button Right Near Notification Bell */}
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              setNotifOpen(false);
              setSwitcherOpen(false);
            }}
            aria-label="Toggle search bar"
            title="Search chapters, words, subjects"
            className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
              searchOpen
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-indigo-100 hover:text-indigo-700'
            }`}
          >
            {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setSwitcherOpen(false);
                  setSearchOpen(false);
                  if (!notifOpen) loadNotifications();
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-indigo-100 hover:text-indigo-700"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="animate-pop-in absolute right-0 mt-2 w-80 rounded-3xl border border-slate-200 bg-white p-3.5 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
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
                  <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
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
                          className={`block w-full rounded-2xl p-3 text-left text-xs transition hover:bg-slate-50 ${
                            !n.read_at ? 'bg-indigo-50/75' : 'bg-white'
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

          {/* 1-Click Role Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSwitcherOpen((v) => !v);
                setNotifOpen(false);
              }}
              disabled={switching}
              className="flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-2 text-xs font-extrabold text-indigo-700 transition hover:bg-indigo-100"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{switching ? 'Switching...' : 'Switch Role'}</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {switcherOpen && (
              <div className="animate-pop-in absolute right-0 mt-2 w-80 rounded-3xl border border-slate-200 bg-white p-2.5 shadow-2xl">
                <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  1-Click Qatar Demo Accounts
                </div>
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => handleDemoSwitch(acc.email, acc.route)}
                    className={`flex w-full flex-col rounded-2xl px-3 py-2.5 text-left transition hover:bg-slate-50 ${
                      user?.email === acc.email ? 'bg-indigo-50/90 ring-1 ring-indigo-200' : ''
                    }`}
                  >
                    <span className="text-xs font-extrabold text-slate-900">{acc.label}</span>
                    <span className="text-[11px] text-slate-500">{acc.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {user ? (
            <div className="flex items-center gap-1.5">
              <div
                title={`${user.name} (${user.role})`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-extrabold text-white shadow-xs"
              >
                {user.name?.slice(0, 1).toUpperCase()}
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.push('/');
                }}
                title="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-slate-900 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-indigo-600"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* POPUP SEARCH BAR BELOW MENU BAR */}
      {searchOpen && (
        <div className="animate-pop-in border-t border-slate-200/80 bg-white/98 px-4 py-3.5 shadow-xl backdrop-blur-xl sm:px-6">
          <div className="mx-auto max-w-3xl space-y-2.5">
            <form onSubmit={handleQuickSearch} className="relative flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-indigo-500" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={quickSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuickSearch(val);
                    if (pathname === '/student' && typeof window !== 'undefined') {
                      window.dispatchEvent(new CustomEvent('school-tutoin-search', { detail: val }));
                    }
                  }}
                  placeholder="Search chapters, subjects, words, Cambridge, IB, Science, English..."
                  className="w-full rounded-full border-2 border-indigo-200 bg-slate-50 py-2.5 pl-11 pr-10 text-sm font-semibold text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                {quickSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickSearch('');
                      if (pathname === '/student' && typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('school-tutoin-search', { detail: '' }));
                      }
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-3 top-2.5 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="btn-tactile rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-full bg-slate-100 p-2.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            {/* Quick Suggestion Chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-extrabold text-slate-400">Quick search:</span>
              {['Photosynthesis', 'Doha Pearl Garden', 'Savings Bank', 'Science', 'English', 'Year 4'].map(
                (term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => runSearchQuery(term)}
                    className="rounded-full bg-slate-100 px-3 py-1 font-bold text-slate-700 transition hover:bg-indigo-100 hover:text-indigo-800"
                  >
                    {term}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
