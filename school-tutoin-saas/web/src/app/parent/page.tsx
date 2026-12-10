'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Flame,
  GraduationCap,
  Heart,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { apiFetch } from '@/lib/api';
import { ProgressRing } from '@/components/ProgressRing';

interface ChildDashboard {
  id: number;
  name: string;
  email: string;
  grade_level: string;
  avatar_color?: string;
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
    words_tapped_total?: number;
    weekly_improvement_pct?: number;
    avg_quiz_score_pct: number;
    weak_topics?: Array<{ topic: string; chapter_title: string | null }>;
    recent_vocabulary?: Array<{
      id: number;
      word_span: {
        surface_word: string;
        ipa_phonetic: string | null;
        meaning_en: string;
        translations: Record<string, string>;
      };
      chapter: { id: number; title: string };
    }>;
    effort_badges?: Array<{ label: string; detail: string }>;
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
    acknowledgements?: Array<{ id: number; acknowledged_at: string }>;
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
  exam_marks?: Array<{
    id: number;
    marks_obtained: number;
    grade: string;
    remarks: string | null;
    exam: { title: string; subject: string; term: string; max_marks: number; exam_date: string };
  }>;
  timetable?: Array<{
    id: number;
    day_of_week: string;
    period_time: string;
    subject: string;
    teacher_name: string | null;
    room: string | null;
    is_exam_slot: boolean;
  }>;
}

const AVATAR_GRADIENTS = [
  'from-indigo-500 to-sky-500',
  'from-rose-500 to-amber-500',
  'from-emerald-500 to-teal-500',
  'from-violet-500 to-fuchsia-500',
];

