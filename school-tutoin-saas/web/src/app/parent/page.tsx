'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Plus,
  Receipt,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

interface ChildDashboard {
  id: number;
  name: string;
  email: string;
  grade_level: string;
  entitlement: {
    has_paid_access: boolean;
    source: string;
    plan_name: string;
    school_name?: string | null;
  };
  enrollments: Array<{
    roll_number: string;
    school: { name: string };
    classroom: { name: string };
  }>;
  learning_summary: {
    chapters_completed: number;
    chapters_in_progress: number;
    words_saved: number;
    avg_quiz_score_pct: number;
    recent_chapters: Array<{
      id: number;
      best_quiz_score_pct: number;
      words_tapped_count: number;
      chapter: { id: number; title: string };
    }>;
  };
  attendance_summary: {
    rate_pct: number;
    recent: Array<{ id: number; attendance_date: string; status: string; remarks: string | null }>;
  };
  homework: Array<{
    id: number;
    subject: string;
    title: string;
    description: string;
    due_date: string | null;
    chapter: { id: number; title: string } | null;
  }>;
  notices: Array<{
    id: number;
    title: string;
    body: string;
    priority: string;
    published_at: string;
  }>;
  fee_invoices: Array<{
    id: number;
    title: string;
    amount_inr: number;
    due_date: string;
    status: string;
    receipt_no: string | null;
    school: { name: string };
  }>;
}

