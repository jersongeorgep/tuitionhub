'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, speakText } from '@/lib/api';

interface CatalogChapter {
  id: number;
  chapter_number: number;
  title: string;
  summary: string;
  estimated_minutes: number;
  is_free_preview: boolean;
  is_accessible: boolean;
  progress: {
    paragraphs_read_count: number;
    words_tapped_count: number;
    best_quiz_score_pct: number;
    completed_at: string | null;
  } | null;
}

interface CatalogTextbook {
  id: number;
  title: string;
  grade_level: string;
  subject: string;
  cover_theme: string;
  board: { id: number; name: string };
  chapters: CatalogChapter[];
}

interface VocabEntry {
  id: number;
  mastery_status: string;
  word_span: {
    surface_word: string;
    ipa_phonetic: string | null;
    meaning_en: string;
    translations: Record<string, string>;
  };
  chapter: { id: number; title: string };
}

export default function StudentStudioPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const [dashboard, setDashboard] = useState<{
    stats: {
      chapters_started: number;
      chapters_completed: number;
      words_saved: number;
      words_tapped_total: number;
      avg_quiz_score_pct: number;
    };
    homework_due: Array<{
      id: number;
      title: string;
      subject: string;
      description: string;
      due_date: string | null;
      chapter: { id: number; title: string } | null;
      teacher: { name: string } | null;
    }>;
  } | null>(null);
  const [boards, setBoards] = useState<Array<{ id: number; name: string }>>([]);
  const [textbooks, setTextbooks] = useState<CatalogTextbook[]>([]);
  const [vocab, setVocab] = useState<VocabEntry[]>([]);
  const [selectedBoard, setSelectedBoard] = useState<string>('');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedBoard) params.set('board_id', selectedBoard);
        if (selectedGrade) params.set('grade_level', selectedGrade);

        const [dashRes, catRes, vocabRes] = await Promise.all([
          apiFetch<typeof dashboard>('/student/dashboard'),
          apiFetch<{ boards: Array<{ id: number; name: string }>; textbooks: CatalogTextbook[] }>(
            `/student/catalog?${params.toString()}`
          ),
          apiFetch<{ entries: VocabEntry[] }>('/student/vocabulary'),
        ]);
        setDashboard(dashRes);
        setBoards(catRes.boards);
        setTextbooks(catRes.textbooks);
        setVocab(vocabRes.entries);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, authLoading, selectedBoard, selectedGrade]);

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <BookOpen className="mx-auto h-10 w-10 text-indigo-600" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Student Learning Studio</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in as a student (or launch Aarav&apos;s seeded Class 4 School Seat account) to explore
          interactive chapters, tap-to-understand Malayalam meanings, and practice quizzes.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => demoLogin('aarav.student@example.com')}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Enter as Aarav (School Seat)
          </button>
          <button
            type="button"
            onClick={() => demoLogin('rohan.free@example.com')}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Enter as Rohan (Free Tier)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Top Hero & Unified Entitlement Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-emerald-600 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              {user?.entitlement.source === 'school_license'
                ? `Unified School Entitlement • ${user.entitlement.school_name}`
                : user?.entitlement.has_paid_access
                ? `Active Plan • ${user.entitlement.plan_name}`
                : 'Free Explorer Tier • Sample Chapters Unlocked'}
            </div>
            <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
              Welcome back, {user?.name}
            </h1>
            <p className="mt-1 text-sm text-indigo-100">
              {user?.grade_level || 'All Grades'} • Tap any word in your textbook to hear it and see
              its contextual meaning.
            </p>
          </div>

          {!user?.entitlement.has_paid_access && (
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-indigo-700 shadow-sm hover:bg-indigo-50"
            >
              <Sparkles className="h-4 w-4" />
              Upgrade from ₹99/mo
            </Link>
          )}
        </div>

        {/* Learning Stats */}
        {dashboard && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Chapters Completed', dashboard.stats.chapters_completed],
              ['Words Tapped', dashboard.stats.words_tapped_total],
              ['Vocabulary Saved', dashboard.stats.words_saved],
              ['Avg Quiz Score', `${dashboard.stats.avg_quiz_score_pct}%`],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="rounded-2xl bg-white/12 p-4 backdrop-blur-xs">
                <div className="text-xs text-indigo-100">{lbl}</div>
                <div className="mt-1 text-2xl font-extrabold">{val}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Homework Due Soon from School Diary */}
      {dashboard && dashboard.homework_due.length > 0 && (
        <section className="rounded-3xl border border-amber-200 bg-amber-50/70 p-6">
          <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
            <Calendar className="h-4 w-4 text-amber-600" />
            School Homework Due Soon (Synced from Digital Diary)
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {dashboard.homework_due.map((hw) => (
              <div
                key={hw.id}
                className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-indigo-600">{hw.subject}</span>
                    {hw.due_date && (
                      <span className="text-amber-700">Due: {hw.due_date.slice(0, 10)}</span>
                    )}
                  </div>
                  <h3 className="mt-1 text-base font-bold text-slate-900">{hw.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{hw.description}</p>
                </div>
                {hw.chapter && (
                  <Link
                    href={`/student/chapters/${hw.chapter.id}`}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                  >
                    Open Linked Chapter: {hw.chapter.title}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Curriculum Selector & Textbooks */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Interactive Textbooks</h2>
            <p className="text-xs text-slate-500">
              Board → Class → Subject → Published Teacher-Reviewed Chapters
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedBoard}
              onChange={(e) => setSelectedBoard(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="">All Boards</option>
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="">All Classes</option>
              <option value="Class 4">Class 4</option>
              <option value="Class 8">Class 8</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading your curriculum...
          </div>
        ) : (
          <div className="space-y-6">
            {textbooks.map((book) => (
              <div
                key={book.id}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                      {book.board.name} • {book.grade_level} • {book.subject}
                    </div>
                    <h3 className="mt-1 text-lg font-extrabold text-slate-900">{book.title}</h3>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {book.chapters.map((ch) => (
                    <div
                      key={ch.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-5 transition hover:border-indigo-300 hover:bg-white"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-400">
                            CHAPTER {ch.chapter_number}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {ch.is_free_preview && (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                                Free Preview
                              </span>
                            )}
                            {ch.progress?.completed_at && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Best {ch.progress.best_quiz_score_pct}%
                              </span>
                            )}
                          </div>
                        </div>
                        <h4 className="mt-2 text-base font-extrabold text-slate-900">
                          {ch.title}
                        </h4>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {ch.summary}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between pt-2">
                        <span className="text-xs text-slate-400">
                          ~{ch.estimated_minutes} min interactive lesson
                        </span>
                        {ch.is_accessible ? (
                          <Link
                            href={`/student/chapters/${ch.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                          >
                            Open Reader
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <Link
                            href="/pricing"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Unlock with Plan
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Personal Vocabulary Notebook */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bookmark className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-extrabold text-slate-900">Personal Vocabulary Notebook</h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
            <Award className="h-3.5 w-3.5 text-amber-500" />
            {vocab.length} Saved Words
          </span>
        </div>

        {vocab.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            Tap any word inside a chapter and click &ldquo;Save to Vocabulary Notebook&rdquo; to
            build your personal revision list.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {vocab.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="text-base font-extrabold text-slate-900">
                    {entry.word_span.surface_word}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(entry.word_span.surface_word, 0.9)}
                    className="rounded-lg bg-white p-1.5 text-indigo-600 shadow-xs hover:bg-indigo-50"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="font-mono text-xs text-slate-500">
                  {entry.word_span.ipa_phonetic}
                </div>
                <p className="mt-1.5 text-xs text-slate-700">{entry.word_span.meaning_en}</p>
                {entry.word_span.translations?.ml && (
                  <div className="mt-1 text-sm font-bold text-emerald-700">
                    {entry.word_span.translations.ml}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
