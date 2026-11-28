'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Edit3,
  FileText,
  Layers,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, speakText } from '@/lib/api';
import { ProgressRing } from '@/components/ProgressRing';
import { SoundWave } from '@/components/SoundWave';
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
    licenses: Array<{
      seat_quota: number;
      seats_used: number;
      contract_amount_inr: number;
      plan?: { name: string };
    }>;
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

const SAMPLE_PRESETS = [
  {
    label: 'Class 4 English • River Bank Story',
    title: 'Morning Walk Along the River Bank',
    filename: 'kerala-class4-unit3.pdf',
    text: `A curious girl walked along the quiet river bank every morning to observe blooming lotus flowers and dragonflies.\n\nWarm sunlight gave the green plants energy to grow healthy leaves and release fresh oxygen into the peaceful garden.`,
  },
  {
    label: 'Class 4 English • Town Bank (Disambiguation)',
    title: 'Saving Coins at the Town Bank',
    filename: 'kerala-class4-unit4.pdf',
    text: `Every Friday afternoon, Ravi walked with his sister to the town bank to save coins from his school allowance.\n\nThe kind clerk explained how keeping money in a bank helps families protect their savings for a bright future.`,
  },
  {
    label: 'Class 8 Science • Gravity & Nature',
    title: 'Gravity, Sunlight & Living Habitats',
    filename: 'cbse-class8-physics-ch2.pdf',
    text: `Invisible gravity keeps the Earth in orbit around the sun while sunlight warms every forest and ocean habitat.\n\nScientists discover how chlorophyll uses water and solar energy during photosynthesis to sustain nature.`,
  },
];

const PLAN_RATES: Record<string, number> = {
  school_starter: 50,
  school_learning_plus: 220,
  school_erp_complete: 450,
};

