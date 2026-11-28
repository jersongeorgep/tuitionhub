'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  CreditCard,
  Edit3,
  FileText,
  Layers,
  Library,
  Plus,
  Receipt,
  Rocket,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, ApiError, speakText } from '@/lib/api';
import { ProgressRing } from '@/components/ProgressRing';
import { SoundWave } from '@/components/SoundWave';
import type { WordSpan } from '@/lib/types';

type AdminSection =
  | 'overview'
  | 'schools'
  | 'users'
  | 'plans'
  | 'billing'
  | 'catalog'
  | 'ai_studio'
  | 'audit';

interface SaasDashboard {
  metrics: {
    mrr_inr: number;
    arr_inr: number;
    individual_mrr_inr: number;
    school_mrr_inr: number;
    schools_total: number;
    schools_active: number;
    users_total: number;
    students_total: number;
    teachers_total: number;
    parents_total: number;
    active_individual_subs: number;
    active_school_seats: number;
    total_seat_quota: number;
    chapters_published: number;
    chapters_pending_review: number;
    payments_collected_inr: number;
  };
  schools: Array<{
    id: number;
    name: string;
    code: string;
    city: string;
    state?: string;
    status: string;
    is_verified: boolean;
    memberships_count: number;
    licenses: Array<{
      id: number;
      seat_quota: number;
      seats_used: number;
      status: string;
      ends_at: string;
      contract_amount_inr: number;
      plan?: { code: string; name: string };
    }>;
  }>;
  users: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    grade_level: string | null;
    preferred_language: string;
    is_active: boolean;
    created_at: string;
    schools?: Array<{ id: number; name: string; code: string }>;
  }>;
  plans: Array<{
    id: number;
    code: string;
    name: string;
    audience: 'individual' | 'school';
    billing_cycle: 'monthly' | 'annual';
    price_inr: number;
    per_student_annual_inr: number | null;
    includes_erp: boolean;
    is_active: boolean;
  }>;
  subscriptions: Array<{
    id: number;
    status: string;
    starts_at: string;
    ends_at: string;
    plan?: { name: string; price_inr: number; billing_cycle: string };
    student?: { name: string; grade_level: string | null };
    payer?: { name: string; email: string };
  }>;
  payments: Array<{
    id: number;
    receipt_no: string;
    amount_inr: number;
    status: string;
    razorpay_order_id: string | null;
    paid_at: string | null;
    created_at: string;
    user?: { name: string; email: string };
    school?: { name: string } | null;
  }>;
  boards: Array<{ id: number; name: string; code: string; region: string; textbooks_count: number }>;
  publishers: Array<{
    id: number;
    name: string;
    code: string;
    license_type: string;
    textbooks_count: number;
  }>;
  textbooks: Array<{
    id: number;
    title: string;
    grade_level: string;
    subject: string;
    board?: { name: string };
    publisher?: { name: string; license_type: string };
    versions: Array<{ id: number; version_number: string; status: string }>;
  }>;
  audit_logs: Array<{
    id: number;
    action: string;
    subject_type: string | null;
    subject_id: number | null;
    metadata: Record<string, unknown> | null;
    created_at: string;
    actor?: { name: string; email: string; role: string } | null;
  }>;
}

interface ReviewChapter {
  id: number;
  title: string;
  review_status: string;
  source_reference: string | null;
  textbook_version?: { textbook?: { title: string; grade_level: string } };
  paragraphs: Array<{ id: number; body_text: string; word_spans: WordSpan[] }>;
  questions: Array<{ id: number; prompt: string; correct_answer: string }>;
}

const SAMPLE_PRESETS = [
  {
    label: 'Class 4 English • River Bank',
    title: 'Morning Walk Along the River Bank',
    text: `A curious girl walked along the quiet river bank every morning to observe blooming lotus flowers and dragonflies.\n\nWarm sunlight gave the green plants energy to grow healthy leaves and release fresh oxygen into the peaceful garden.`,
  },
  {
    label: 'Class 4 English • Town Bank',
    title: 'Saving Coins at the Town Bank',
    text: `Every Friday afternoon, Ravi walked with his sister to the town bank to save coins from his school allowance.\n\nThe kind clerk explained how keeping money in a bank helps families protect their savings for a bright future.`,
  },
  {
    label: 'Class 8 Science • Gravity',
    title: 'Gravity, Sunlight & Living Habitats',
    text: `Invisible gravity keeps the Earth in orbit around the sun while sunlight warms every forest and ocean habitat.\n\nScientists discover how chlorophyll uses water and solar energy during photosynthesis to sustain nature.`,
  },
];

const PLAN_RATES: Record<string, number> = {
  school_starter: 50,
  school_learning_plus: 220,
  school_erp_complete: 450,
};