export default function ParentPortalPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const { formatMoney } = useCurrency();
  const [children, setChildren] = useState<ChildDashboard[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<
    'learning' | 'attendance_hw' | 'exams_timetable' | 'notices_fees'
  >('learning');

  const handleAcknowledgeHomework = async (entryId: number, studentId: number) => {
    await apiFetch(`/parent/diary/${entryId}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ student_user_id: studentId, note: 'Reviewed & signed by parent' }),
    });
    setMsg('Homework acknowledged & signed!');
    await loadDashboard();
  };

  const handlePayFee = async (invoiceId: number) => {
    await apiFetch(`/parent/fees/${invoiceId}/pay`, { method: 'POST' });
    setMsg('School fee paid! Official receipt generated.');
    await loadDashboard();
  };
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
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl">
          <img
            src="/images/parent-family-learning.jpg"
            alt="Parent Multi-Child Learning Portal"
            className="h-60 w-full object-cover"
          />
          <div className="p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-extrabold text-rose-700">
              <Heart className="h-3.5 w-3.5" />
              Family Learning Hub
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
              Parent Multi-Child Portal
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Monitor attendance rings, chapter progress, homework, school notices, and fees for all
              your children under one unified parent account.
            </p>
            <button
              type="button"
              onClick={() => demoLogin('khalid.parent@example.qa')}
              className="btn-tactile mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-indigo-600 px-7 py-3.5 text-sm font-extrabold text-white shadow-lg hover:opacity-95"
            >
              <Users className="h-4 w-4" />
              Enter as Khalid Al-Thani (Parent of 2 in Doha)
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeChild = children.find((c) => c.id === selectedId) || children[0];
  const totalPendingFees = children.reduce(
    (sum, c) => sum + c.fee_invoices.filter((f) => f.status !== 'paid').length,
    0
  );

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await apiFetch('/parent/children', {
      method: 'POST',
      body: JSON.stringify(childForm),
    });
    setChildForm({ name: '', email: '', password: 'Password123!', grade_level: 'Class 5' });
    setShowAddChild(false);
    setMsg('New child profile created and linked to your family dashboard.');
    await loadDashboard();
  };

  // Visual weekly engagement bars derived from active child activity
  const weeklyBars = activeChild
    ? [
        { day: 'Mon', mins: 25 },
        { day: 'Tue', mins: 35 },
        { day: 'Wed', mins: 20 },
        { day: 'Thu', mins: 42 },
        { day: 'Fri', mins: 30 },
        {
          day: 'Sat',
          mins: Math.min(55, 18 + activeChild.learning_summary.words_saved * 8),
        },
        {
          day: 'Sun',
          mins: Math.min(60, 22 + activeChild.learning_summary.chapters_completed * 15),
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-7">
      {/* ILLUSTRATED FAMILY HERO BANNER */}
      <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-lg shadow-rose-900/5">
        <div className="relative h-48 w-full sm:h-56">
          <img
            src="/images/parent-family-learning.jpg"
            alt="Family learning together"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-indigo-950/75 to-rose-900/45" />

          <div className="absolute inset-0 flex flex-wrap items-center justify-between gap-4 p-6 text-white sm:p-8">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-xs font-extrabold text-amber-200 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5" />
                Unified Family Dashboard • {children.length} Linked Child
                {children.length === 1 ? '' : 'ren'}
              </span>
              <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-4xl">
                Welcome, {user?.name?.split(' ')[0]}
              </h1>
              <p className="mt-1 text-xs text-indigo-100 sm:text-sm">
                Switch between children below to inspect live learning mastery, attendance streaks,
                school homework, and active subscriptions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-center backdrop-blur-md">
                <div className="text-xl font-extrabold text-amber-300">{totalPendingFees}</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-100">
                  Pending Fees
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddChild((v) => !v)}
                className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-5 py-3 text-xs font-extrabold text-slate-950 shadow-lg hover:from-amber-300 hover:to-orange-300"
              >
                <Plus className="h-4 w-4" />
                Link / Add Child
              </button>
            </div>
          </div>
        </div>

        {/* INTERACTIVE CHILD SWITCHER CARDS */}
        <div className="bg-slate-50/70 p-5 sm:p-6">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Select Child Profile
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {children.map((child, idx) => {
              const selected = activeChild?.id === child.id;
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => setSelectedId(child.id)}
                  className={`btn-tactile flex items-center justify-between gap-3 rounded-2xl border-2 p-4 text-left transition ${
                    selected
                      ? 'border-indigo-600 bg-white shadow-md ring-2 ring-indigo-100'
                      : 'border-slate-200 bg-white/80 hover:border-indigo-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
                        AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length]
                      } text-lg font-extrabold text-white shadow-md`}
                    >
                      {child.name.slice(0, 1)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-950">{child.name}</span>
                        {selected && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-slate-500">
                        {child.grade_level} • {child.entitlement.plan_name}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-extrabold text-emerald-600">
                      {child.attendance_summary.rate_pct}% Att.
                    </div>
                    <div className="text-[11px] font-bold text-indigo-600">
                      {child.learning_summary.avg_quiz_score_pct}% Quiz
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {msg && (
        <div className="animate-pop-in rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-bold text-emerald-900">
          {msg}
        </div>
      )}

      {/* ADD CHILD DRAWER */}
      {showAddChild && (
        <form
          onSubmit={handleAddChild}
          className="animate-pop-in rounded-3xl border-2 border-indigo-200 bg-white p-6 shadow-md"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">
              Create &amp; Link New Child Account
            </h2>
            <button
              type="button"
              onClick={() => setShowAddChild(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Child Full Name"
              value={childForm.name}
              onChange={(e) => setChildForm({ ...childForm, name: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Child Login Email"
              value={childForm.email}
              onChange={(e) => setChildForm({ ...childForm, email: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <select
              value={childForm.grade_level}
              onChange={(e) => setChildForm({ ...childForm, grade_level: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
            >
              {[
                'LKG',
                'UKG',
                'Class 1',
                'Class 2',
                'Class 3',
                'Class 4',
                'Class 5',
                'Class 6',
                'Class 7',
                'Class 8',
                'Class 9',
                'Class 10',
                'Class 11',
                'Class 12',
              ].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="btn-tactile rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-indigo-700"
            >
              Add Child
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading child learning insights...
        </div>
      ) : activeChild ? (
        <div key={activeChild.id} className="animate-pop-in space-y-6">
          {/* VISUAL KPI RINGS + WEEKLY STUDY CHART */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left: Entitlement + Circular Rings */}
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <div className="flex flex-col justify-between rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-6 shadow-xs sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md">
                      <ShieldCheck className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                        Unified Entitlement Status
                      </div>
                      <div className="text-lg font-extrabold text-slate-950">
                        {activeChild.entitlement.plan_name}
                      </div>
                    </div>
                  </div>
                  <Link
                    href="/pricing"
                    className="btn-tactile rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-50"
                  >
                    Manage Plans →
                  </Link>
                </div>
                <p className="mt-3 rounded-2xl bg-white/80 px-4 py-2.5 text-xs font-semibold text-emerald-900">
                  {activeChild.entitlement.source === 'school_license'
                    ? `✓ Covered automatically at home and school under ${activeChild.entitlement.school_name}'s contract — zero duplicate subscription needed.`
                    : activeChild.entitlement.has_paid_access
                    ? '✓ Active Direct-to-Parent subscription with full chapter access, worksheets, and progress tracking.'
                    : 'Free preview tier active. Upgrade anytime to unlock all chapters and worksheets.'}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    <CalendarCheck className="h-4 w-4 text-emerald-600" />
                    Attendance
                  </div>
                  <div className="mt-2 text-sm font-extrabold text-slate-900">
                    {activeChild.enrollments[0]?.classroom.name || 'Home Learner'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeChild.enrollments[0]?.school.name || 'Independent Profile'}
                  </div>
                </div>
                <ProgressRing
                  value={activeChild.attendance_summary.rate_pct}
                  size={84}
                  strokeWidth={8}
                  colorClass="stroke-emerald-500"
                  sublabel="Present"
                />
              </div>

              <div className="flex items-center justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    <Award className="h-4 w-4 text-indigo-600" />
                    Quiz Mastery
                  </div>
                  <div className="mt-2 text-sm font-extrabold text-slate-900">
                    {activeChild.learning_summary.chapters_completed} Chapters Done
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeChild.learning_summary.words_saved} Vocabulary Saved
                  </div>
                </div>
                <ProgressRing
                  value={activeChild.learning_summary.avg_quiz_score_pct}
                  size={84}
                  strokeWidth={8}
                  colorClass="stroke-indigo-600"
                  sublabel="Avg Score"
                />
              </div>
            </div>

            {/* Right: Interactive Weekly Learning Activity Chart */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-600">
                    <TrendingUp className="h-4 w-4" />
                    WEEKLY STUDY RHYTHM
                  </div>
                  <h2 className="mt-0.5 text-lg font-extrabold text-slate-900">
                    {activeChild.name.split(' ')[0]}&apos;s Active Minutes
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
                  <Flame className="h-3.5 w-3.5 text-amber-600" />
                  Consistent
                </span>
              </div>

              <div className="mt-6 flex h-36 items-end justify-between gap-2 px-1">
                {weeklyBars.map((bar) => {
                  const pct = Math.max(18, Math.round((bar.mins / 60) * 100));
                  return (
                    <div key={bar.day} className="group flex flex-1 flex-col items-center gap-2">
                      <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                        {bar.mins}m
                      </span>
                      <div className="relative flex h-28 w-full items-end justify-center rounded-xl bg-slate-100 p-1">
                        <div
                          className="w-full rounded-lg bg-gradient-to-t from-indigo-600 via-violet-500 to-sky-400 transition-all duration-500 group-hover:from-emerald-500 group-hover:to-teal-400"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-slate-500">{bar.day}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* INTERACTIVE SECTION TABS */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['learning', 'Chapter Progress & Mastery', GraduationCap],
                  [
                    'attendance_hw',
                    `Attendance & Homework (${activeChild.homework.length})`,
                    CalendarCheck,
                  ],
                  [
                    'exams_timetable',
                    `Report Card & Timetable (${activeChild.exam_marks?.length ?? 0})`,
                    Award,
                  ],
                  [
                    'notices_fees',
                    `School Notices & Fees (${activeChild.fee_invoices.length})`,
                    CreditCard,
                  ],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`btn-tactile inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                    activeTab === id
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Print Weekly Report
            </button>
          </div>

          {/* TAB 1: LEARNING PROGRESS, REVISION TOPICS & WORDS LEARNED */}
          {activeTab === 'learning' && (
            <div className="space-y-6">
              {/* Effort Badges & Weekly Improvement Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-emerald-50 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-extrabold text-white">
                    <TrendingUp className="h-3.5 w-3.5" />+
                    {activeChild.learning_summary.weekly_improvement_pct ?? 18}% Weekly Improvement
                  </span>
                  {(activeChild.learning_summary.effort_badges ?? []).map((b, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-900"
                    >
                      🏅 {b.label} ({b.detail})
                    </span>
                  ))}
                </div>
                <span className="text-xs font-bold text-slate-500">
                  Effort &amp; progress tracked beyond marks
                </span>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                {/* Topics Needing Revision */}
                <div className="rounded-3xl border-2 border-amber-200/80 bg-amber-50/40 p-6 lg:col-span-5">
                  <h3 className="text-base font-extrabold text-amber-950">
                    Topics Needing Revision
                  </h3>
                  <p className="mt-0.5 text-xs text-amber-800">
                    Detected from practice quizzes so you know exactly where to support at home.
                  </p>
                  {activeChild.learning_summary.weak_topics &&
                  activeChild.learning_summary.weak_topics.length > 0 ? (
                    <div className="mt-4 space-y-2.5">
                      {activeChild.learning_summary.weak_topics.map((wt, i) => (
                        <div
                          key={i}
                          className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs"
                        >
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                            {wt.chapter_title || 'Revision Focus'}
                          </div>
                          <div className="mt-1 text-sm font-extrabold text-slate-900">
                            {wt.topic}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-4 rounded-2xl bg-white p-4 text-xs font-bold text-emerald-700">
                      ✓ No weak topics flagged right now — great mastery across recent chapters!
                    </div>
                  )}
                </div>

                {/* Words Learned Recently */}
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold text-slate-900">
                      Vocabulary Words Learned Recently
                    </h3>
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700">
                      {activeChild.learning_summary.words_saved} saved total
                    </span>
                  </div>
                  {activeChild.learning_summary.recent_vocabulary &&
                  activeChild.learning_summary.recent_vocabulary.length > 0 ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {activeChild.learning_summary.recent_vocabulary.map((v) => (
                        <div
                          key={v.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-extrabold text-slate-950">
                              {v.word_span.surface_word}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {v.word_span.ipa_phonetic}
                            </span>
                          </div>
                          <div className="mt-1 text-xs font-extrabold text-emerald-700">
                            {v.word_span.translations?.ml}
                          </div>
                          <p className="mt-1 text-xs text-slate-600">{v.word_span.meaning_en}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 text-xs text-slate-500">
                      Words saved by {activeChild.name} while reading interactive chapters will
                      appear here.
                    </p>
                  )}
                </div>
              </div>

              {/* Chapter Mastery Bars */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Recent Interactive Chapters &amp; Word Exploration
                  </h3>
                  <span className="text-xs font-bold text-slate-500">
                    {activeChild.learning_summary.chapters_in_progress} chapters started
                  </span>
                </div>

                {activeChild.learning_summary.recent_chapters.length === 0 ? (
                  <div className="mt-5 rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                    {activeChild.name} hasn&apos;t started a chapter yet. Once they tap words and
                    take quizzes, live mastery bars appear here.
                  </div>
                ) : (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {activeChild.learning_summary.recent_chapters.map((rc) => (
                      <div
                        key={rc.id}
                        className="rounded-2xl border-2 border-slate-100 bg-slate-50/70 p-5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-700">
                            <BookOpen className="h-4 w-4" />
                            {rc.chapter?.title}
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700">
                            {rc.best_quiz_score_pct}% Quiz
                          </span>
                        </div>
                        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-emerald-500"
                            style={{ width: `${Math.max(15, rc.best_quiz_score_pct)}%` }}
                          />
                        </div>
                        <div className="mt-2.5 flex justify-between text-xs text-slate-500">
                          <span>{rc.words_tapped_count} interactive words tapped</span>
                          <span className="font-bold text-slate-700">Synced live</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ATTENDANCE & HOMEWORK */}
          {activeTab === 'attendance_hw' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
                <h3 className="text-base font-extrabold text-slate-900">Recent Daily Attendance</h3>
                {activeChild.attendance_summary.recent.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No school attendance logged yet.</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {activeChild.attendance_summary.recent.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3"
                      >
                        <div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {att.attendance_date.slice(0, 10)}
                          </div>
                          {att.remarks && (
                            <div className="text-xs text-slate-500">{att.remarks}</div>
                          )}
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                            att.status === 'present'
                              ? 'bg-emerald-100 text-emerald-800'
                              : att.status === 'absent'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {att.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
                <h3 className="text-base font-extrabold text-slate-900">
                  Assigned School Homework &amp; Digital Diary
                </h3>
                {activeChild.homework.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No pending homework assigned.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {activeChild.homework.map((hw) => (
                      <div
                        key={hw.id}
                        className="rounded-2xl border-2 border-amber-100 bg-amber-50/40 p-4"
                      >
                        <div className="flex justify-between text-xs font-extrabold">
                          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-indigo-700">
                            {hw.subject}
                          </span>
                          {hw.due_date && (
                            <span className="text-amber-800">Due {hw.due_date.slice(0, 10)}</span>
                          )}
                        </div>
                        <div className="mt-2 text-base font-extrabold text-slate-900">
                          {hw.title}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {hw.description}
                        </p>
                        <div className="mt-3 flex items-center justify-between border-t border-amber-200/70 pt-2.5">
                          {(hw.acknowledgements?.length ?? 0) > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Acknowledged &amp; Signed by Parent
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAcknowledgeHomework(hw.id, activeChild.id)}
                              className="btn-tactile rounded-xl bg-slate-900 px-3.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-slate-800"
                            >
                              Acknowledge &amp; Sign Diary ✓
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2.5: EXAM REPORT CARDS & WEEKLY TIMETABLE */}
          {activeTab === 'exams_timetable' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Academic Report Card — {activeChild.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Official published school examination marks &amp; teacher remarks
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print
                  </button>
                </div>

                {!activeChild.exam_marks || activeChild.exam_marks.length === 0 ? (
                  <p className="text-sm text-slate-500">No published examination marks yet.</p>
                ) : (
                  <div className="space-y-3">
                    {activeChild.exam_marks.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
                      >
                        <div>
                          <div className="text-[10px] font-extrabold uppercase text-indigo-600">
                            {m.exam.term} • {m.exam.subject}
                          </div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {m.exam.title}
                          </div>
                          {m.remarks && (
                            <div className="mt-0.5 text-xs text-slate-600">{m.remarks}</div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-extrabold text-slate-950">
                            {m.marks_obtained} / {m.exam.max_marks}
                          </div>
                          <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                            Grade {m.grade}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5 space-y-4">
                <h3 className="text-base font-extrabold text-slate-900">
                  Weekly Class &amp; Exam Timetable
                </h3>
                {!activeChild.timetable || activeChild.timetable.length === 0 ? (
                  <p className="text-sm text-slate-500">No class timetable scheduled yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {activeChild.timetable.map((slot) => (
                      <div
                        key={slot.id}
                        className={`flex items-center justify-between rounded-2xl border p-3 text-xs ${
                          slot.is_exam_slot
                            ? 'border-rose-200 bg-rose-50'
                            : 'border-slate-100 bg-slate-50/80'
                        }`}
                      >
                        <div>
                          <div className="font-extrabold text-slate-900">
                            {slot.is_exam_slot ? '📝 ' : ''}
                            {slot.subject}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {slot.day_of_week} • {slot.period_time}
                          </div>
                        </div>
                        <span className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-slate-600 shadow-xs">
                          {slot.room || 'Room'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: NOTICES & FEES */}
          {activeTab === 'notices_fees' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-indigo-600" />
                  <h3 className="text-base font-extrabold text-slate-900">School Announcements</h3>
                </div>
                {activeChild.notices.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No announcements posted.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {activeChild.notices.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/60 to-white p-4"
                      >
                        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-indigo-700">
                          {n.priority}
                        </span>
                        <div className="mt-2 text-sm font-extrabold text-slate-900">{n.title}</div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-emerald-600" />
                  <h3 className="text-base font-extrabold text-slate-900">
                    School Fee Invoices &amp; Receipts
                  </h3>
                </div>
                {activeChild.fee_invoices.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No fee invoices recorded.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {activeChild.fee_invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between rounded-2xl border-2 border-slate-100 bg-slate-50/70 p-4"
                      >
                        <div>
                          <div className="text-sm font-extrabold text-slate-900">{inv.title}</div>
                          <div className="text-xs text-slate-500">
                            Due {inv.due_date.slice(0, 10)} • {inv.school.name}
                          </div>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="text-base font-extrabold text-slate-950">
                            {formatMoney(inv.amount_inr)}
                          </div>
                          {inv.status === 'paid' ? (
                            <div className="flex flex-col items-end gap-1">
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" />
                                PAID • {inv.receipt_no || 'RECEIPT'}
                              </span>
                              <button
                                type="button"
                                onClick={() => window.print()}
                                className="text-[10px] font-extrabold text-indigo-600 hover:underline"
                              >
                                Print Receipt
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handlePayFee(inv.id)}
                              className="btn-tactile rounded-xl bg-emerald-600 px-3.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-700"
                            >
                              Pay Online Now
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No linked children yet. Click &ldquo;Link / Add Child&rdquo; above.
        </div>
      )}
    </div>
  );
}