export default function AdminContentStudioPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const [tab, setTab] = useState<'ai_pipeline' | 'review_queue' | 'schools'>('ai_pipeline');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'pending' | 'published'>('all');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [chapters, setChapters] = useState<ReviewChapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // AI Pipeline Form + Live Stage Visualizer
  const [aiForm, setAiForm] = useState({
    textbook_version_id: '',
    chapter_title: SAMPLE_PRESETS[0].title,
    source_filename: SAMPLE_PRESETS[0].filename,
    target_language: 'ml',
    provider: 'demo',
    raw_source_text: SAMPLE_PRESETS[0].text,
  });
  const [generating, setGenerating] = useState(false);
  const [pipelineStage, setPipelineStage] = useState<number>(0);

  // Word Span Inline Edit & Audio Preview
  const [editingSpan, setEditingSpan] = useState<WordSpan | null>(null);
  const [spanDraft, setSpanDraft] = useState({
    meaning_en: '',
    ml: '',
    hi: '',
    ipa_phonetic: '',
    simple_example: '',
  });
  const [speakingSpanId, setSpeakingSpanId] = useState<number | null>(null);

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
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl">
          <img
            src="/images/ai-content-studio.jpg"
            alt="AI Content Studio"
            className="h-60 w-full object-cover"
          />
          <div className="p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-700">
              <Cpu className="h-3.5 w-3.5" />
              Human-in-the-Loop AI Studio
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
              Platform Admin &amp; AI Content Studio
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Upload textbook chapters once, generate contextual English/Malayalam word spans,
              quizzes, and 3D flashcards, review inline with teachers, and publish to authorized
              schools.
            </p>
            <button
              type="button"
              onClick={() => demoLogin('admin@schooltutoin.app')}
              className="btn-tactile mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-7 py-3.5 text-sm font-extrabold text-white shadow-lg hover:opacity-95"
            >
              <Sparkles className="h-4 w-4" />
              Enter Platform Admin Studio
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleRunAiJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setPipelineStage(1);
    setStatusBanner(null);

    const t1 = setTimeout(() => setPipelineStage(2), 250);
    const t2 = setTimeout(() => setPipelineStage(3), 550);

    try {
      const res = await apiFetch<{
        chapter: { title: string; paragraphs: Array<{ word_spans: unknown[] }> };
      }>('/admin/ai-jobs', {
        method: 'POST',
        body: JSON.stringify({
          ...aiForm,
          textbook_version_id: Number(aiForm.textbook_version_id),
        }),
      });
      setPipelineStage(4);
      const totalSpans = res.chapter.paragraphs.reduce((acc, p) => acc + p.word_spans.length, 0);
      setStatusBanner(
        `AI Pipeline finished for "${res.chapter.title}" — ${totalSpans} contextual word spans, Malayalam/Hindi translations, quizzes & flashcards generated and queued for Teacher Review!`
      );
      setTab('review_queue');
      setReviewFilter('pending');
      await loadAll();
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      setGenerating(false);
    }
  };

  const handleSaveSpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpan) return;
    await apiFetch(`/admin/word-spans/${editingSpan.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ipa_phonetic: spanDraft.ipa_phonetic || editingSpan.ipa_phonetic,
        meaning_en: spanDraft.meaning_en,
        translations: {
          ...editingSpan.translations,
          ml: spanDraft.ml,
          hi: spanDraft.hi,
        },
        simple_example: spanDraft.simple_example,
      }),
    });
    setEditingSpan(null);
    setStatusBanner(`Teacher correction saved for "${editingSpan.surface_word}".`);
    await loadAll();
  };

  const handlePublishDecision = async (
    chapterId: number,
    decision: 'published' | 'changes_requested'
  ) => {
    await apiFetch(`/admin/chapters/${chapterId}/review`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        notes:
          decision === 'published'
            ? 'Verified accuracy, translations, pronunciation, and quiz answer keys.'
            : 'Returned to draft for further teacher edits.',
      }),
    });
    setStatusBanner(
      decision === 'published'
        ? 'Chapter Approved & PUBLISHED! Authorized students and schools can access it immediately.'
        : 'Chapter moved back to draft.'
    );
    await loadAll();
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/schools', {
      method: 'POST',
      body: JSON.stringify(schoolForm),
    });
    setSchoolForm({
      name: '',
      city: 'Thrissur',
      plan_code: 'school_learning_plus',
      seat_quota: 200,
    });
    setStatusBanner('New school tenant onboarded with annual seat license.');
    await loadAll();
  };

  const pendingCount = chapters.filter((c) => c.review_status !== 'published').length;
  const filteredChapters = chapters.filter((c) => {
    if (reviewFilter === 'pending') return c.review_status !== 'published';
    if (reviewFilter === 'published') return c.review_status === 'published';
    return true;
  });

  const publishRatePct =
    overview && overview.kpis.chapters_published + overview.kpis.chapters_in_review > 0
      ? Math.round(
          (overview.kpis.chapters_published /
            (overview.kpis.chapters_published + overview.kpis.chapters_in_review)) *
            100
        )
      : 0;

  const estimatedContractInr =
    (PLAN_RATES[schoolForm.plan_code] ?? 220) * (schoolForm.seat_quota || 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-7">
      {/* ILLUSTRATED AI CONTROL PLANE HERO */}
      {overview && (
        <div className="overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950 text-white shadow-2xl">
          <div className="relative">
            <img
              src="/images/ai-content-studio.jpg"
              alt="AI Content Studio Control Plane"
              className="h-56 w-full object-cover opacity-50 sm:h-64"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-indigo-950/85 to-slate-950/60" />

            <div className="absolute inset-0 flex flex-wrap items-center justify-between gap-6 p-6 sm:p-8">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/20 px-3.5 py-1 text-xs font-extrabold text-indigo-200 backdrop-blur-md">
                  <Cpu className="h-3.5 w-3.5 text-amber-300" />
                  School Tutoin SaaS Control Plane • Human-Reviewed AI
                </span>
                <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
                  Admin &amp; AI Content Studio
                </h1>
                <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
                  Ingest textbooks, verify contextual Malayalam/Hindi meanings with live audio,
                  publish approved chapters, and provision school tenants.
                </p>
              </div>

              <div className="flex items-center gap-5 rounded-3xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
                <ProgressRing
                  value={publishRatePct}
                  size={84}
                  strokeWidth={8}
                  colorClass="stroke-emerald-400"
                  trackClass="stroke-white/15"
                  label={`${publishRatePct}%`}
                  sublabel="Published"
                />
                <div className="pr-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                    Estimated Gross MRR
                  </div>
                  <div className="mt-0.5 text-2xl font-extrabold text-emerald-400">
                    ₹{overview.kpis.estimated_mrr_inr.toLocaleString('en-IN')}
                    <span className="text-xs font-medium text-slate-300">/mo</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300">
                    {overview.kpis.schools_count} Schools • {overview.kpis.active_school_seats}{' '}
                    Seats
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Glass KPI Strip */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/10 bg-slate-900/80 p-5 sm:grid-cols-6">
            {[
              ['Schools', overview.kpis.schools_count, 'text-sky-300'],
              ['Students', overview.kpis.students_count, 'text-white'],
              ['Paid Individual', overview.kpis.active_individual_subs, 'text-emerald-300'],
              ['Active Seats', overview.kpis.active_school_seats, 'text-amber-300'],
              ['Published', overview.kpis.chapters_published, 'text-emerald-400'],
              ['Pending Review', overview.kpis.chapters_in_review, 'text-amber-400'],
            ].map(([lbl, val, tone]) => (
              <div
                key={String(lbl)}
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {lbl}
                </div>
                <div className={`mt-1 text-2xl font-extrabold ${tone}`}>{val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WORKSPACE TABS */}
      <div className="flex flex-wrap gap-2.5">
        {(
          [
            ['ai_pipeline', '1. AI Textbook Generator', Wand2],
            ['review_queue', `2. Teacher Review Workbench (${pendingCount} Pending)`, ClipboardCheck],
            ['schools', '3. Schools & Seat Licensing', Building2],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`btn-tactile inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold transition sm:text-sm ${
              tab === id
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {statusBanner && (
        <div className="animate-pop-in flex items-center gap-3 rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-bold text-emerald-950">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* TAB 1: INTERACTIVE AI PIPELINE GENERATOR */}
      {tab === 'ai_pipeline' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleRunAiJob}
            className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:col-span-8 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-extrabold text-indigo-700">
                  <UploadCloud className="h-3.5 w-3.5" />
                  Structured Educational Extraction
                </span>
                <h2 className="mt-2 text-xl font-extrabold text-slate-900">
                  Generate Interactive Chapter Content
                </h2>
              </div>
            </div>

            {/* 1-Click Sample Preset Chips */}
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                1-Click Sample Textbook Presets
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setAiForm((prev) => ({
                        ...prev,
                        chapter_title: preset.title,
                        source_filename: preset.filename,
                        raw_source_text: preset.text,
                      }))
                    }
                    className="btn-tactile rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-extrabold text-indigo-800 hover:bg-indigo-100"
                  >
                    ✨ {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="text-xs font-extrabold text-slate-700">Textbook Version</label>
                <select
                  value={aiForm.textbook_version_id}
                  onChange={(e) => setAiForm({ ...aiForm, textbook_version_id: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-bold"
                >
                  {overview?.textbook_versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-extrabold text-slate-700">Chapter Title</label>
                <input
                  type="text"
                  required
                  value={aiForm.chapter_title}
                  onChange={(e) => setAiForm({ ...aiForm, chapter_title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-extrabold text-slate-700">AI Engine Adapter</label>
                <select
                  value={aiForm.provider}
                  onChange={(e) => setAiForm({ ...aiForm, provider: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-bold"
                >
                  <option value="demo">Built-in Structured Engine (Instant, ₹0)</option>
                  <option value="gemini">Live Gemini API (.env GEMINI_API_KEY)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-extrabold text-slate-700">
                Extracted Textbook / OCR Text (separate paragraphs with blank lines)
              </label>
              <textarea
                rows={6}
                required
                value={aiForm.raw_source_text}
                onChange={(e) => setAiForm({ ...aiForm, raw_source_text: e.target.value })}
                className="mt-1.5 w-full rounded-2xl border-2 border-slate-200 bg-slate-50/50 p-4 text-sm leading-relaxed focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={generating}
              className="btn-tactile inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 text-sm font-extrabold text-white shadow-lg shadow-indigo-200 hover:opacity-95 disabled:opacity-60 sm:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              {generating
                ? 'Running Extraction & AI Pipeline...'
                : 'Run AI Content Pipeline → Send to Review'}
            </button>
          </form>

          {/* Live Visual Pipeline Stage Monitor */}
          <div className="rounded-[2rem] border border-slate-200 bg-gradient-to-br from-slate-900 to-indigo-950 p-6 text-white shadow-lg lg:col-span-4">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Layers className="h-4 w-4" />
              Pipeline Architecture
            </div>
            <h3 className="mt-1 text-lg font-extrabold">4-Stage Governance Flow</h3>
            <p className="mt-1 text-xs text-indigo-200">
              AI drafts are never auto-published. Every chapter passes through schema validation and
              teacher sign-off.
            </p>

            <div className="mt-6 space-y-3">
              {[
                {
                  idx: 1,
                  title: 'Paragraph & Page Extraction',
                  sub: 'Splits clean textbook blocks with page anchors',
                },
                {
                  idx: 2,
                  title: 'Contextual Word-Span Offsets',
                  sub: 'Disambiguates words (river bank vs town bank)',
                },
                {
                  idx: 3,
                  title: 'Bilingual + Quiz + 3D Cards',
                  sub: 'Generates Malayalam/Hindi, IPA, MCQs & worksheets',
                },
                {
                  idx: 4,
                  title: 'Teacher Review Queue Gate',
                  sub: 'Locked from students until Approve & Publish',
                },
              ].map((st) => {
                const active = pipelineStage >= st.idx;
                return (
                  <div
                    key={st.idx}
                    className={`rounded-2xl border p-4 transition ${
                      active
                        ? 'border-emerald-400/50 bg-emerald-500/15'
                        : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-white">
                        0{st.idx}. {st.title}
                      </span>
                      {active && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                    </div>
                    <div className="mt-1 text-[11px] text-indigo-200">{st.sub}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TEACHER REVIEW WORKBENCH */}
      {tab === 'review_queue' && (
        <div className="space-y-5">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(
                [
                  ['all', `All Chapters (${chapters.length})`],
                  ['pending', `Pending Review (${pendingCount})`],
                  ['published', `Published (${chapters.length - pendingCount})`],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setReviewFilter(val)}
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                    reviewFilter === val
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Inline Teacher Word-Span Correction Studio */}
          {editingSpan && (
            <form
              onSubmit={handleSaveSpan}
              className="animate-pop-in rounded-[2rem] border-2 border-indigo-400 bg-gradient-to-br from-indigo-50 via-white to-emerald-50/40 p-6 shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white">
                    <Edit3 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">
                      Teacher Word Verification
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-950">
                      Editing &ldquo;{editingSpan.surface_word}&rdquo;
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingSpan(null)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="text-[11px] font-extrabold text-slate-600">IPA Phonetic</label>
                  <input
                    type="text"
                    value={spanDraft.ipa_phonetic}
                    onChange={(e) => setSpanDraft({ ...spanDraft, ipa_phonetic: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-extrabold text-slate-600">
                    English Meaning
                  </label>
                  <input
                    type="text"
                    required
                    value={spanDraft.meaning_en}
                    onChange={(e) => setSpanDraft({ ...spanDraft, meaning_en: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-extrabold text-emerald-700">
                    Malayalam Translation
                  </label>
                  <input
                    type="text"
                    value={spanDraft.ml}
                    onChange={(e) => setSpanDraft({ ...spanDraft, ml: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-extrabold text-amber-700">
                    Hindi Translation
                  </label>
                  <input
                    type="text"
                    value={spanDraft.hi}
                    onChange={(e) => setSpanDraft({ ...spanDraft, hi: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-600">
                  Child-Friendly Example Sentence
                </label>
                <input
                  type="text"
                  value={spanDraft.simple_example}
                  onChange={(e) => setSpanDraft({ ...spanDraft, simple_example: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="btn-tactile rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700"
                >
                  Save Teacher Correction
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSpan(null)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading teacher review workbench...
            </div>
          ) : (
            filteredChapters.map((ch) => (
              <div
                key={ch.id}
                className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 p-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-extrabold uppercase ${
                          ch.review_status === 'published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {ch.review_status === 'published' ? '✓ Published' : '⏳ Needs Teacher Review'}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {ch.textbook_version?.textbook?.title} • {ch.source_reference}
                      </span>
                    </div>
                    <h3 className="mt-2 text-xl font-extrabold text-slate-950">{ch.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ch.review_status !== 'published' ? (
                      <button
                        type="button"
                        onClick={() => handlePublishDecision(ch.id, 'published')}
                        className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-emerald-200 hover:bg-emerald-700"
                      >
                        <Rocket className="h-4 w-4" />
                        Approve &amp; Publish Live
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-extrabold text-emerald-700">
                        <ShieldCheck className="h-4 w-4" />
                        Live for Authorized Students
                      </span>
                    )}
                  </div>
                </div>

                {/* Side-by-Side Source Paragraph + Contextual Word Cards */}
                <div className="grid gap-6 p-6 lg:grid-cols-12">
                  <div className="space-y-3 lg:col-span-5">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
                      Extracted Textbook Paragraphs ({ch.paragraphs.length})
                    </div>
                    {ch.paragraphs.map((p, idx) => (
                      <div
                        key={p.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs leading-relaxed text-slate-700"
                      >
                        <div className="mb-1 text-[10px] font-extrabold text-indigo-600">
                          Paragraph {idx + 1}
                        </div>
                        {p.body_text}
                      </div>
                    ))}

                    {ch.questions.length > 0 && (
                      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
                          <FileText className="h-3.5 w-3.5" />
                          Generated Quiz Key ({ch.questions.length} Questions)
                        </div>
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                          {ch.questions.slice(0, 3).map((q) => (
                            <li key={q.id}>
                              <span className="font-bold text-slate-900">{q.prompt}</span>{' '}
                              <span className="font-extrabold text-emerald-700">
                                → {q.correct_answer}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-7">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Contextual Word Spans (Listen or Click Edit to Refine Before Publishing)
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {ch.paragraphs.flatMap((p) =>
                        p.word_spans.map((ws) => (
                          <div
                            key={ws.id}
                            className="flex flex-col justify-between rounded-2xl border-2 border-slate-100 bg-white p-4 shadow-xs transition hover:border-indigo-200"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-extrabold text-slate-950">
                                    {ws.surface_word}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-400">
                                    {ws.ipa_phonetic}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSpeakingSpanId(ws.id);
                                      speakText(ws.surface_word, 0.9);
                                      setTimeout(() => setSpeakingSpanId(null), 900);
                                    }}
                                    className="rounded-xl bg-indigo-50 p-2 text-indigo-600 hover:bg-indigo-100"
                                    title="Preview Pronunciation"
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
                                    className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-amber-100 hover:text-amber-900"
                                    title="Edit Meaning / Translation"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                                {ws.meaning_en}
                              </p>
                            </div>

                            <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                              {ws.translations?.ml && (
                                <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-800">
                                  ML: {ws.translations.ml}
                                </span>
                              )}
                              {ws.translations?.hi && (
                                <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                                  HI: {ws.translations.hi}
                                </span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: SCHOOLS & SEAT LICENSING */}
      {tab === 'schools' && overview && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="text-lg font-extrabold text-slate-900">
              Active Multi-Tenant Schools ({overview.schools.length})
            </h2>
            {overview.schools.map((sc) => {
              const lic = sc.licenses[0];
              const pct =
                lic && lic.seat_quota > 0
                  ? Math.min(100, Math.round((lic.seats_used / lic.seat_quota) * 100))
                  : 0;
              return (
                <div
                  key={sc.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center gap-4">
                    <ProgressRing
                      value={pct}
                      size={74}
                      strokeWidth={7}
                      colorClass="stroke-emerald-500"
                      label={`${pct}%`}
                      sublabel="Seats"
                    />
                    <div>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-indigo-700">
                        {sc.code} • {sc.status}
                      </span>
                      <div className="mt-1 text-base font-extrabold text-slate-950">{sc.name}</div>
                      <div className="text-xs text-slate-500">{sc.city}</div>
                    </div>
                  </div>

                  {lic && (
                    <div className="rounded-2xl bg-slate-50 px-4 py-3 text-right">
                      <div className="text-xs font-extrabold text-indigo-700">{lic.plan?.name}</div>
                      <div className="mt-0.5 text-base font-extrabold text-slate-950">
                        ₹{lic.contract_amount_inr.toLocaleString('en-IN')}/yr
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        {lic.seats_used} / {lic.seat_quota} seats used
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleCreateSchool}
            className="h-fit rounded-[2rem] border-2 border-indigo-100 bg-white p-6 shadow-sm lg:col-span-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Provision New School Tenant
                </h2>
                <p className="text-xs text-slate-500">
                  Creates isolated tenant workspace + annual student seat contract
                </p>
              </div>
            </div>

            <input
              type="text"
              required
              placeholder="School Full Name"
              value={schoolForm.name}
              onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold"
            />
            <input
              type="text"
              required
              placeholder="City (e.g., Kochi, Kozhikode, Thrissur)"
              value={schoolForm.city}
              onChange={(e) => setSchoolForm({ ...schoolForm, city: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500">License Tier</label>
                <select
                  value={schoolForm.plan_code}
                  onChange={(e) => setSchoolForm({ ...schoolForm, plan_code: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                >
                  <option value="school_starter">Starter (₹50/student)</option>
                  <option value="school_learning_plus">Learning Plus (₹220/student)</option>
                  <option value="school_erp_complete">ERP Complete (₹450/student)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Student Seat Quota</label>
                <input
                  type="number"
                  min={10}
                  step={10}
                  value={schoolForm.seat_quota}
                  onChange={(e) =>
                    setSchoolForm({ ...schoolForm, seat_quota: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-indigo-50 px-4 py-3 text-xs">
              <div className="font-bold text-indigo-700">Estimated Annual Contract</div>
              <div className="mt-0.5 text-xl font-extrabold text-indigo-950">
                ₹{estimatedContractInr.toLocaleString('en-IN')} / year
              </div>
            </div>

            <button
              type="submit"
              className="btn-tactile w-full rounded-2xl bg-emerald-600 py-3 text-xs font-extrabold text-white shadow-md shadow-emerald-200 hover:bg-emerald-700"
            >
              Create Tenant &amp; Activate School License
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
