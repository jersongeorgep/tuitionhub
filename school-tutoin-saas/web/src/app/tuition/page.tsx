'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Layers,
  Plus,
  Receipt,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { apiFetch, ApiError } from '@/lib/api';

interface TextbookChoice {
  id: number;
  title: string;
  subject: string;
  grade_level: string;
  board?: { id: number; name: string };
  publisher?: { id: number; name: string; license_type: string };
  chapters_count: number;
  is_selected: boolean;
}

interface CenterDashboard {
  school: { id: number; name: string; code: string; city: string; organization_type?: string };
  license: { seat_quota: number; seats_used: number; max_textbooks?: number; status: string } | null;
  metrics: {
    total_students: number;
    classrooms_count: number;
    seats_used: number;
    seat_quota: number;
  };
  classrooms: Array<{ id: number; name: string; grade_level: string; enrollments_count: number }>;
}

interface EnrolledChild {
  enrollment_id: number;
  roll_number: string;
  classroom: { id: number; name: string };
  student: { id: number; name: string; email: string; grade_level: string };
  entitlement: { source: string; plan_name: string; has_paid_access: boolean } | null;
}

export default function TuitionCenterPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const { formatMoney } = useCurrency();
  const [tab, setTab] = useState<'textbooks' | 'children' | 'batches'>('textbooks');
  const [dash, setDash] = useState<CenterDashboard | null>(null);
  const [textbooks, setTextbooks] = useState<TextbookChoice[]>([]);
  const [selectedCount, setSelectedCount] = useState(0);
  const [maxTextbooks, setMaxTextbooks] = useState(6);
  const [students, setStudents] = useState<EnrolledChild[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const [childForm, setChildForm] = useState({
    child_name: '',
    child_email: '',
    parent_name: '',
    parent_email: '',
    classroom_id: '',
    subscription_fee_qar: 180,
  });
  const [batchForm, setBatchForm] = useState({
    name: '',
    grade_level: 'Year 4',
    section: 'E2',
  });

  const activeCenterId =
    user?.memberships?.[0]?.school_id ?? (user?.role === 'platform_admin' ? 4 : null);

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadCenter = async (schoolId: number) => {
    setLoading(true);
    try {
      const [dRes, tbRes, stRes] = await Promise.all([
        apiFetch<CenterDashboard>(`/schools/${schoolId}/dashboard`),
        apiFetch<{
          selected_count: number;
          max_textbooks: number;
          textbooks: TextbookChoice[];
        }>(`/schools/${schoolId}/textbooks`),
        apiFetch<{ students: EnrolledChild[] }>(`/schools/${schoolId}/students`),
      ]);
      setDash(dRes);
      setTextbooks(tbRes.textbooks);
      setSelectedCount(tbRes.selected_count);
      setMaxTextbooks(tbRes.max_textbooks);
      setStudents(stRes.students);
      if (dRes.classrooms[0] && !childForm.classroom_id) {
        setChildForm((prev) => ({ ...prev, classroom_id: String(dRes.classrooms[0].id) }));
      }
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Unable to load Tuition Center data.', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user || !activeCenterId) {
      setLoading(false);
      return;
    }
    loadCenter(activeCenterId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, activeCenterId]);

  const handleToggleTextbook = async (tb: TextbookChoice) => {
    if (!activeCenterId) return;
    try {
      const res = await apiFetch<{
        selected_count: number;
        max_textbooks: number;
        textbooks: TextbookChoice[];
      }>(`/schools/${activeCenterId}/textbooks/toggle`, {
        method: 'POST',
        body: JSON.stringify({ textbook_id: tb.id, selected: !tb.is_selected }),
      });
      setTextbooks(res.textbooks);
      setSelectedCount(res.selected_count);
      setMaxTextbooks(res.max_textbooks);
      notify(
        !tb.is_selected
          ? `Added "${tb.title}" (${tb.publisher?.name}) to your Tuition Center syllabus!`
          : `Removed "${tb.title}" from your Tuition Center syllabus.`
      );
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Unable to update textbook selection.', 'err');
    }
  };

  const handleSubscribeChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCenterId || !childForm.classroom_id) return;
    try {
      const res = await apiFetch<{
        child: { name: string };
        invoice?: { receipt_no: string };
      }>(`/schools/${activeCenterId}/tuition/subscribe-child`, {
        method: 'POST',
        body: JSON.stringify({
          ...childForm,
          classroom_id: Number(childForm.classroom_id),
          subscription_fee_qar: Number(childForm.subscription_fee_qar),
        }),
      });
      notify(
        `🎉 ${res.child.name} subscribed through ${dash?.school.name}! Receipt: ${res.invoice?.receipt_no || 'Active Seat'}`
      );
      setChildForm((prev) => ({
        ...prev,
        child_name: '',
        child_email: '',
        parent_name: '',
        parent_email: '',
      }));
      await loadCenter(activeCenterId);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Enrollment failed.', 'err');
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCenterId) return;
    await apiFetch(`/schools/${activeCenterId}/classrooms`, {
      method: 'POST',
      body: JSON.stringify(batchForm),
    });
    setBatchForm({ name: '', grade_level: 'Year 4', section: 'E2' });
    notify('New tuition batch created!');
    await loadCenter(activeCenterId);
  };

  if (
    !authLoading &&
    (!user || !['school_admin', 'teacher', 'platform_admin'].includes(user.role))
  ) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl">
          <img
            src="/images/school-campus-dashboard.jpg"
            alt="Tuition Center Management"
            className="h-56 w-full object-cover"
          />
          <div className="p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
              <GraduationCap className="h-3.5 w-3.5" />
              Tuition Center Management Portal
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
              Multi-Publisher Textbook Selection &amp; Child Subscriptions
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Sign in as <strong>Doha Smart Tuition Center</strong> to select required textbooks
              from multiple publishers per subscription, manage evening/weekend batches, and enroll
              children with instant subscription passes!
            </p>
            <button
              type="button"
              onClick={() => demoLogin('tuition@dohasmart.qa')}
              className="btn-tactile mt-6 inline-flex items-center gap-2 rounded-full bg-indigo-600 px-7 py-3 text-sm font-extrabold text-white shadow-md hover:bg-indigo-700"
            >
              <Sparkles className="h-4 w-4" />
              Enter as Doha Smart Tuition Center
            </button>
          </div>
        </div>
      </div>
    );
  }

  const subjects = Array.from(new Set(textbooks.map((t) => t.subject)));
  const visibleTextbooks =
    subjectFilter === 'all' ? textbooks : textbooks.filter((t) => t.subject === subjectFilter);

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8 space-y-6">
      {toast && (
        <div
          className={`fixed bottom-20 right-6 z-50 rounded-2xl px-5 py-3 text-xs font-extrabold text-white shadow-2xl md:bottom-6 ${
            toast.type === 'ok' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Top Tuition Center Command Banner */}
      <div className="overflow-hidden rounded-[2rem] bg-gradient-to-r from-slate-950 via-indigo-950 to-amber-900 p-6 text-white shadow-xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-extrabold text-amber-300">
              <Building2 className="h-3.5 w-3.5" />
              Tuition Center Management • {dash?.school.code}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              {dash?.school.name || 'Tuition Center Hub'}
            </h1>
            <p className="mt-1 text-xs text-indigo-200">
              Pick exact multi-publisher textbooks per your subscription quota &amp; activate child
              subscriptions directly through your tuition center.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
              <div className="text-xl font-extrabold text-amber-300">
                {selectedCount} / {maxTextbooks}
              </div>
              <div className="text-[10px] font-bold text-indigo-100">Textbooks Used</div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
              <div className="text-xl font-extrabold text-emerald-300">
                {dash?.metrics.seats_used ?? 0} / {dash?.metrics.seat_quota ?? 0}
              </div>
              <div className="text-[10px] font-bold text-indigo-100">Child Seats</div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
              <div className="text-xl font-extrabold text-sky-300">
                {dash?.metrics.classrooms_count ?? 0}
              </div>
              <div className="text-[10px] font-bold text-indigo-100">Active Batches</div>
            </div>
          </div>
        </div>

        {/* Navigation Pills */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-white/15 pt-4">
          {(
            [
              ['textbooks', `Select Multi-Publisher Textbooks (${selectedCount}/${maxTextbooks})`, BookOpen],
              ['children', `Children Subscriptions (${students.length})`, UserPlus],
              ['batches', `Tuition Batches (${dash?.classrooms.length ?? 0})`, Layers],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition ${
                tab === id
                  ? 'bg-white text-slate-950 shadow-md'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading Tuition Center workspace...
        </div>
      ) : (
        <>
          {/* TAB 1: MULTI-PUBLISHER TEXTBOOK PICKER PER SUBSCRIPTION */}
          {tab === 'textbooks' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    School / Tuition Center Multi-Publisher Textbook Picker
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choose multiple publishers for the same subject as required by your tuition
                    students (quota: <strong>{selectedCount}</strong> of{' '}
                    <strong>{maxTextbooks}</strong> textbooks).
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSubjectFilter('all')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                      subjectFilter === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    All Subjects
                  </button>
                  {subjects.map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSubjectFilter(sub)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                        subjectFilter === sub
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {visibleTextbooks.map((tb) => (
                  <div
                    key={tb.id}
                    className={`flex flex-col justify-between rounded-3xl border-2 bg-white p-5 shadow-xs transition ${
                      tb.is_selected ? 'border-emerald-400 bg-emerald-50/20' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold">
                        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-indigo-800">
                          {tb.subject} • {tb.grade_level}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">
                          {tb.chapters_count} Chapters
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-base font-extrabold text-slate-900">{tb.title}</h3>
                      <div className="mt-1 text-xs font-semibold text-slate-600">
                        Syllabus: {tb.board?.name}
                      </div>
                      <div className="text-xs font-bold text-indigo-700">
                        Publisher: {tb.publisher?.name}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleTextbook(tb)}
                      className={`btn-tactile mt-5 flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-extrabold transition ${
                        tb.is_selected
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-900 text-white hover:bg-indigo-600'
                      }`}
                    >
                      {tb.is_selected ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" /> Selected for Center (Click to Remove)
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" /> Select Textbook
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: SUBSCRIBE CHILDREN THROUGH TUITION CENTER */}
          {tab === 'children' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSubscribeChild}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 lg:col-span-5"
              >
                <div className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-indigo-600" />
                  <h2 className="text-base font-extrabold text-slate-900">
                    Subscribe Child Through Tuition Center
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Enrolls the child into your batch, allocates an active digital textbook seat from
                  your Tuition Center license, links the parent, and issues a paid subscription
                  receipt!
                </p>

                <div className="space-y-3 text-xs">
                  <select
                    required
                    value={childForm.classroom_id}
                    onChange={(e) => setChildForm({ ...childForm, classroom_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-bold"
                  >
                    {dash?.classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.grade_level})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Child Full Name"
                    value={childForm.child_name}
                    onChange={(e) => setChildForm({ ...childForm, child_name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Child Login Email"
                    value={childForm.child_email}
                    onChange={(e) => setChildForm({ ...childForm, child_email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5"
                  />
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Parent Name (optional)"
                      value={childForm.parent_name}
                      onChange={(e) => setChildForm({ ...childForm, parent_name: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5"
                    />
                    <input
                      type="email"
                      placeholder="Parent Email (optional)"
                      value={childForm.parent_email}
                      onChange={(e) => setChildForm({ ...childForm, parent_email: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-600">
                      Tuition Center Child Subscription Fee (QAR base)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={childForm.subscription_fee_qar}
                      onChange={(e) =>
                        setChildForm({
                          ...childForm,
                          subscription_fee_qar: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-bold"
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-tactile flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3 text-xs font-extrabold text-white shadow-md hover:bg-indigo-700"
                  >
                    <Receipt className="h-4 w-4" />
                    Enroll &amp; Activate Child Subscription ({formatMoney(childForm.subscription_fee_qar)})
                  </button>
                </div>
              </form>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900">
                    Active Tuition Center Subscribed Children ({students.length})
                  </h2>
                  <Users className="h-4 w-4 text-slate-400" />
                </div>
                {students.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No children subscribed yet. Use the form on the left to enroll your first tuition
                    student!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {students.map((st) => (
                      <div
                        key={st.enrollment_id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs"
                      >
                        <div>
                          <div className="font-extrabold text-slate-900">{st.student.name}</div>
                          <div className="text-slate-500">
                            {st.student.email} • {st.classroom.name}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 font-extrabold text-emerald-800">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {st.entitlement?.plan_name || 'Center Subscription Active'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: TUITION BATCHES */}
          {tab === 'batches' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleCreateBatch}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3 text-xs lg:col-span-5"
              >
                <h2 className="text-base font-extrabold text-slate-900">Create New Tuition Batch</h2>
                <input
                  type="text"
                  required
                  placeholder="Batch Name (e.g. Evening Grade 6 Math)"
                  value={batchForm.name}
                  onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Class (e.g. Year 4)"
                    value={batchForm.grade_level}
                    onChange={(e) => setBatchForm({ ...batchForm, grade_level: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2.5"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Section / Slot"
                    value={batchForm.section}
                    onChange={(e) => setBatchForm({ ...batchForm, section: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2.5"
                  />
                </div>
                <button
                  type="submit"
                  className="btn-tactile w-full rounded-2xl bg-slate-900 py-3 text-xs font-extrabold text-white hover:bg-indigo-600"
                >
                  + Add Batch
                </button>
              </form>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                {dash?.classrooms.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold text-indigo-800">
                      {c.grade_level}
                    </span>
                    <h3 className="mt-2 text-base font-extrabold text-slate-900">{c.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {c.enrollments_count} enrolled student(s)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