export default function ParentPortalPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const [children, setChildren] = useState<ChildDashboard[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddChild, setShowAddChild] = useState(false);
  const [childForm, setChildForm] = useState({
    name: '',
    email: '',
    password: 'Password123!',
    grade_level: 'Class 5',
  });
  const [msg, setMsg] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ children: ChildDashboard[] }>('/parent/dashboard');
      setChildren(res.children);
      if (res.children.length > 0 && !selectedId) {
        setSelectedId(res.children[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user || (user.role !== 'parent' && user.role !== 'platform_admin')) {
      setLoading(false);
      return;
    }
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  if (!authLoading && (!user || (user.role !== 'parent' && user.role !== 'platform_admin'))) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Users className="mx-auto h-10 w-10 text-rose-500" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Parent Multi-Child Portal</h1>
        <p className="mt-2 text-sm text-slate-600">
          Track attendance, learning progress, homework, school notices, and subscriptions for all
          your children under one account.
        </p>
        <button
          type="button"
          onClick={() => demoLogin('meera.parent@example.com')}
          className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Sign in as Meera Nair (Parent of 2 Children)
        </button>
      </div>
    );
  }

  const activeChild = children.find((c) => c.id === selectedId) || children[0];

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await apiFetch('/parent/children', {
      method: 'POST',
      body: JSON.stringify(childForm),
    });
    setChildForm({ name: '', email: '', password: 'Password123!', grade_level: 'Class 5' });
    setShowAddChild(false);
    setMsg('Child profile linked successfully.');
    await loadDashboard();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Parent Portal</h1>
          <p className="text-sm text-slate-500">
            Monitor multiple children&apos;s school attendance, homework, learning progress, and
            active subscriptions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddChild((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Link / Add Child
        </button>
      </div>

      {msg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {showAddChild && (
        <form
          onSubmit={handleAddChild}
          className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-base font-bold text-slate-900">Add a Child Profile</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Child Full Name"
              value={childForm.name}
              onChange={(e) => setChildForm({ ...childForm, name: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Child Email"
              value={childForm.email}
              onChange={(e) => setChildForm({ ...childForm, email: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={childForm.grade_level}
              onChange={(e) => setChildForm({ ...childForm, grade_level: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'].map(
                (g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                )
              )}
            </select>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
            >
              Create &amp; Link
            </button>
          </div>
        </form>
      )}

      {/* Child Switcher Pills */}
      <div className="flex flex-wrap gap-3">
        {children.map((child) => (
          <button
            key={child.id}
            type="button"
            onClick={() => setSelectedId(child.id)}
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
              activeChild?.id === child.id
                ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-200'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-sm font-extrabold text-white">
              {child.name.slice(0, 1)}
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900">{child.name}</div>
              <div className="text-xs text-slate-500">
                {child.grade_level} • {child.entitlement.plan_name}
              </div>
            </div>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading parent dashboard...
        </div>
      ) : activeChild ? (
        <div className="space-y-6">
          {/* Unified Access & Overview Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                ACCESS ENTITLEMENT
              </div>
              <div className="mt-2 text-lg font-extrabold text-slate-900">
                {activeChild.entitlement.plan_name}
              </div>
              <div className="mt-1 text-xs text-emerald-700 font-medium">
                {activeChild.entitlement.source === 'school_license'
                  ? `Covered by ${activeChild.entitlement.school_name} (No duplicate billing)`
                  : activeChild.entitlement.has_paid_access
                  ? 'Active Individual Subscription'
                  : 'Free Tier — Upgrade Available'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                <CalendarCheck className="h-4 w-4 text-indigo-600" />
                ATTENDANCE RATE
              </div>
              <div className="mt-2 text-3xl font-extrabold text-slate-900">
                {activeChild.attendance_summary.rate_pct}%
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {activeChild.enrollments[0]
                  ? `${activeChild.enrollments[0].classroom.name} • ${activeChild.enrollments[0].school.name}`
                  : 'Independent Learner'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                <BookOpen className="h-4 w-4 text-amber-600" />
                QUIZ PERFORMANCE
              </div>
              <div className="mt-2 text-3xl font-extrabold text-slate-900">
                {activeChild.learning_summary.avg_quiz_score_pct}%
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {activeChild.learning_summary.chapters_completed} chapters completed •{' '}
                {activeChild.learning_summary.words_saved} words saved
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                <CreditCard className="h-4 w-4 text-rose-600" />
                SUBSCRIPTION &amp; FEES
              </div>
              <div className="mt-2 text-lg font-extrabold text-slate-900">
                {activeChild.fee_invoices.filter((f) => f.status !== 'paid').length} Pending Fees
              </div>
              <Link
                href="/pricing"
                className="mt-2 inline-block text-xs font-bold text-indigo-600 hover:underline"
              >
                Manage Learning Plans →
              </Link>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Homework & Digital Diary */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-extrabold text-slate-900">
                Homework &amp; Digital Diary
              </h2>
              {activeChild.homework.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No active homework posted yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {activeChild.homework.map((hw) => (
                    <div key={hw.id} className="rounded-2xl bg-slate-50 p-4">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-indigo-600">{hw.subject}</span>
                        {hw.due_date && (
                          <span className="text-amber-700">Due {hw.due_date.slice(0, 10)}</span>
                        )}
                      </div>
                      <div className="mt-1 text-sm font-bold text-slate-900">{hw.title}</div>
                      <p className="mt-1 text-xs text-slate-600">{hw.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* School Notices & Fee Invoices */}
            <div className="space-y-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-indigo-600" />
                  <h2 className="text-base font-extrabold text-slate-900">School Notices</h2>
                </div>
                {activeChild.notices.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No school announcements.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {activeChild.notices.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4"
                      >
                        <div className="text-sm font-bold text-slate-900">{n.title}</div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-base font-extrabold text-slate-900">School Fee Invoices</h2>
                </div>
                {activeChild.fee_invoices.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No fee invoices recorded.</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {activeChild.fee_invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3"
                      >
                        <div>
                          <div className="text-sm font-bold text-slate-900">{inv.title}</div>
                          <div className="text-xs text-slate-500">
                            Due {inv.due_date.slice(0, 10)} • {inv.school.name}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-extrabold text-slate-900">
                            ₹{inv.amount_inr.toLocaleString('en-IN')}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              inv.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {inv.status === 'paid' && <CheckCircle2 className="h-3 w-3" />}
                            {inv.status.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No linked children found yet. Click &ldquo;Link / Add Child&rdquo; above.
        </div>
      )}
    </div>
  );
}
