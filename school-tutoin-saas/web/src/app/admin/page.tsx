'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Rocket,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import type { WordSpan } from '@/lib/types';

interface AdminOverview {
  kpis: {
    schools_count: number;
    students_count: number;
    active_individual_subs: number;
    active_school_seats: number;
    estimated_mrr_inr: number;
    chapters_published: number;
    chapters_in_review: number;
  };
  textbook_versions: Array<{ id: number; label: string; status: string }>;
  schools: Array<{
    id: number;
    name: string;
    code: string;
    city: string;
    status: string;
    licenses: Array<{ seat_quota: number; seats_used: number; contract_amount_inr: number; plan?: { name: string } }>;
  }>;
}

interface ReviewChapter {
  id: number;
  title: string;
  review_status: string;
  ai_model_used: string | null;
  source_reference: string | null;
  is_free_preview: boolean;
  textbook_version?: { textbook?: { title: string; grade_level: string } };
  paragraphs: Array<{ id: number; body_text: string; word_spans: WordSpan[] }>;
  questions: Array<{ id: number; prompt: string; correct_answer: string }>;
}

const SAMPLE_UPLOAD_TEXT = `A curious girl walked along the quiet river bank every morning to observe blooming lotus flowers and dragonflies.

Warm sunlight gave the green plants energy to grow healthy leaves and release fresh oxygen into the peaceful garden.`;