export default function SaasAdminPanelPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [data, setData] = useState<SaasDashboard | null>(null);
  const [chapters, setChapters] = useState<ReviewChapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolStatusFilter, setSchoolStatusFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [auditFilter, setAuditFilter] = useState('');

  // Forms
  const [newSchool, setNewSchool] = useState({
    name: '',
    city: 'Thrissur',
    plan_code: 'school_learning_plus',
    seat_quota: 200,
  });
  const [editingLicenseSchoolId, setEditingLicenseSchoolId] = useState<number | null>(null);
  const [licenseForm, setLicenseForm] = useState({
    plan_code: 'school_learning_plus',
    seat_quota: 250,
    status: 'active',
    extend_months: 12,
  });

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: 'Password123!',
    role: 'teacher',
    grade_level: '',
  });

  const [newPlan, setNewPlan] = useState({
    code: '',
    name: '',
    audience: 'individual' as 'individual' | 'school',
    billing_cycle: 'monthly' as 'monthly' | 'annual',
    price_inr: 149,
    per_student_annual_inr: 0,
    includes_erp: false,
  });

  const [newBoard, setNewBoard] = useState({ name: '', code: '', region: 'India' });
  const [newPublisher, setNewPublisher] = useState({
    name: '',
    code: '',
    license_type: 'open_licensed',
  });
  const [newTextbook, setNewTextbook] = useState({
    board_id: '',
    publisher_id: '',
    title: '',
    grade_level: 'Class 5',
    grade_band: 'primary',
    subject: 'English',
  });

  // AI Studio & Review Queue
  const [aiTab, setAiTab] = useState<'generate' | 'review'>('generate');
  const [aiForm, setAiForm] = useState({
    textbook_version_id: '',
    chapter_title: SAMPLE_PRESETS[0].title,
    provider: 'demo',
    raw_source_text: SAMPLE_PRESETS[0].text,
  });
  const [generating, setGenerating] = useState(false);
  const [editingSpan, setEditingSpan] = useState<WordSpan | null>(null);
  const [spanDraft, setSpanDraft] = useState({
    ipa_phonetic: '',
    meaning_en: '',
    ml: '',
    hi: '',
    simple_example: '',
  });
  const [speakingSpanId, setSpeakingSpanId] = useState<number | null>(null);

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4500);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [saasRes, rqRes] = await Promise.all([
        apiFetch<SaasDashboard>('/admin/saas/dashboard'),
        apiFetch<{ chapters: ReviewChapter[] }>('/admin/review-queue'),
      ]);
      setData(saasRes);
      setChapters(rqRes.chapters);

      if (saasRes.boards[0] && !newTextbook.board_id) {
        setNewTextbook((prev) => ({ ...prev, board_id: String(saasRes.boards[0].id) }));
      }
      if (saasRes.publishers[0] && !newTextbook.publisher_id) {
        setNewTextbook((prev) => ({ ...prev, publisher_id: String(saasRes.publishers[0].id) }));
      }
      const firstVersion = saasRes.textbooks[0]?.versions[0]?.id;
      if (firstVersion && !aiForm.textbook_version_id) {
        setAiForm((prev) => ({ ...prev, textbook_version_id: String(firstVersion) }));
      }
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Unable to load SaaS Admin data.', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user || user.role !== 'platform_admin') {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  if (!authLoading && (!user || user.role !== 'platform_admin')) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl">
          <img
            src="/images/ai-content-studio.jpg"
            alt="SaaS Administration Control Plane"
            className="h-60 w-full object-cover"
          />
          <div className="p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Super-Admin Control Plane
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
              School Tutoin SaaS Administration Panel
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Manage multi-tenant schools, seat quotas, platform users &amp; RBAC, pricing plans,
              Razorpay billing ledgers, boards/publishers/textbooks, AI content generation, and
              audit logs from one command center.
            </p>
            <button
              type="button"
              onClick={() => demoLogin('admin@schooltutoin.app')}
              className="btn-tactile mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-7 py-3.5 text-sm font-extrabold text-white shadow-lg hover:opacity-95"
            >
              <Cpu className="h-4 w-4" />
              Sign in as Platform Super-Admin
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Action handlers
  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/schools', { method: 'POST', body: JSON.stringify(newSchool) });
      setNewSchool({ name: '', city: 'Thrissur', plan_code: 'school_learning_plus', seat_quota: 200 });
      notify('New school tenant onboarded & annual seat license provisioned.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Failed to create school.', 'err');
    }
  };

  const handleToggleSchoolStatus = async (schoolId: number, nextStatus: string) => {
    await apiFetch(`/admin/saas/schools/${schoolId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    notify(`School tenant status updated to ${nextStatus.toUpperCase()}.`);
    await loadAll();
  };

  const handleSaveLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLicenseSchoolId) return;
    await apiFetch(`/admin/saas/schools/${editingLicenseSchoolId}/license`, {
      method: 'PATCH',
      body: JSON.stringify(licenseForm),
    });
    setEditingLicenseSchoolId(null);
    notify('School license quota and contract updated.');
    await loadAll();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/saas/users', { method: 'POST', body: JSON.stringify(newUser) });
      setNewUser({ name: '', email: '', password: 'Password123!', role: 'teacher', grade_level: '' });
      notify('Platform user account created.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not create user.', 'err');
    }
  };

  const handleUpdateUser = async (userId: number, patch: Record<string, unknown>) => {
    try {
      await apiFetch(`/admin/saas/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      notify('User permissions / status updated.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not update user.', 'err');
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/saas/plans', { method: 'POST', body: JSON.stringify(newPlan) });
      setNewPlan({
        code: '',
        name: '',
        audience: 'individual',
        billing_cycle: 'monthly',
        price_inr: 149,
        per_student_annual_inr: 0,
        includes_erp: false,
      });
      notify('New SaaS pricing plan published.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Failed to create plan.', 'err');
    }
  };

  const handleUpdatePlan = async (planId: number, patch: Record<string, unknown>) => {
    await apiFetch(`/admin/saas/plans/${planId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    notify('Pricing plan updated.');
    await loadAll();
  };

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/saas/boards', { method: 'POST', body: JSON.stringify(newBoard) });
    setNewBoard({ name: '', code: '', region: 'India' });
    notify('New education board added to curriculum catalog.');
    await loadAll();
  };

  const handleCreatePublisher = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/saas/publishers', { method: 'POST', body: JSON.stringify(newPublisher) });
    setNewPublisher({ name: '', code: '', license_type: 'open_licensed' });
    notify('Publisher added with license governance status.');
    await loadAll();
  };

  const handleCreateTextbook = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/saas/textbooks', {
      method: 'POST',
      body: JSON.stringify({
        ...newTextbook,
        board_id: Number(newTextbook.board_id),
        publisher_id: Number(newTextbook.publisher_id),
      }),
    });
    setNewTextbook((prev) => ({ ...prev, title: '' }));
    notify('Textbook + v1.0.0 created and ready for AI Chapter Generation.');
    await loadAll();
  };

  const handleRunAiJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await apiFetch<{ chapter: { title: string } }>('/admin/ai-jobs', {
        method: 'POST',
        body: JSON.stringify({
          ...aiForm,
          textbook_version_id: Number(aiForm.textbook_version_id),
        }),
      });
      notify(`AI Pipeline generated "${res.chapter.title}" — ready in Teacher Review Queue!`);
      setAiTab('review');
      await loadAll();
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveSpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpan) return;
    await apiFetch(`/admin/word-spans/${editingSpan.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ipa_phonetic: spanDraft.ipa_phonetic,
        meaning_en: spanDraft.meaning_en,
        translations: { ...editingSpan.translations, ml: spanDraft.ml, hi: spanDraft.hi },
        simple_example: spanDraft.simple_example,
      }),
    });
    setEditingSpan(null);
    notify(`Saved teacher correction for "${editingSpan.surface_word}".`);
    await loadAll();
  };

  const handlePublishChapter = async (chapterId: number) => {
    await apiFetch(`/admin/chapters/${chapterId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision: 'published', notes: 'Approved via SaaS Admin Panel.' }),
    });
    notify('Chapter approved & published to authorized students and schools!');
    await loadAll();
  };

  const pendingReviewCount = chapters.filter((c) => c.review_status !== 'published').length;

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Executive Overview', icon: BarChart3 },
    { id: 'schools', label: 'Tenant Schools', icon: Building2, badge: data?.metrics.schools_total },
    { id: 'users', label: 'Users & RBAC', icon: Users, badge: data?.metrics.users_total },
    { id: 'plans', label: 'Plans & Pricing', icon: CreditCard },
    { id: 'billing', label: 'Subscriptions & Payments', icon: Receipt },
    { id: 'catalog', label: 'Boards & Textbooks', icon: Library },
    { id: 'ai_studio', label: 'AI Studio & Review', icon: Wand2, badge: pendingReviewCount },
    { id: 'audit', label: 'Security & Audit Logs', icon: Activity },
  ];

  const allVersions = (data?.textbooks ?? []).flatMap((tb) =>
    tb.versions.map((v) => ({
      id: v.id,
      label: `${tb.title} (${tb.board?.name ?? ''} • v${v.version_number})`,
    }))
  );

  const filteredSchools = (data?.schools ?? []).filter((s) => {
    const matchText =
      s.name.toLowerCase().includes(schoolSearch.toLowerCase()) ||
      s.code.toLowerCase().includes(schoolSearch.toLowerCase()) ||
      s.city.toLowerCase().includes(schoolSearch.toLowerCase());
    const matchStatus = schoolStatusFilter === 'all' || s.status === schoolStatusFilter;
    return matchText && matchStatus;
  });

  const filteredUsers = (data?.users ?? []).filter((u) => {
    const matchText =
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());
    const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    return matchText && matchRole;
  });

  const filteredAudits = (data?.audit_logs ?? []).filter((a) =>
    a.action.toLowerCase().includes(auditFilter.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* PERSISTENT LEFT SAAS ADMIN SIDEBAR */}
        <aside className="lg:col-span-3 xl:col-span-2.5">
          <div className="sticky top-20 overflow-hidden rounded-[1.75rem] border border-slate-800 bg-slate-950 text-white shadow-xl">
            <div className="relative h-28 overflow-hidden">
              <img
                src="/images/ai-content-studio.jpg"
                alt="SaaS Control Plane"
                className="h-full w-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Super-Admin Console
                </div>
                <div className="text-sm font-extrabold">School Tutoin SaaS</div>
              </div>
            </div>

            <nav className="space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs font-extrabold transition ${
                      active
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          active ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {data && (
              <div className="border-t border-white/10 bg-white/5 p-4 text-xs">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Monthly Recurring Revenue
                </div>
                <div className="mt-0.5 text-xl font-extrabold text-emerald-400">
                  ₹{data.metrics.mrr_inr.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-slate-400">
                  ARR: ₹{data.metrics.arr_inr.toLocaleString('en-IN')}/yr
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* MAIN SAAS ADMIN CONTENT AREA */}
        <div className="space-y-6 lg:col-span-9">
          {banner && (
            <div
              className={`animate-pop-in flex items-center justify-between gap-3 rounded-2xl border-2 px-5 py-3.5 text-sm font-bold ${
                banner.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              <span className="flex items-center gap-2">
                {banner.type === 'ok' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-rose-600" />
                )}
                {banner.text}
              </span>
              <button type="button" onClick={() => setBanner(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading || !data ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-14 text-center text-sm text-slate-500">
              Loading SaaS Administration Control Plane...
            </div>
          ) : (
            <>
              {/* 1. EXECUTIVE OVERVIEW */}
              {section === 'overview' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      {
                        label: 'Gross MRR',
                        value: `₹${data.metrics.mrr_inr.toLocaleString('en-IN')}`,
                        sub: `ARR ₹${data.metrics.arr_inr.toLocaleString('en-IN')}`,
                        tone: 'from-indigo-600 to-violet-600 text-white',
                      },
                      {
                        label: 'Active School Tenants',
                        value: `${data.metrics.schools_active} / ${data.metrics.schools_total}`,
                        sub: `${data.metrics.active_school_seats} / ${data.metrics.total_seat_quota} seats`,
                        tone: 'from-emerald-600 to-teal-600 text-white',
                      },
                      {
                        label: 'Platform Users',
                        value: String(data.metrics.users_total),
                        sub: `${data.metrics.students_total} students • ${data.metrics.parents_total} parents`,
                        tone: 'from-slate-900 to-slate-800 text-white',
                      },
                      {
                        label: 'Content Pipeline',
                        value: `${data.metrics.chapters_published} Live`,
                        sub: `${data.metrics.chapters_pending_review} awaiting teacher review`,
                        tone: 'from-amber-500 to-orange-500 text-slate-950',
                      },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className={`rounded-3xl bg-gradient-to-br ${card.tone} p-5 shadow-md`}
                      >
                        <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                          {card.label}
                        </div>
                        <div className="mt-2 text-3xl font-extrabold">{card.value}</div>
                        <div className="mt-1 text-xs font-semibold opacity-85">{card.sub}</div>
                      </div>
                    ))}
                  </div>

                  {/* Revenue Mix + Seat & Content Rings */}
                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
                      <h2 className="text-base font-extrabold text-slate-900">
                        Hybrid Revenue Mix (B2B Schools vs B2C Families)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Recognized monthly gross revenue across school annual contracts and direct
                        parent plans.
                      </p>

                      {(() => {
                        const total = Math.max(1, data.metrics.mrr_inr);
                        const schoolPct = Math.round((data.metrics.school_mrr_inr / total) * 100);
                        const indPct = 100 - schoolPct;
                        return (
                          <div className="mt-5 space-y-4">
                            <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="bg-emerald-500 transition-all"
                                style={{ width: `${schoolPct}%` }}
                              />
                              <div
                                className="bg-indigo-600 transition-all"
                                style={{ width: `${indPct}%` }}
                              />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                                <div className="text-xs font-extrabold text-emerald-800">
                                  B2B School Licenses ({schoolPct}%)
                                </div>
                                <div className="mt-1 text-2xl font-extrabold text-emerald-950">
                                  ₹{data.metrics.school_mrr_inr.toLocaleString('en-IN')}/mo
                                </div>
                              </div>
                              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
                                <div className="text-xs font-extrabold text-indigo-800">
                                  B2C Individual Plans ({indPct}%)
                                </div>
                                <div className="mt-1 text-2xl font-extrabold text-indigo-950">
                                  ₹{data.metrics.individual_mrr_inr.toLocaleString('en-IN')}/mo
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="flex flex-wrap items-center justify-around gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
                      <ProgressRing
                        value={
                          data.metrics.total_seat_quota > 0
                            ? Math.round(
                                (data.metrics.active_school_seats / data.metrics.total_seat_quota) *
                                  100
                              )
                            : 0
                        }
                        size={106}
                        strokeWidth={9}
                        colorClass="stroke-emerald-500"
                        sublabel="Seat Usage"
                      />
                      <ProgressRing
                        value={
                          data.metrics.chapters_published + data.metrics.chapters_pending_review > 0
                            ? Math.round(
                                (data.metrics.chapters_published /
                                  (data.metrics.chapters_published +
                                    data.metrics.chapters_pending_review)) *
                                  100
                              )
                            : 0
                        }
                        size={106}
                        strokeWidth={9}
                        colorClass="stroke-indigo-600"
                        sublabel="Published"
                      />
                    </div>
                  </div>

                  {/* Quick Jump Cards */}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => setSection('schools')}
                      className="btn-tactile rounded-3xl border border-slate-200 bg-white p-5 text-left hover:border-emerald-300 hover:shadow-md"
                    >
                      <Building2 className="h-6 w-6 text-emerald-600" />
                      <div className="mt-3 text-sm font-extrabold text-slate-900">
                        Manage School Tenants
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Approve pilots, adjust seat quotas, suspend or renew contracts.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('users')}
                      className="btn-tactile rounded-3xl border border-slate-200 bg-white p-5 text-left hover:border-indigo-300 hover:shadow-md"
                    >
                      <Users className="h-6 w-6 text-indigo-600" />
                      <div className="mt-3 text-sm font-extrabold text-slate-900">
                        Users &amp; RBAC Directory
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Provision teachers, school admins, reviewers, and toggle account status.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSection('ai_studio');
                        setAiTab('review');
                      }}
                      className="btn-tactile rounded-3xl border border-slate-200 bg-white p-5 text-left hover:border-amber-300 hover:shadow-md"
                    >
                      <ClipboardCheck className="h-6 w-6 text-amber-600" />
                      <div className="mt-3 text-sm font-extrabold text-slate-900">
                        Teacher Review Queue ({pendingReviewCount})
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Verify AI word spans, Malayalam translations, and publish chapters live.
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* 2. TENANT SCHOOLS & LICENSE MANAGEMENT */}
              {section === 'schools' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search schools by name, code, or city..."
                        value={schoolSearch}
                        onChange={(e) => setSchoolSearch(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-xs font-semibold"
                      />
                    </div>
                    <div className="flex gap-1.5">
                      {['all', 'active', 'pilot', 'suspended'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setSchoolStatusFilter(st)}
                          className={`rounded-xl px-3.5 py-2 text-xs font-extrabold capitalize ${
                            schoolStatusFilter === st
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Inline License Editor Drawer */}
                  {editingLicenseSchoolId && (
                    <form
                      onSubmit={handleSaveLicense}
                      className="animate-pop-in rounded-3xl border-2 border-indigo-400 bg-indigo-50/70 p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-extrabold text-indigo-950">
                          Update School Contract &amp; Seat Quota (School #{editingLicenseSchoolId})
                        </h3>
                        <button
                          type="button"
                          onClick={() => setEditingLicenseSchoolId(null)}
                          className="text-xs font-bold text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-4">
                        <select
                          value={licenseForm.plan_code}
                          onChange={(e) =>
                            setLicenseForm({ ...licenseForm, plan_code: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                        >
                          <option value="school_starter">School Starter</option>
                          <option value="school_learning_plus">School Learning Plus</option>
                          <option value="school_erp_complete">School ERP Complete</option>
                        </select>
                        <input
                          type="number"
                          min={10}
                          value={licenseForm.seat_quota}
                          onChange={(e) =>
                            setLicenseForm({ ...licenseForm, seat_quota: Number(e.target.value) })
                          }
                          placeholder="Seat Quota"
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                        />
                        <select
                          value={licenseForm.status}
                          onChange={(e) =>
                            setLicenseForm({ ...licenseForm, status: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                        >
                          <option value="active">Active</option>
                          <option value="pilot">Pilot</option>
                          <option value="suspended">Suspended</option>
                          <option value="expired">Expired</option>
                        </select>
                        <button
                          type="submit"
                          className="btn-tactile rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white"
                        >
                          Save License Changes
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-7">
                      {filteredSchools.map((sc) => {
                        const lic = sc.licenses[0];
                        const pct =
                          lic && lic.seat_quota > 0
                            ? Math.min(100, Math.round((lic.seats_used / lic.seat_quota) * 100))
                            : 0;
                        return (
                          <div
                            key={sc.id}
                            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div className="flex items-center gap-4">
                                <ProgressRing
                                  value={pct}
                                  size={70}
                                  strokeWidth={7}
                                  colorClass="stroke-emerald-500"
                                  sublabel="Seats"
                                />
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] font-bold text-indigo-600">
                                      {sc.code}
                                    </span>
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                        sc.status === 'active'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : sc.status === 'pilot'
                                          ? 'bg-amber-100 text-amber-900'
                                          : 'bg-rose-100 text-rose-800'
                                      }`}
                                    >
                                      {sc.status}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-base font-extrabold text-slate-950">
                                    {sc.name}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {sc.city} • {sc.memberships_count} linked members
                                  </div>
                                </div>
                              </div>

                              {lic && (
                                <div className="text-right">
                                  <div className="text-xs font-extrabold text-indigo-700">
                                    {lic.plan?.name}
                                  </div>
                                  <div className="text-base font-extrabold text-slate-950">
                                    ₹{lic.contract_amount_inr.toLocaleString('en-IN')}/yr
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {lic.seats_used}/{lic.seat_quota} seats • ends{' '}
                                    {lic.ends_at.slice(0, 10)}
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingLicenseSchoolId(sc.id);
                                  setLicenseForm({
                                    plan_code: lic?.plan?.code || 'school_learning_plus',
                                    seat_quota: lic?.seat_quota || 200,
                                    status: lic?.status || 'active',
                                    extend_months: 12,
                                  });
                                }}
                                className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700 hover:bg-indigo-100"
                              >
                                Upgrade License / Quota
                              </button>
                              {sc.status !== 'active' ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleSchoolStatus(sc.id, 'active')}
                                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700"
                                >
                                  Activate Tenant
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleSchoolStatus(sc.id, 'suspended')}
                                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                                >
                                  Suspend Tenant
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form
                      onSubmit={handleCreateSchool}
                      className="h-fit rounded-3xl border-2 border-indigo-100 bg-white p-6 shadow-xs lg:col-span-5 space-y-3.5"
                    >
                      <h3 className="text-base font-extrabold text-slate-900">
                        Onboard New School Tenant
                      </h3>
                      <input
                        type="text"
                        required
                        placeholder="School Full Name"
                        value={newSchool.name}
                        onChange={(e) => setNewSchool({ ...newSchool, name: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        required
                        placeholder="City"
                        value={newSchool.city}
                        onChange={(e) => setNewSchool({ ...newSchool, city: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <select
                          value={newSchool.plan_code}
                          onChange={(e) =>
                            setNewSchool({ ...newSchool, plan_code: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        >
                          <option value="school_starter">Starter (₹50/yr)</option>
                          <option value="school_learning_plus">Learning Plus (₹220/yr)</option>
                          <option value="school_erp_complete">ERP Complete (₹450/yr)</option>
                        </select>
                        <input
                          type="number"
                          min={10}
                          value={newSchool.seat_quota}
                          onChange={(e) =>
                            setNewSchool({ ...newSchool, seat_quota: Number(e.target.value) })
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        />
                      </div>
                      <div className="rounded-2xl bg-indigo-50 px-4 py-3">
                        <div className="text-[11px] font-bold text-indigo-700">
                          Annual Contract Estimate
                        </div>
                        <div className="text-xl font-extrabold text-indigo-950">
                          ₹
                          {(
                            (PLAN_RATES[newSchool.plan_code] ?? 220) * newSchool.seat_quota
                          ).toLocaleString('en-IN')}
                          /yr
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="btn-tactile w-full rounded-2xl bg-emerald-600 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
                      >
                        Provision School &amp; License
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* 3. USERS & RBAC DIRECTORY */}
              {section === 'users' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-8 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Search users by name or email..."
                            value={userSearch}
                            onChange={(e) => setUserSearch(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs"
                          />
                        </div>
                        <select
                          value={userRoleFilter}
                          onChange={(e) => setUserRoleFilter(e.target.value)}
                          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                        >
                          <option value="all">All Roles</option>
                          <option value="platform_admin">Platform Admin</option>
                          <option value="school_admin">School Admin</option>
                          <option value="teacher">Teacher</option>
                          <option value="parent">Parent</option>
                          <option value="student">Student</option>
                        </select>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 text-slate-400">
                            <tr>
                              <th className="py-2">User</th>
                              <th className="py-2">Role (RBAC)</th>
                              <th className="py-2">Status</th>
                              <th className="py-2 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredUsers.map((u) => (
                              <tr key={u.id}>
                                <td className="py-3">
                                  <div className="font-extrabold text-slate-900">{u.name}</div>
                                  <div className="text-slate-500">{u.email}</div>
                                </td>
                                <td className="py-3">
                                  <select
                                    value={u.role}
                                    onChange={(e) =>
                                      handleUpdateUser(u.id, { role: e.target.value })
                                    }
                                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold"
                                  >
                                    <option value="platform_admin">platform_admin</option>
                                    <option value="school_admin">school_admin</option>
                                    <option value="teacher">teacher</option>
                                    <option value="parent">parent</option>
                                    <option value="student">student</option>
                                  </select>
                                </td>
                                <td className="py-3">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                      u.is_active
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {u.is_active ? 'ACTIVE' : 'SUSPENDED'}
                                  </span>
                                </td>
                                <td className="py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateUser(u.id, { is_active: !u.is_active })
                                    }
                                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                                  >
                                    {u.is_active ? 'Suspend' : 'Reactivate'}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <form
                      onSubmit={handleCreateUser}
                      className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-5 w-5 text-indigo-600" />
                        <h3 className="text-base font-extrabold text-slate-900">
                          Create Staff / User
                        </h3>
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Full Name"
                        value={newUser.name}
                        onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <input
                        type="email"
                        required
                        placeholder="Email Address"
                        value={newUser.email}
                        onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <select
                        value={newUser.role}
                        onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      >
                        <option value="teacher">Teacher / Content Reviewer</option>
                        <option value="school_admin">School Admin</option>
                        <option value="platform_admin">Platform Super-Admin</option>
                        <option value="parent">Parent</option>
                        <option value="student">Student</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Password (default Password123!)"
                        value={newUser.password}
                        onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                      />
                      <button
                        type="submit"
                        className="btn-tactile w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700"
                      >
                        Create Account
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* 4. PLANS & PRICING MANAGER */}
              {section === 'plans' && (
                <div className="grid gap-6 lg:grid-cols-12 animate-pop-in">
                  <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
                    {data.plans.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-indigo-700">
                            {p.audience} • {p.billing_cycle}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdatePlan(p.id, { is_active: !p.is_active })}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              p.is_active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {p.is_active ? 'LIVE' : 'HIDDEN'}
                          </button>
                        </div>
                        <div className="mt-2 text-lg font-extrabold text-slate-950">{p.name}</div>
                        <div className="font-mono text-[11px] text-slate-400">{p.code}</div>

                        <div className="mt-4 flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-500">₹</span>
                          <input
                            type="number"
                            defaultValue={p.price_inr}
                            onBlur={(e) => {
                              const val = Number(e.target.value);
                              if (val !== p.price_inr) handleUpdatePlan(p.id, { price_inr: val });
                            }}
                            className="w-28 rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-extrabold"
                          />
                          <span className="text-xs text-slate-500">
                            {p.audience === 'school'
                              ? `(₹${p.per_student_annual_inr ?? 0}/student)`
                              : `/${p.billing_cycle}`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleCreatePlan}
                    className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4 space-y-3"
                  >
                    <h3 className="text-base font-extrabold text-slate-900">Create New SaaS Plan</h3>
                    <input
                      type="text"
                      required
                      placeholder="Plan Code (e.g. student_pro_quarterly)"
                      value={newPlan.code}
                      onChange={(e) => setNewPlan({ ...newPlan, code: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Display Name"
                      value={newPlan.name}
                      onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newPlan.audience}
                        onChange={(e) =>
                          setNewPlan({
                            ...newPlan,
                            audience: e.target.value as 'individual' | 'school',
                          })
                        }
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      >
                        <option value="individual">Individual</option>
                        <option value="school">School</option>
                      </select>
                      <select
                        value={newPlan.billing_cycle}
                        onChange={(e) =>
                          setNewPlan({
                            ...newPlan,
                            billing_cycle: e.target.value as 'monthly' | 'annual',
                          })
                        }
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      >
                        <option value="monthly">Monthly</option>
                        <option value="annual">Annual</option>
                      </select>
                    </div>
                    <input
                      type="number"
                      min={0}
                      placeholder="Price (INR)"
                      value={newPlan.price_inr}
                      onChange={(e) =>
                        setNewPlan({ ...newPlan, price_inr: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                    />
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={newPlan.includes_erp}
                        onChange={(e) => setNewPlan({ ...newPlan, includes_erp: e.target.checked })}
                      />
                      Includes School ERP Modules
                    </label>
                    <button
                      type="submit"
                      className="btn-tactile w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-extrabold text-white"
                    >
                      Publish Plan
                    </button>
                  </form>
                </div>
              )}

              {/* 5. BILLING, SUBSCRIPTIONS & PAYMENTS LEDGER */}
              {section === 'billing' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="text-base font-extrabold text-slate-900">
                      Active Individual Subscriptions ({data.subscriptions.length})
                    </h2>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-400">
                          <tr>
                            <th className="py-2">Student</th>
                            <th className="py-2">Payer</th>
                            <th className="py-2">Plan</th>
                            <th className="py-2">Status</th>
                            <th className="py-2">Expires</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.subscriptions.map((s) => (
                            <tr key={s.id}>
                              <td className="py-3 font-bold text-slate-900">
                                {s.student?.name} ({s.student?.grade_level})
                              </td>
                              <td className="py-3 text-slate-600">{s.payer?.email}</td>
                              <td className="py-3 font-bold text-indigo-700">
                                {s.plan?.name} (₹{s.plan?.price_inr})
                              </td>
                              <td className="py-3">
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-800">
                                  {s.status}
                                </span>
                              </td>
                              <td className="py-3 font-mono text-slate-500">
                                {s.ends_at.slice(0, 10)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-extrabold text-slate-900">
                        Payment Transactions Ledger
                      </h2>
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                        Total Collected: ₹{data.metrics.payments_collected_inr.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-400">
                          <tr>
                            <th className="py-2">Receipt</th>
                            <th className="py-2">Customer</th>
                            <th className="py-2">Razorpay Order</th>
                            <th className="py-2">Amount</th>
                            <th className="py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.payments.map((pay) => (
                            <tr key={pay.id}>
                              <td className="py-3 font-mono font-bold text-slate-800">
                                {pay.receipt_no}
                              </td>
                              <td className="py-3 text-slate-700">{pay.user?.email}</td>
                              <td className="py-3 font-mono text-slate-400">
                                {pay.razorpay_order_id || '—'}
                              </td>
                              <td className="py-3 font-extrabold text-slate-950">
                                ₹{pay.amount_inr.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                    pay.status === 'paid'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {pay.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 6. CURRICULUM, BOARDS & PUBLISHERS MANAGER */}
              {section === 'catalog' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="grid gap-5 md:grid-cols-3">
                    {/* Add Board */}
                    <form
                      onSubmit={handleCreateBoard}
                      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
                    >
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Education Boards ({data.boards.length})
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {data.boards.map((b) => (
                          <span
                            key={b.id}
                            className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-800"
                          >
                            {b.name} ({b.textbooks_count})
                          </span>
                        ))}
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="New Board Name (e.g. ICSE)"
                        value={newBoard.name}
                        onChange={(e) => setNewBoard({ ...newBoard, name: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Code (e.g. ICSE_CISCE)"
                        value={newBoard.code}
                        onChange={(e) => setNewBoard({ ...newBoard, code: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                      />
                      <button
                        type="submit"
                        className="btn-tactile w-full rounded-xl bg-slate-900 py-2 text-xs font-extrabold text-white"
                      >
                        Add Board
                      </button>
                    </form>

                    {/* Add Publisher */}
                    <form
                      onSubmit={handleCreatePublisher}
                      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
                    >
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Publishers &amp; Licenses ({data.publishers.length})
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {data.publishers.map((p) => (
                          <span
                            key={p.id}
                            className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"
                          >
                            {p.name} • {p.license_type}
                          </span>
                        ))}
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Publisher Name"
                        value={newPublisher.name}
                        onChange={(e) => setNewPublisher({ ...newPublisher, name: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Code"
                          value={newPublisher.code}
                          onChange={(e) =>
                            setNewPublisher({ ...newPublisher, code: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                        />
                        <select
                          value={newPublisher.license_type}
                          onChange={(e) =>
                            setNewPublisher({ ...newPublisher, license_type: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 px-2 py-2 text-xs font-bold"
                        >
                          <option value="open_licensed">Open Licensed</option>
                          <option value="publisher_licensed">Publisher Licensed</option>
                          <option value="original">Original Content</option>
                          <option value="school_provided">School Provided</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="btn-tactile w-full rounded-xl bg-slate-900 py-2 text-xs font-extrabold text-white"
                      >
                        Add Publisher
                      </button>
                    </form>

                    {/* Add Textbook */}
                    <form
                      onSubmit={handleCreateTextbook}
                      className="rounded-3xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs space-y-2.5"
                    >
                      <h3 className="text-sm font-extrabold text-indigo-950">
                        Create New Textbook
                      </h3>
                      <input
                        type="text"
                        required
                        placeholder="Textbook Title"
                        value={newTextbook.title}
                        onChange={(e) => setNewTextbook({ ...newTextbook, title: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={newTextbook.board_id}
                          onChange={(e) =>
                            setNewTextbook({ ...newTextbook, board_id: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold"
                        >
                          {data.boards.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={newTextbook.publisher_id}
                          onChange={(e) =>
                            setNewTextbook({ ...newTextbook, publisher_id: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold"
                        >
                          {data.publishers.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Class (e.g. Class 5)"
                          value={newTextbook.grade_level}
                          onChange={(e) =>
                            setNewTextbook({ ...newTextbook, grade_level: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Subject"
                          value={newTextbook.subject}
                          onChange={(e) =>
                            setNewTextbook({ ...newTextbook, subject: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="btn-tactile w-full rounded-xl bg-indigo-600 py-2 text-xs font-extrabold text-white"
                      >
                        <Plus className="mr-1 inline h-3.5 w-3.5" />
                        Create Textbook (v1.0.0)
                      </button>
                    </form>
                  </div>

                  {/* Textbooks Directory */}
                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h3 className="text-base font-extrabold text-slate-900">
                      Curriculum Textbook Catalog ({data.textbooks.length})
                    </h3>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {data.textbooks.map((tb) => (
                        <div
                          key={tb.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                        >
                          <div className="text-[11px] font-extrabold text-indigo-600">
                            {tb.board?.name} • {tb.grade_level} • {tb.subject}
                          </div>
                          <div className="mt-1 text-sm font-extrabold text-slate-950">
                            {tb.title}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            Publisher: {tb.publisher?.name} ({tb.publisher?.license_type}) •{' '}
                            {tb.versions.length} version(s)
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 7. AI CONTENT STUDIO & TEACHER REVIEW WORKBENCH */}
              {section === 'ai_studio' && (
                <div className="space-y-5 animate-pop-in">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAiTab('generate')}
                      className={`btn-tactile rounded-2xl px-4 py-2.5 text-xs font-extrabold ${
                        aiTab === 'generate'
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      ✨ 1. AI Chapter Generator
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiTab('review')}
                      className={`btn-tactile rounded-2xl px-4 py-2.5 text-xs font-extrabold ${
                        aiTab === 'review'
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      ✅ 2. Teacher Review Queue ({pendingReviewCount} pending)
                    </button>
                  </div>

                  {aiTab === 'generate' ? (
                    <form
                      onSubmit={handleRunAiJob}
                      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
                    >
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_PRESETS.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() =>
                              setAiForm((prev) => ({
                                ...prev,
                                chapter_title: p.title,
                                raw_source_text: p.text,
                              }))
                            }
                            className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-800 hover:bg-indigo-100"
                          >
                            ✨ {p.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <select
                          value={aiForm.textbook_version_id}
                          onChange={(e) =>
                            setAiForm({ ...aiForm, textbook_version_id: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        >
                          {allVersions.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          placeholder="Chapter Title"
                          value={aiForm.chapter_title}
                          onChange={(e) => setAiForm({ ...aiForm, chapter_title: e.target.value })}
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
                        />
                        <select
                          value={aiForm.provider}
                          onChange={(e) => setAiForm({ ...aiForm, provider: e.target.value })}
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        >
                          <option value="demo">Built-in Structured Engine (Instant)</option>
                          <option value="gemini">Live Gemini API</option>
                        </select>
                      </div>

                      <textarea
                        rows={6}
                        required
                        value={aiForm.raw_source_text}
                        onChange={(e) => setAiForm({ ...aiForm, raw_source_text: e.target.value })}
                        className="w-full rounded-2xl border-2 border-slate-200 p-4 text-sm"
                      />

                      <button
                        type="submit"
                        disabled={generating}
                        className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-indigo-700"
                      >
                        <Sparkles className="h-4 w-4" />
                        {generating ? 'Generating...' : 'Run AI Pipeline → Queue for Review'}
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-4">
                      {editingSpan && (
                        <form
                          onSubmit={handleSaveSpan}
                          className="rounded-3xl border-2 border-indigo-400 bg-indigo-50 p-5 space-y-3"
                        >
                          <div className="flex justify-between">
                            <span className="text-sm font-extrabold text-indigo-950">
                              Refining &ldquo;{editingSpan.surface_word}&rdquo;
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingSpan(null)}
                              className="text-xs font-bold"
                            >
                              Cancel
                            </button>
                          </div>
                          <div className="grid gap-2.5 sm:grid-cols-4">
                            <input
                              type="text"
                              value={spanDraft.ipa_phonetic}
                              onChange={(e) =>
                                setSpanDraft({ ...spanDraft, ipa_phonetic: e.target.value })
                              }
                              placeholder="IPA"
                              className="rounded-xl border bg-white px-3 py-2 font-mono text-xs"
                            />
                            <input
                              type="text"
                              required
                              value={spanDraft.meaning_en}
                              onChange={(e) =>
                                setSpanDraft({ ...spanDraft, meaning_en: e.target.value })
                              }
                              placeholder="English Meaning"
                              className="rounded-xl border bg-white px-3 py-2 text-xs"
                            />
                            <input
                              type="text"
                              value={spanDraft.ml}
                              onChange={(e) => setSpanDraft({ ...spanDraft, ml: e.target.value })}
                              placeholder="Malayalam"
                              className="rounded-xl border bg-white px-3 py-2 text-xs font-bold"
                            />
                            <input
                              type="text"
                              value={spanDraft.hi}
                              onChange={(e) => setSpanDraft({ ...spanDraft, hi: e.target.value })}
                              placeholder="Hindi"
                              className="rounded-xl border bg-white px-3 py-2 text-xs font-bold"
                            />
                          </div>
                          <button
                            type="submit"
                            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white"
                          >
                            Save Correction
                          </button>
                        </form>
                      )}

                      {chapters.map((ch) => (
                        <div
                          key={ch.id}
                          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div>
                              <span
                                className={`rounded-full px-3 py-0.5 text-[10px] font-extrabold uppercase ${
                                  ch.review_status === 'published'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {ch.review_status}
                              </span>
                              <h3 className="mt-1 text-lg font-extrabold text-slate-950">
                                {ch.title}
                              </h3>
                            </div>
                            {ch.review_status !== 'published' ? (
                              <button
                                type="button"
                                onClick={() => handlePublishChapter(ch.id)}
                                className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white"
                              >
                                <Rocket className="h-3.5 w-3.5" />
                                Approve &amp; Publish
                              </button>
                            ) : (
                              <span className="text-xs font-extrabold text-emerald-700">
                                ✓ Live for Students
                              </span>
                            )}
                          </div>

                          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {ch.paragraphs.flatMap((p) =>
                              p.word_spans.slice(0, 6).map((ws) => (
                                <div
                                  key={ws.id}
                                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-sm font-extrabold text-slate-950">
                                      {ws.surface_word}
                                    </span>
                                    <div className="flex gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSpeakingSpanId(ws.id);
                                          speakText(ws.surface_word, 0.9);
                                          setTimeout(() => setSpeakingSpanId(null), 900);
                                        }}
                                        className="rounded-lg bg-white p-1.5 text-indigo-600 shadow-xs"
                                      >
                                        {speakingSpanId === ws.id ? (
                                          <SoundWave active color="bg-indigo-600" />
                                        ) : (
                                          <Volume2 className="h-3.5 w-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSpan(ws);
                                          setSpanDraft({
                                            ipa_phonetic: ws.ipa_phonetic || '',
                                            meaning_en: ws.meaning_en,
                                            ml: ws.translations?.ml || '',
                                            hi: ws.translations?.hi || '',
                                            simple_example: ws.simple_example || '',
                                          });
                                        }}
                                        className="rounded-lg bg-white p-1.5 text-slate-600 shadow-xs"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="mt-1 text-xs font-extrabold text-emerald-700">
                                    {ws.translations?.ml}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-slate-600">
                                    {ws.meaning_en}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 8. SECURITY & AUDIT LOGS */}
              {section === 'audit' && (
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 animate-pop-in">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Security &amp; Governance Audit Trail
                      </h2>
                      <p className="text-xs text-slate-500">
                        Immutable record of school onboarding, license updates, role changes,
                        billing events, and content approvals.
                      </p>
                    </div>
                    <input
                      type="text"
                      placeholder="Filter action (e.g. school, user, billing)..."
                      value={auditFilter}
                      onChange={(e) => setAuditFilter(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
                    />
                  </div>

                  <div className="divide-y divide-slate-100">
                    {filteredAudits.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                      >
                        <div>
                          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono font-bold text-indigo-700">
                            {log.action}
                          </span>
                          <span className="ml-2.5 font-semibold text-slate-800">
                            {log.actor?.name || 'System'}
                          </span>
                          {log.actor?.role && (
                            <span className="ml-1.5 text-slate-400">({log.actor.role})</span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {new Date(log.created_at).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
