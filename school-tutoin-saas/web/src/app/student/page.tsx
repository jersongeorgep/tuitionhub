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
  Flame,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiAssetUrl, apiFetch, speakText } from '@/lib/api';
import { ProgressRing } from '@/components/ProgressRing';
import { SoundWave } from '@/components/SoundWave';

interface CatalogChapter {
  id: number;
  chapter_number: number;
  title: string;
  summary: string;
  estimated_minutes: number;
  is_free_preview: boolean;
  is_accessible: boolean;
  cover_image_url?: string | null;
  has_cartoon_video?: boolean;
  has_audio_lesson?: boolean;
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

function getTextbookArtwork(subject: string): { image: string; gradient: string; badge: string } {
  const s = subject.toLowerCase();
  if (s.includes('science')) {
    return {
      image: '/images/chapter-photosynthesis.jpg',
      gradient: 'from-indigo-900/85 via-indigo-900/40 to-transparent',
      badge: '🧪 Visual Science',
    };
  }
  if (s.includes('english')) {
    return {
      image: '/images/chapter-garden-bird.jpg',
      gradient: 'from-emerald-950/85 via-emerald-900/40 to-transparent',
      badge: '📖 Storybook Audio',
    };
  }
  return {
    image: '/images/hero-learning.jpg',
    gradient: 'from-amber-950/85 via-amber-900/40 to-transparent',
    badge: '✨ Interactive',
  };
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
    continue_learning?: {
      chapter_id: number;
      title: string;
      paragraphs_read_count: number;
      best_quiz_score_pct: number;
      last_accessed_at: string | null;
    } | null;
    recent_progress?: Array<{
      id: number;
      chapter_id: number;
      best_quiz_score_pct: number;
      chapter?: { id: number; title: string };
    }>;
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
  const [publishers, setPublishers] = useState<Array<{ id: number; name: string }>>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [textbooks, setTextbooks] = useState<CatalogTextbook[]>([]);
  const [vocab, setVocab] = useState<VocabEntry[]>([]);
  const [selectedBoard, setSelectedBoard] = useState<string>('');
  const [selectedPublisher, setSelectedPublisher] = useState<string>('');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [speakingVocabId, setSpeakingVocabId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  // Adaptive Weak-Topic Quiz state
  const [adaptiveOpen, setAdaptiveOpen] = useState(false);
  const [adaptiveData, setAdaptiveData] = useState<{
    weak_topics: string[];
    questions: Array<{
      id: number;
      chapter_title: string;
      prompt: string;
      options: string[];
      correct_answer: string;
      explanation: string | null;
    }>;
  } | null>(null);
  const [adaptiveAnswers, setAdaptiveAnswers] = useState<Record<number, string>>({});
  const [adaptiveSubmitted, setAdaptiveSubmitted] = useState(false);

  const openAdaptiveQuiz = async () => {
    setAdaptiveOpen(true);
    setAdaptiveSubmitted(false);
    setAdaptiveAnswers({});
    const res = await apiFetch<typeof adaptiveData>('/student/adaptive-quiz');
    setAdaptiveData(res);
  };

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
        if (selectedPublisher) params.set('publisher_id', selectedPublisher);
        if (selectedGrade) params.set('grade_level', selectedGrade);
        if (selectedSubject) params.set('subject', selectedSubject);

        const [dashRes, catRes, vocabRes] = await Promise.all([
          apiFetch<typeof dashboard>('/student/dashboard'),
          apiFetch<{
            boards: Array<{ id: number; name: string }>;
            publishers?: Array<{ id: number; name: string }>;
            subjects?: string[];
            textbooks: CatalogTextbook[];
          }>(`/student/catalog?${params.toString()}`),
          apiFetch<{ entries: VocabEntry[] }>('/student/vocabulary'),
        ]);
        setDashboard(dashRes);
        setBoards(catRes.boards);
        setPublishers(catRes.publishers ?? []);
        setSubjects(catRes.subjects ?? []);
        setTextbooks(catRes.textbooks);
        setVocab(vocabRes.entries);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, authLoading, selectedBoard, selectedPublisher, selectedGrade, selectedSubject]);

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
          <img
            src="/images/hero-learning.jpg"
            alt="Student Learning Studio"
            className="h-56 w-full object-cover"
          />
          <div className="p-8">
            <h1 className="text-2xl font-extrabold text-slate-900">Student Learning Studio</h1>
            <p className="mt-2 text-sm text-slate-600">
              Jump in as Yusuf Al-Thani (Year 4 • Doha Intl Academy Seat) or Omar Hassan (Free
              Explorer) to explore Cambridge, IB &amp; Qatar MOEHE chapters with Arabic, English,
              Malayalam &amp; Hindi audio popups.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => demoLogin('yusuf.student@example.qa')}
                className="btn-tactile rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-indigo-700"
              >
                Enter as Yusuf (Doha School Seat)
              </button>
              <button
                type="button"
                onClick={() => demoLogin('omar.free@example.qa')}
                className="btn-tactile rounded-2xl border-2 border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50"
              >
                Enter as Omar (Free Tier)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const xpTotal =
    (dashboard?.stats.words_tapped_total ?? 0) * 5 +
    (dashboard?.stats.chapters_completed ?? 0) * 50 +
    (dashboard?.stats.words_saved ?? 0) * 15;
  const dailyGoalPct = Math.min(100, Math.max(25, Math.round((xpTotal / 150) * 100)));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Gamified Visual Student Command Banner */}
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-indigo-700 via-violet-700 to-emerald-600 p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-amber-300/20 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3.5 py-1 text-xs font-bold backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              {user?.entitlement.source === 'school_license'
                ? `Unified School Entitlement • ${user.entitlement.school_name}`
                : user?.entitlement.has_paid_access
                ? `Active Plan • ${user.entitlement.plan_name}`
                : 'Free Explorer Tier • Sample Chapters Unlocked'}
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Hi, {user?.name?.split(' ')[0]}! Ready to explore?
            </h1>
            <p className="mt-1.5 text-sm text-indigo-100">
              {user?.grade_level || 'All Classes'} • Tap words inside chapters to hear clear
              pronunciation, see Malayalam meanings, and collect XP stars!
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2 text-xs font-extrabold backdrop-blur-md">
                <Flame className="h-4 w-4 text-amber-300" />
                5-Day Streak
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2 text-xs font-extrabold backdrop-blur-md">
                <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                {xpTotal} Learning XP
              </div>
              {!user?.entitlement.has_paid_access && (
                <Link
                  href="/pricing"
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md hover:bg-amber-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Unlock All Chapters
                </Link>
              )}
            </div>
          </div>

          {/* Visual Circular Progress Rings */}
          {dashboard && (
            <div className="flex flex-wrap items-center gap-5 rounded-3xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
              <ProgressRing
                value={dailyGoalPct}
                size={96}
                colorClass="stroke-amber-300"
                trackClass="stroke-white/20"
                label={`${dailyGoalPct}%`}
                sublabel="Daily Goal"
              />
              <ProgressRing
                value={dashboard.stats.avg_quiz_score_pct || 0}
                size={96}
                colorClass="stroke-emerald-300"
                trackClass="stroke-white/20"
                label={`${dashboard.stats.avg_quiz_score_pct}%`}
                sublabel="Avg Quiz"
              />
              <div className="space-y-1.5 pr-2 text-xs">
                <div className="font-bold text-indigo-100">
                  Chapters Completed:{' '}
                  <span className="font-extrabold text-white">
                    {dashboard.stats.chapters_completed}
                  </span>
                </div>
                <div className="font-bold text-indigo-100">
                  Words Tapped:{' '}
                  <span className="font-extrabold text-white">
                    {dashboard.stats.words_tapped_total}
                  </span>
                </div>
                <div className="font-bold text-indigo-100">
                  Saved Words:{' '}
                  <span className="font-extrabold text-white">{dashboard.stats.words_saved}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Continue Learning + Adaptive Weak-Topic Quiz Row (Spec Pages 7 & 11) */}
      <section className="grid gap-4 lg:grid-cols-12">
        {dashboard?.continue_learning && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-violet-50 p-5 shadow-xs lg:col-span-7">
            <div>
              <span className="rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-800">
                ▶ Continue Learning
              </span>
              <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
                {dashboard.continue_learning.title}
              </h2>
              <p className="text-xs text-slate-600">
                Paragraphs read: {dashboard.continue_learning.paragraphs_read_count} • Best Quiz:{' '}
                {dashboard.continue_learning.best_quiz_score_pct}%
              </p>
            </div>
            <Link
              href={`/student/chapters/${dashboard.continue_learning.chapter_id}`}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700"
            >
              Resume Lesson
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-5 shadow-xs ${
            dashboard?.continue_learning ? 'lg:col-span-5' : 'lg:col-span-12'
          }`}
        >
          <div>
            <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
              🎯 Adaptive AI Revision
            </span>
            <h2 className="mt-1.5 text-base font-extrabold text-slate-900">
              Weak-Topic Smart Quiz
            </h2>
            <p className="text-xs text-slate-600">
              Targeted practice questions from topics that need extra revision.
            </p>
          </div>
          <button
            type="button"
            onClick={openAdaptiveQuiz}
            className="btn-tactile rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
          >
            Start Adaptive Quiz
          </button>
        </div>
      </section>

      {/* Adaptive Weak-Topic Quiz Inline Modal */}
      {adaptiveOpen && (
        <section className="rounded-3xl border-2 border-emerald-400 bg-white p-6 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                🎯 Adaptive Weak-Topic Revision Quiz
              </h3>
              {adaptiveData?.weak_topics?.length ? (
                <p className="text-xs text-slate-600">
                  Focus areas: {adaptiveData.weak_topics.join(' • ')}
                </p>
              ) : (
                <p className="text-xs text-slate-600">
                  Smart revision mix selected from your curriculum chapters
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setAdaptiveOpen(false)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Close
            </button>
          </div>

          {!adaptiveData ? (
            <div className="py-6 text-center text-xs text-slate-500">Building adaptive quiz...</div>
          ) : (
            <div className="space-y-4">
              {adaptiveData.questions.map((q, idx) => {
                const picked = adaptiveAnswers[q.id];
                const correct =
                  adaptiveSubmitted &&
                  picked?.trim().toLowerCase() === q.correct_answer.trim().toLowerCase();
                return (
                  <div key={q.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="text-[10px] font-extrabold uppercase text-indigo-600">
                      Q{idx + 1} • {q.chapter_title}
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-slate-900">{q.prompt}</div>
                    {q.options?.length > 0 ? (
                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setAdaptiveAnswers((prev) => ({ ...prev, [q.id]: opt }))
                            }
                            className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                              picked === opt
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={picked || ''}
                        onChange={(e) =>
                          setAdaptiveAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Type your answer..."
                        className="mt-2.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    )}
                    {adaptiveSubmitted && (
                      <div
                        className={`mt-2 rounded-xl px-3 py-2 text-xs font-bold ${
                          correct
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {correct
                          ? `✓ Correct! ${q.explanation || ''}`
                          : `✗ Correct answer: ${q.correct_answer}. ${q.explanation || ''}`}
                      </div>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => setAdaptiveSubmitted(true)}
                className="btn-tactile rounded-2xl bg-indigo-600 px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700"
              >
                Check Adaptive Quiz Score
              </button>
            </div>
          )}
        </section>
      )}

      {/* School Homework Due Banner */}
      {dashboard && dashboard.homework_due.length > 0 && (
        <section className="rounded-3xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/70 p-6 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-extrabold text-amber-950">
            <Calendar className="h-5 w-5 text-amber-600" />
            Homework Due Soon (Live from Your School Digital Diary)
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {dashboard.homework_due.map((hw) => (
              <div
                key={hw.id}
                className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-white p-5 shadow-xs transition hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700">
                      {hw.subject}
                    </span>
                    {hw.due_date && (
                      <span className="text-amber-700">Due: {hw.due_date.slice(0, 10)}</span>
                    )}
                  </div>
                  <h3 className="mt-2 text-base font-extrabold text-slate-900">{hw.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{hw.description}</p>
                </div>
                {hw.chapter && (
                  <Link
                    href={`/student/chapters/${hw.chapter.id}`}
                    className="btn-tactile mt-4 inline-flex w-fit items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-700"
                  >
                    Open Chapter: {hw.chapter.title}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Illustrated Textbook Shelf */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Your Interactive Bookshelf</h2>
            <p className="text-xs text-slate-500">
              Choose a curriculum, open a chapter, and tap any word for instant audio &amp; meaning
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedBoard}
              onChange={(e) => setSelectedBoard(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs"
            >
              <option value="">All Syllabi / Boards</option>
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={selectedPublisher}
              onChange={(e) => setSelectedPublisher(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs"
            >
              <option value="">All Publications</option>
              {publishers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs"
            >
              <option value="">All Years / Grades</option>
              <option value="Year 4">Year 4</option>
              <option value="Grade 5">Grade 5</option>
              <option value="Grade 8">Grade 8</option>
            </select>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs"
            >
              <option value="">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading illustrated textbooks...
          </div>
        ) : (
          <div className="space-y-8">
            {textbooks.map((book) => {
              const art = getTextbookArtwork(book.subject);
              return (
                <div
                  key={book.id}
                  className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm"
                >
                  {/* Visual Illustrated Cover Banner */}
                  <div className="relative h-44 w-full overflow-hidden sm:h-48">
                    <img
                      src={art.image}
                      alt={book.title}
                      className="h-full w-full object-cover transition duration-500 hover:scale-105"
                    />
                    <div className={`absolute inset-0 bg-gradient-to-t ${art.gradient}`} />
                    <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-6 text-white">
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold backdrop-blur-md">
                          {art.badge} • {book.board.name} • {book.grade_level}
                        </span>
                        <h3 className="mt-2 text-2xl font-extrabold drop-shadow-xs">
                          {book.title}
                        </h3>
                      </div>
                      <span className="rounded-xl bg-black/35 px-3 py-1.5 text-xs font-bold backdrop-blur-md">
                        {book.chapters.length} Published Chapter{book.chapters.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  {/* Chapters Grid */}
                  <div className="grid gap-4 p-6 md:grid-cols-2">
                    {book.chapters.map((ch) => (
                      <div
                        key={ch.id}
                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-slate-100 bg-slate-50/70 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:shadow-md"
                      >
                        <div>
                          {ch.cover_image_url && (
                            <div className="relative h-32 w-full overflow-hidden border-b border-slate-200/70">
                              <img
                                src={apiAssetUrl(ch.cover_image_url) || undefined}
                                alt={ch.title}
                                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                              />
                              <div className="absolute bottom-2 right-2 flex items-center gap-1">
                                {ch.has_cartoon_video && (
                                  <span className="rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 backdrop-blur-sm">
                                    🎬 Cartoon
                                  </span>
                                )}
                                {ch.has_audio_lesson && (
                                  <span className="rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-extrabold text-sky-300 backdrop-blur-sm">
                                    🎧 Audio
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                          <div className="p-5 pb-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-lg bg-indigo-100 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-800">
                                CHAPTER {ch.chapter_number}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {ch.is_free_preview && (
                                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                                    Free Preview
                                  </span>
                                )}
                                {ch.progress?.completed_at && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Best {ch.progress.best_quiz_score_pct}%
                                  </span>
                                )}
                              </div>
                            </div>
                            <h4 className="mt-3 text-lg font-extrabold text-slate-900 group-hover:text-indigo-700 transition">
                              {ch.title}
                            </h4>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                              {ch.summary}
                            </p>
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 px-5 py-3.5">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                            <BookOpen className="h-3.5 w-3.5 text-indigo-500" />~
                            {ch.estimated_minutes} min
                          </span>
                          {ch.is_accessible ? (
                            <Link
                              href={`/student/chapters/${ch.id}`}
                              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700"
                            >
                              Start Learning
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          ) : (
                            <Link
                              href="/pricing"
                              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-800 hover:bg-amber-100"
                            >
                              <Lock className="h-3.5 w-3.5" />
                              Unlock Plan
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Gamified Effort Badges & Offline Lessons Manager */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600">
                Effort &amp; Improvement Rewards
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">Your Achievements &amp; Badges</h2>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
              ★ {xpTotal} Total XP
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              {
                icon: '🔎',
                title: 'Curious Word Explorer',
                desc: 'Explored meanings inside interactive textbooks',
                unlocked: (dashboard?.stats.words_tapped_total ?? 0) >= 1,
              },
              {
                icon: '📚',
                title: 'Vocabulary Collector',
                desc: 'Saved new English & Malayalam words to revise',
                unlocked: vocab.length >= 1,
              },
              {
                icon: '🔥',
                title: '5-Day Study Streak',
                desc: 'Showed up consistently to learn every day',
                unlocked: true,
              },
              {
                icon: '🏆',
                title: 'Chapter Champion',
                desc: 'Completed a chapter & improved practice quiz score',
                unlocked: (dashboard?.stats.chapters_completed ?? 0) >= 1,
              },
            ].map((badge) => (
              <div
                key={badge.title}
                className={`flex items-start gap-3 rounded-2xl border-2 p-4 ${
                  badge.unlocked
                    ? 'border-amber-200 bg-amber-50/60'
                    : 'border-slate-100 bg-slate-50 opacity-60'
                }`}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-xs">
                  {badge.icon}
                </span>
                <div>
                  <div className="text-sm font-extrabold text-slate-900">{badge.title}</div>
                  <div className="text-xs text-slate-600">{badge.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[2rem] border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-6 shadow-xs lg:col-span-5">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
            Qatar &amp; International • Offline Ready
          </span>
          <h2 className="mt-2 text-lg font-extrabold text-slate-900">
            Offline &amp; Multilingual Study Mode
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Open any chapter and click <strong>Download Offline</strong> to study with zero
            internet connection. Switch anytime between English, Arabic (العربية), Malayalam, and Hindi word meanings.
          </p>
          <div className="mt-4 space-y-2 text-xs font-bold text-slate-700">
            <div className="flex items-center gap-2 rounded-xl bg-white p-3 shadow-xs">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Cambridge, IB, British, Qatar MOEHE &amp; CBSE Intl curricula
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white p-3 shadow-xs">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              AI Cartoon Video, Audio Lessons &amp; Study Notes per chapter
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white p-3 shadow-xs">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Personal AI Study Buddy inside every lesson
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Vocabulary Notebook Cards */}
      <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              <Bookmark className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Personal Vocabulary Notebook
              </h2>
              <p className="text-xs text-slate-500">
                Tap the speaker icon on any saved word to practice pronunciation
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-800">
            <Award className="h-4 w-4 text-amber-500" />
            {vocab.length} Words Collected
          </span>
        </div>

        {vocab.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            Tap any highlighted word inside a chapter and save it to build your personal revision
            deck.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {vocab.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border-2 border-slate-100 bg-gradient-to-br from-slate-50 to-white p-5 transition hover:border-indigo-200 hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-lg font-extrabold text-slate-950">
                      {entry.word_span.surface_word}
                    </div>
                    <div className="font-mono text-xs text-slate-400">
                      {entry.word_span.ipa_phonetic}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSpeakingVocabId(entry.id);
                      speakText(entry.word_span.surface_word, 0.9);
                      setTimeout(() => setSpeakingVocabId(null), 1000);
                    }}
                    className="btn-tactile flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm hover:bg-indigo-700"
                  >
                    {speakingVocabId === entry.id ? (
                      <SoundWave active color="bg-white" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {entry.word_span.meaning_en}
                </p>
                {entry.word_span.translations?.ml && (
                  <div className="mt-2 inline-block rounded-lg bg-emerald-50 px-2.5 py-1 text-sm font-extrabold text-emerald-800">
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