export default function AdminContentStudioPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const [tab, setTab] = useState<'ai_pipeline' | 'review_queue' | 'schools'>('ai_pipeline');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [chapters, setChapters] = useState<ReviewChapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // AI Pipeline Form
  const [aiForm, setAiForm] = useState({
    textbook_version_id: '',
    chapter_title: 'Morning Walk Along the River Bank',
    source_filename: 'kerala-class4-unit3.pdf',
    target_language: 'ml',
    provider: 'demo',
    raw_source_text: SAMPLE_UPLOAD_TEXT,
  });
  const [generating, setGenerating] = useState(false);

  // Word Span Inline Edit
  const [editingSpan, setEditingSpan] = useState<WordSpan | null>(null);
  const [spanDraft, setSpanDraft] = useState({ meaning_en: '', ml: '', simple_example: '' });

  // School Onboarding Form
  const [schoolForm, setSchoolForm] = useState({
    name: '',
    city: 'Thrissur',
    plan_code: 'school_learning_plus',
    seat_quota: 200,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, rq] = await Promise.all([
        apiFetch<AdminOverview>('/admin/overview'),
        apiFetch<{ chapters: ReviewChapter[] }>('/admin/review-queue'),
      ]);
      setOverview(ov);
      setChapters(rq.chapters);
      if (ov.textbook_versions[0] && !aiForm.textbook_version_id) {
        setAiForm((prev) => ({
          ...prev,
          textbook_version_id: String(ov.textbook_versions[0].id),
        }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user || !['platform_admin', 'teacher', 'school_admin'].includes(user.role)) {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  if (
    !authLoading &&
    (!user || !['platform_admin', 'teacher', 'school_admin'].includes(user.role))
  ) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Sparkles className="mx-auto h-10 w-10 text-indigo-600" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
          Admin &amp; Human-Reviewed AI Content Studio
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Upload textbook chapters once, run structured AI generation for contextual word meanings,
          Malayalam/Hindi translations, quizzes &amp; worksheets, and review before publishing.
        </p>
        <button
          type="button"
          onClick={() => demoLogin('admin@schooltutoin.app')}
          className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Sign in as Platform Admin
        </button>
      </div>
    );
  }

  const handleRunAiJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setStatusBanner(null);
    try {
      const res = await apiFetch<{ chapter: { title: string; paragraphs: Array<{ word_spans: unknown[] }> } }>(
        '/admin/ai-jobs',
        {
          method: 'POST',
          body: JSON.stringify({
            ...aiForm,
            textbook_version_id: Number(aiForm.textbook_version_id),
          }),
        }
      );
      const totalSpans = res.chapter.paragraphs.reduce((acc, p) => acc + p.word_spans.length, 0);
      setStatusBanner(
        `AI Pipeline completed for "${res.chapter.title}" (${totalSpans} contextual word spans + quizzes generated). Chapter placed in Teacher Review Queue — not yet visible to students.`
      );
      setTab('review_queue');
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
        meaning_en: spanDraft.meaning_en,
        translations: { ...editingSpan.translations, ml: spanDraft.ml },
        simple_example: spanDraft.simple_example,
      }),
    });
    setEditingSpan(null);
    setStatusBanner(`Teacher correction saved for "${editingSpan.surface_word}".`);
    await loadAll();
  };

  const handlePublishDecision = async (chapterId: number, decision: 'published' | 'changes_requested') => {
    await apiFetch(`/admin/chapters/${chapterId}/review`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        notes: decision === 'published' ? 'Verified accuracy, translations, and quiz keys.' : 'Needs meaning refinement.',
      }),
    });
    setStatusBanner(
      decision === 'published'
        ? 'Chapter approved & PUBLISHED! Authorized students can now open it immediately.'
        : 'Chapter moved back to draft for edits.'
    );
    await loadAll();
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/schools', {
      method: 'POST',
      body: JSON.stringify(schoolForm),
    });
    setSchoolForm({ name: '', city: 'Thrissur', plan_code: 'school_learning_plus', seat_quota: 200 });
    setStatusBanner('New school tenant onboarded with annual seat license.');
    await loadAll();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Executive KPIs */}
      {overview && (
        <div className="rounded-3xl bg-slate-900 p-6 text-white shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                School Tutoin SaaS Control Plane
              </div>
              <h1 className="mt-1 text-2xl font-extrabold">
                Platform Admin &amp; AI Content Studio
              </h1>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-2 text-right">
              <div className="text-[11px] text-slate-300">Estimated Monthly Gross Revenue</div>
              <div className="text-xl font-extrabold text-emerald-400">
                ₹{overview.kpis.estimated_mrr_inr.toLocaleString('en-IN')}/mo
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-6">
            {[
              ['Schools', overview.kpis.schools_count],
              ['Students', overview.kpis.students_count],
              ['Paid Individual', overview.kpis.active_individual_subs],
              ['School Seats', overview.kpis.active_school_seats],
              ['Published Chapters', overview.kpis.chapters_published],
              ['Pending Review', overview.kpis.chapters_in_review],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="rounded-2xl bg-white/8 p-3.5">
                <div className="text-[11px] text-slate-300">{lbl}</div>
                <div className="mt-1 text-xl font-extrabold">{val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['ai_pipeline', '1. Upload & AI Generate', UploadCloud],
            ['review_queue', `2. Teacher Review Queue (${chapters.filter((c) => c.review_status !== 'published').length} pending)`, ClipboardCheck],
            ['schools', '3. Schools & Licenses', Building2],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              tab === id
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {statusBanner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-semibold text-emerald-900">
          {statusBanner}
        </div>
      )}

      {/* TAB 1: AI PIPELINE */}
      {tab === 'ai_pipeline' && (
        <form
          onSubmit={handleRunAiJob}
          className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              AI Textbook Chapter Generator (Human-Reviewed Pipeline)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Extracts paragraphs, anchors contextual word spans (e.g. river &ldquo;bank&rdquo; vs
              financial &ldquo;bank&rdquo;), generates Malayalam/Hindi translations, MCQs,
              flashcards, and slides — and holds output in Teacher Review before publishing.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Target Textbook Version</label>
              <select
                value={aiForm.textbook_version_id}
                onChange={(e) => setAiForm({ ...aiForm, textbook_version_id: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
              >
                {overview?.textbook_versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Chapter Title</label>
              <input
                type="text"
                required
                value={aiForm.chapter_title}
                onChange={(e) => setAiForm({ ...aiForm, chapter_title: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">AI Engine Adapter</label>
              <select
                value={aiForm.provider}
                onChange={(e) => setAiForm({ ...aiForm, provider: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
              >
                <option value="demo">Built-in Structured Demo Engine (Instant, ₹0)</option>
                <option value="gemini">Gemini API (uses GEMINI_API_KEY in .env)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">
              Extracted Textbook / OCR Chapter Text (separate paragraphs with blank lines)
            </label>
            <textarea
              rows={6}
              required
              value={aiForm.raw_source_text}
              onChange={(e) => setAiForm({ ...aiForm, raw_source_text: e.target.value })}
              className="mt-1 w-full rounded-2xl border border-slate-300 p-4 text-sm leading-relaxed focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {generating ? 'Running Extraction & AI Pipeline...' : 'Generate Structured Learning Content'}
          </button>
        </form>
      )}

      {/* TAB 2: TEACHER REVIEW QUEUE */}
      {tab === 'review_queue' && (
        <div className="space-y-5">
          {editingSpan && (
            <form
              onSubmit={handleSaveSpan}
              className="rounded-3xl border-2 border-indigo-300 bg-indigo-50/70 p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-indigo-950">
                  Teacher Word Refinement: &ldquo;{editingSpan.surface_word}&rdquo;
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingSpan(null)}
                  className="text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="English Meaning"
                  value={spanDraft.meaning_en}
                  onChange={(e) => setSpanDraft({ ...spanDraft, meaning_en: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Malayalam Translation"
                  value={spanDraft.ml}
                  onChange={(e) => setSpanDraft({ ...spanDraft, ml: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Simple Example"
                  value={spanDraft.simple_example}
                  onChange={(e) => setSpanDraft({ ...spanDraft, simple_example: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
              >
                Save Teacher Correction
              </button>
            </form>
          )}

          {loading ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading review queue...
            </div>
          ) : (
            chapters.map((ch) => (
              <div
                key={ch.id}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-0.5 text-[11px] font-bold uppercase ${
                          ch.review_status === 'published'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ch.review_status.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-500">
                        {ch.textbook_version?.textbook?.title} • {ch.source_reference}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">{ch.title}</h3>
                  </div>

                  <div className="flex gap-2">
                    {ch.review_status !== 'published' ? (
                      <button
                        type="button"
                        onClick={() => handlePublishDecision(ch.id, 'published')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        Approve &amp; Publish
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Live for Students
                      </span>
                    )}
                  </div>
                </div>

                {/* Word Spans Verification Chips */}
                <div className="mt-4">
                  <div className="text-xs font-bold text-slate-500">
                    Generated Contextual Word Spans (click any word to edit meaning/Malayalam):
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {ch.paragraphs.flatMap((p) =>
                      p.word_spans.map((ws) => (
                        <button
                          key={ws.id}
                          type="button"
                          onClick={() => {
                            setEditingSpan(ws);
                            setSpanDraft({
                              meaning_en: ws.meaning_en,
                              ml: ws.translations?.ml || '',
                              simple_example: ws.simple_example || '',
                            });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs hover:border-indigo-300 hover:bg-indigo-50"
                        >
                          <span className="font-bold text-slate-900">{ws.surface_word}</span>
                          <span className="text-emerald-700">{ws.translations?.ml}</span>
                          <Edit3 className="h-3 w-3 text-slate-400" />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: SCHOOLS & LICENSES */}
      {tab === 'schools' && overview && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7 space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">Active School Tenants</h2>
            {overview.schools.map((sc) => {
              const lic = sc.licenses[0];
              return (
                <div
                  key={sc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4"
                >
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">{sc.name}</div>
                    <div className="text-xs text-slate-500">
                      {sc.code} • {sc.city} • Status: {sc.status.toUpperCase()}
                    </div>
                  </div>
                  {lic && (
                    <div className="text-right">
                      <div className="text-xs font-bold text-indigo-700">{lic.plan?.name}</div>
                      <div className="text-xs text-slate-500">
                        {lic.seats_used}/{lic.seat_quota} seats • ₹
                        {lic.contract_amount_inr.toLocaleString('en-IN')}/yr
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleCreateSchool}
            className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-5 space-y-3"
          >
            <h2 className="text-lg font-extrabold text-slate-900">Onboard New School Tenant</h2>
            <input
              type="text"
              required
              placeholder="School Name"
              value={schoolForm.name}
              onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="City"
              value={schoolForm.city}
              onChange={(e) => setSchoolForm({ ...schoolForm, city: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={schoolForm.plan_code}
                onChange={(e) => setSchoolForm({ ...schoolForm, plan_code: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                <option value="school_starter">School Starter</option>
                <option value="school_learning_plus">School Learning Plus</option>
                <option value="school_erp_complete">School ERP Complete</option>
              </select>
              <input
                type="number"
                min={10}
                value={schoolForm.seat_quota}
                onChange={(e) =>
                  setSchoolForm({ ...schoolForm, seat_quota: Number(e.target.value) })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Provision School &amp; License
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
