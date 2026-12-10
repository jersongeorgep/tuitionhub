'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Film,
  Flame,
  Headphones,
  Lock,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiAssetUrl, apiFetch, speakText, stopSpeaking } from '@/lib/api';
import { ProgressRing } from '@/components/ProgressRing';
import { SoundWave } from '@/components/SoundWave';
import {
  DEFAULT_LEARNING_STORIES,
  LearningStoriesBar,
  type LearningStory,
} from '@/components/LearningStoriesBar';
import { DailyRevisionAndTests } from '@/components/DailyRevisionAndTests';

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
  publisher?: { id: number; name: string };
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

function getFallbackCover(subject: string): string {
  const s = subject.toLowerCase();
  if (s.includes('science')) return '/images/chapter-photosynthesis.jpg';
  if (s.includes('english')) return '/images/chapter-garden-bird.jpg';
  return '/images/hero-learning.jpg';
}

function getSubjectAvatar(subject: string): { emoji: string; bg: string } {
  const s = subject.toLowerCase();
  if (s.includes('science')) return { emoji: '🧪', bg: 'bg-emerald-100 text-emerald-700' };
  if (s.includes('math')) return { emoji: '📐', bg: 'bg-amber-100 text-amber-800' };
  if (s.includes('english')) return { emoji: '📖', bg: 'bg-indigo-100 text-indigo-700' };
  if (s.includes('arabic')) return { emoji: '🌙', bg: 'bg-rose-100 text-rose-700' };
  return { emoji: '✨', bg: 'bg-violet-100 text-violet-700' };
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

  // YouTube-style Chips + Filters
  const [activeChip, setActiveChip] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedBoard, setSelectedBoard] = useState<string>('');
  const [selectedPublisher, setSelectedPublisher] = useState<string>('');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Interactive Media Card actions
  const [speakingChapterId, setSpeakingChapterId] = useState<number | null>(null);
  const [starredIds, setStarredIds] = useState<Set<number>>(() => new Set());
  const [speakingVocabId, setSpeakingVocabId] = useState<number | null>(null);
  const [vocabCardIdx, setVocabCardIdx] = useState(0);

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

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get('q');
      if (q) setSearchQuery(q);

      const onNavSearch = (ev: Event) => {
        const custom = ev as CustomEvent<string>;
        setSearchQuery(typeof custom.detail === 'string' ? custom.detail : '');
      };
      window.addEventListener('school-tutoin-search', onNavSearch);
      return () => window.removeEventListener('school-tutoin-search', onNavSearch);
    }
  }, []);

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
  }, [user, authLoading, selectedBoard, selectedPublisher, selectedGrade]);

  const openAdaptiveQuiz = async () => {
    setAdaptiveOpen(true);
    setAdaptiveSubmitted(false);
    setAdaptiveAnswers({});
    const res = await apiFetch<typeof adaptiveData>('/student/adaptive-quiz');
    setAdaptiveData(res);
  };

  // Flatten chapters with parent textbook metadata for a clean YouTube-style Media Feed
  const feedChapters = useMemo(() => {
    const items = textbooks.flatMap((book) =>
      book.chapters.map((ch) => ({
        ...ch,
        bookTitle: book.title,
        subject: book.subject,
        gradeLevel: book.grade_level,
        boardName: book.board?.name || 'International',
        publisherName: book.publisher?.name || '',
      }))
    );

    return items.filter((item) => {
      if (activeChip === 'free' && !item.is_free_preview) return false;
      if (activeChip === 'cartoon' && !item.has_cartoon_video) return false;
      if (activeChip === 'audio' && !item.has_audio_lesson) return false;
      if (
        !['all', 'free', 'cartoon', 'audio'].includes(activeChip) &&
        item.subject.toLowerCase() !== activeChip.toLowerCase()
      ) {
        return false;
      }

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.bookTitle} ${item.subject} ${item.boardName} ${item.gradeLevel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [textbooks, activeChip, searchQuery]);

  // Build live Instagram-style Learning Stories from student's real chapters + vocabulary
  const dynamicStories: LearningStory[] = useMemo(() => {
    const fromChapters: LearningStory[] = feedChapters.slice(0, 3).map((ch, idx) => ({
      id: `ch-story-${ch.id}`,
      label: ch.subject,
      badge: `🎬 Ch ${ch.chapter_number} • ${ch.subject}`,
      emoji: getSubjectAvatar(ch.subject).emoji,
      image: apiAssetUrl(ch.cover_image_url) || getFallbackCover(ch.subject),
      gradient:
        idx === 0
          ? 'from-indigo-600 via-violet-600 to-pink-500'
          : idx === 1
          ? 'from-emerald-600 via-teal-500 to-sky-500'
          : 'from-amber-500 via-orange-500 to-rose-500',
      headline: ch.title,
      body: ch.summary || `Interactive ${ch.gradeLevel} lesson with Cartoon Video, Audio & Tap-Any-Word popups.`,
      speakContent: `${ch.title}. ${ch.summary || ''}`,
      ctaLabel: ch.is_accessible ? 'Open Interactive Lesson' : 'Unlock Chapter',
      ctaHref: ch.is_accessible ? `/student/chapters/${ch.id}` : '/pricing',
    }));

    const fromVocab: LearningStory[] = vocab.slice(0, 2).map((v) => ({
      id: `vocab-story-${v.id}`,
      label: v.word_span.surface_word,
      badge: '⭐ Saved Word Story',
      emoji: '🔖',
      image: '/images/chapter-garden-bird.jpg',
      gradient: 'from-pink-600 via-rose-500 to-amber-500',
      headline: `${v.word_span.surface_word}  ${v.word_span.ipa_phonetic || ''}`,
      body: v.word_span.meaning_en,
      speakContent: `${v.word_span.surface_word}. ${v.word_span.meaning_en}`,
      arabic: v.word_span.translations?.ar,
      malayalam: v.word_span.translations?.ml,
      ctaLabel: 'Revise Chapter',
      ctaHref: `/student/chapters/${v.chapter.id}`,
    }));

    const combined = [...fromChapters, ...fromVocab];
    return combined.length >= 3 ? combined : DEFAULT_LEARNING_STORIES;
  }, [feedChapters, vocab]);

  const toggleQuickListen = (chId: number, text: string) => {
    if (speakingChapterId === chId) {
      stopSpeaking();
      setSpeakingChapterId(null);
      return;
    }
    setSpeakingChapterId(chId);
    speakText(text, 0.96);
    setTimeout(() => setSpeakingChapterId((cur) => (cur === chId ? null : cur)), 6500);
  };

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl">
          <div className="relative h-60 w-full">
            <img
              src="/images/hero-learning.jpg"
              alt="Student Learning Hub"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 text-white">
              <span className="rounded-full bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-slate-950">
                Interactive Learning Feed
              </span>
              <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                Welcome to Your Student Learning Hub
              </h1>
            </div>
          </div>
          <div className="p-7 text-center">
            <p className="text-sm text-slate-600">
              Jump in as <strong>Yusuf Al-Thani</strong> (Year 4 • Doha Intl Academy Seat) or{' '}
              <strong>Omar Hassan</strong> (Free Explorer) to watch Cartoon Lessons, tap words for
              instant Arabic/English/Malayalam audio, and play Adaptive Quizzes!
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => demoLogin('yusuf.student@example.qa')}
                className="btn-tactile rounded-full bg-indigo-600 px-7 py-3 text-sm font-extrabold text-white shadow-md hover:bg-indigo-700"
              >
                Enter as Yusuf (Doha School Seat)
              </button>
              <button
                type="button"
                onClick={() => demoLogin('omar.free@example.qa')}
                className="btn-tactile rounded-full border-2 border-slate-200 bg-white px-7 py-3 text-sm font-extrabold text-slate-800 hover:bg-slate-50"
              >
                Enter as Omar (Free Explorer)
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
  const currentVocab = vocab[vocabCardIdx] ?? null;

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6">
      {/* FACEBOOK-STYLE 3-COLUMN FOCUSED LEARNING HUB */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* LEFT RAIL: PROFILE, SHORTCUTS & CURRICULUM FILTERS */}
        <aside className="hidden space-y-4 lg:sticky lg:top-20 lg:col-span-3 lg:block">
          {/* Student Profile Card */}
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
            <div className="h-16 bg-gradient-to-r from-indigo-600 via-violet-600 to-pink-500" />
            <div className="-mt-8 px-5 pb-5">
              <div className="flex items-end justify-between">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-indigo-600 to-emerald-500 text-2xl font-extrabold text-white shadow-md">
                  {user?.name?.slice(0, 1).toUpperCase()}
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-800">
                  <Flame className="h-3.5 w-3.5 text-amber-600" /> 5-Day Streak
                </span>
              </div>
              <h2 className="mt-2.5 text-base font-extrabold text-slate-900">{user?.name}</h2>
              <p className="text-xs font-semibold text-slate-500">
                {user?.grade_level || 'International Learner'} •{' '}
                {user?.entitlement.source === 'school_license'
                  ? user.entitlement.school_name
                  : user?.entitlement.plan_name}
              </p>

              <div className="mt-4 flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {xpTotal} Learning XP
                </span>
                <span className="text-indigo-600">{dailyGoalPct}% Daily Goal</span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-pink-500"
                  style={{ width: `${dailyGoalPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Familiar Quick Action Shortcuts */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-3 shadow-xs space-y-1">
            <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Your Study Shortcuts
            </div>
            <button
              type="button"
              onClick={() => setActiveChip('all')}
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-xs font-extrabold transition ${
                activeChip === 'all'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="h-4 w-4 text-indigo-600" />
                For You Bookshelf
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                {feedChapters.length}
              </span>
            </button>

            <button
              type="button"
              onClick={openAdaptiveQuiz}
              className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-xs font-extrabold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800"
            >
              <span className="flex items-center gap-2.5">
                <Target className="h-4 w-4 text-emerald-600" />
                Adaptive Weak-Topic Quiz
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700">
                AI
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveChip('cartoon')}
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-xs font-extrabold transition ${
                activeChip === 'cartoon'
                  ? 'bg-rose-50 text-rose-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Film className="h-4 w-4 text-rose-500" />
                Cartoon Video Lessons
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveChip('audio')}
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-xs font-extrabold transition ${
                activeChip === 'audio'
                  ? 'bg-sky-50 text-sky-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Headphones className="h-4 w-4 text-sky-600" />
                Audio Read-Alouds
              </span>
            </button>

            {!user?.entitlement.has_paid_access && (
              <Link
                href="/pricing"
                className="mt-2 flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-2.5 text-xs font-extrabold text-slate-950 shadow-xs hover:opacity-95"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Unlock 7-Day Free Trial
              </Link>
            )}
          </div>

          {/* Curriculum Narrowing Card */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-2.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Curriculum Filter
            </div>
            <select
              value={selectedBoard}
              onChange={(e) => setSelectedBoard(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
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
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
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
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
            >
              <option value="">All Classes / Years</option>
              <option value="Year 4">Year 4</option>
              <option value="Grade 5">Grade 5</option>
              <option value="Grade 8">Grade 8</option>
            </select>
          </div>
        </aside>

        {/* CENTER STREAM: INSTAGRAM STORIES + YOUTUBE FILTER CHIPS + 16:9 MEDIA CHAPTER CARDS */}
        <section className="space-y-5 lg:col-span-6">
          {/* 1. Instagram-Inspired Learning Stories Bar */}
          <LearningStoriesBar stories={dynamicStories} title="Today's Bite-Sized Learning Stories" />

          {/* 1.5. 4-Day Short Concept Repetition Loop + Weekly / Half-Yearly / Semester Exam Ladder */}
          <DailyRevisionAndTests />

          {/* 2. YouTube-Inspired Search + Horizontal Scrollable Filter Chips */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any chapter, topic, subject, or syllabus..."
                className="w-full rounded-full border border-slate-200 bg-slate-100/80 py-2.5 pl-10 pr-9 text-xs font-semibold text-slate-800 transition focus:border-indigo-400 focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              {[
                { id: 'all', label: 'All Lessons' },
                { id: 'cartoon', label: '🎬 Cartoon Video' },
                { id: 'audio', label: '🎧 Audio Lessons' },
                { id: 'free', label: '🆓 Free Preview' },
                ...subjects.map((sub) => ({ id: sub, label: sub })),
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setActiveChip(chip.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                    activeChip === chip.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Continue Learning Hero Theater Card */}
          {dashboard?.continue_learning && (
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950 to-violet-900 p-5 text-white shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    <Play className="h-3 w-3 fill-amber-300" />
                    Continue Watching &amp; Reading
                  </span>
                  <h2 className="text-lg font-extrabold">{dashboard.continue_learning.title}</h2>
                  <p className="text-xs text-indigo-200">
                    {dashboard.continue_learning.paragraphs_read_count} paragraphs explored • Best
                    Quiz: {dashboard.continue_learning.best_quiz_score_pct}%
                  </p>
                </div>
                <Link
                  href={`/student/chapters/${dashboard.continue_learning.chapter_id}`}
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-md hover:bg-amber-300"
                >
                  Resume Now
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-amber-400"
                  style={{
                    width: `${Math.min(100, Math.max(20, dashboard.continue_learning.best_quiz_score_pct || 45))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Adaptive Quiz Inline Drawer */}
          {adaptiveOpen && (
            <div className="animate-pop-in rounded-3xl border-2 border-emerald-400 bg-white p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                    🎯 Adaptive Weak-Topic Quiz
                  </span>
                  <h3 className="mt-1 text-base font-extrabold text-slate-900">
                    Smart Revision Practice
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAdaptiveOpen(false)}
                  className="rounded-full bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!adaptiveData ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  Building your personalized revision quiz...
                </div>
              ) : (
                <div className="space-y-3">
                  {adaptiveData.questions.map((q, idx) => {
                    const picked = adaptiveAnswers[q.id];
                    const correct =
                      adaptiveSubmitted &&
                      picked?.trim().toLowerCase() === q.correct_answer.trim().toLowerCase();
                    return (
                      <div key={q.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="text-[10px] font-extrabold uppercase text-indigo-600">
                          Q{idx + 1} • {q.chapter_title}
                        </div>
                        <div className="mt-1 text-xs font-extrabold text-slate-900">{q.prompt}</div>
                        {q.options?.length > 0 ? (
                          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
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
                                    : 'border-slate-200 bg-white text-slate-700'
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
                            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        )}
                        {adaptiveSubmitted && (
                          <div
                            className={`mt-2 rounded-xl px-3 py-1.5 text-[11px] font-bold ${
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
                    className="btn-tactile rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
                  >
                    Check Score
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 4. YOUTUBE-STYLE 16:9 MEDIA-FIRST CHAPTER FEED */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white p-4"
                />
              ))}
            </div>
          ) : feedChapters.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs">
              <p className="text-sm font-bold text-slate-700">
                No lessons match your current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveChip('all');
                  setSearchQuery('');
                  setSelectedBoard('');
                  setSelectedPublisher('');
                  setSelectedGrade('');
                }}
                className="mt-3 rounded-full bg-indigo-600 px-5 py-2 text-xs font-extrabold text-white"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {feedChapters.map((ch) => {
                const subAvatar = getSubjectAvatar(ch.subject);
                const coverSrc = apiAssetUrl(ch.cover_image_url) || getFallbackCover(ch.subject);
                const progressPct = ch.progress?.completed_at
                  ? 100
                  : ch.progress
                  ? Math.min(90, Math.max(25, ch.progress.paragraphs_read_count * 30))
                  : 0;
                const isStarred = starredIds.has(ch.id);

                return (
                  <article
                    key={ch.id}
                    className="media-card group overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs"
                  >
                    {/* YouTube-style 16:9 Thumbnail Area */}
                    <Link
                      href={ch.is_accessible ? `/student/chapters/${ch.id}` : '/pricing'}
                      className="relative block aspect-video w-full overflow-hidden bg-slate-900"
                    >
                      <img
                        src={coverSrc}
                        alt={ch.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/25" />

                      {/* Top Badges */}
                      <div className="absolute left-3.5 top-3.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-slate-950/75 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md">
                          CH {ch.chapter_number} • {ch.gradeLevel}
                        </span>
                        {ch.has_cartoon_video && (
                          <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 shadow-xs">
                            🎬 Cartoon Video
                          </span>
                        )}
                        {ch.is_free_preview && (
                          <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-extrabold text-white">
                            Free Preview
                          </span>
                        )}
                      </div>

                      {/* Center Hover Play Button */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 transition duration-200 group-hover:opacity-100">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-indigo-700 shadow-2xl">
                          {ch.is_accessible ? (
                            <Play className="ml-0.5 h-6 w-6 fill-indigo-600" />
                          ) : (
                            <Lock className="h-5 w-5 text-amber-600" />
                          )}
                        </span>
                      </div>

                      {/* Bottom-right Duration Pill (YouTube style) */}
                      <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-slate-950/85 px-2 py-1 text-[11px] font-extrabold text-white">
                        <Clock className="h-3 w-3" />
                        {ch.estimated_minutes} min
                      </span>

                      {/* YouTube-style Watched Progress Bar along Bottom Edge */}
                      {progressPct > 0 && (
                        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/25">
                          <div
                            className={`h-full ${
                              progressPct === 100 ? 'bg-emerald-400' : 'bg-rose-500'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      )}
                    </Link>

                    {/* Clean Feed Card Body */}
                    <div className="p-4 sm:p-5">
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl font-bold ${subAvatar.bg}`}
                        >
                          {subAvatar.emoji}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Link
                              href={ch.is_accessible ? `/student/chapters/${ch.id}` : '/pricing'}
                              className="text-base font-extrabold text-slate-900 transition hover:text-indigo-600 sm:text-lg"
                            >
                              {ch.title}
                            </Link>
                            {ch.progress?.completed_at && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Best {ch.progress.best_quiz_score_pct}%
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-500">
                            {ch.bookTitle} • {ch.boardName}
                          </div>
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                            {ch.summary}
                          </p>
                        </div>
                      </div>

                      {/* Familiar Interactive Action Bar */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              toggleQuickListen(ch.id, `${ch.title}. ${ch.summary || ''}`)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                              speakingChapterId === ch.id
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                            }`}
                          >
                            {speakingChapterId === ch.id ? (
                              <SoundWave active color="bg-white" />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" />
                            )}
                            {speakingChapterId === ch.id ? 'Playing...' : 'Quick Audio'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setStarredIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(ch.id)) next.delete(ch.id);
                                else next.add(ch.id);
                                return next;
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                              isStarred
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600 hover:bg-amber-50'
                            }`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                isStarred ? 'fill-amber-500 text-amber-500' : ''
                              }`}
                            />
                            {isStarred ? 'Saved' : 'Save'}
                          </button>
                        </div>

                        {ch.is_accessible ? (
                          <Link
                            href={`/student/chapters/${ch.id}`}
                            className="btn-tactile inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700"
                          >
                            Open Interactive Lesson
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <Link
                            href="/pricing"
                            className="btn-tactile inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-4 py-2 text-xs font-extrabold text-amber-900 hover:bg-amber-200"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Unlock with Trial
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT RAIL: LIVE DAILY RINGS, WORD CARD OF THE DAY & HOMEWORK */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-3">
          {/* Progress Rings Card */}
          {dashboard && (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">Your Study Pulse</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" /> Active
                </span>
              </div>
              <div className="mt-4 flex items-center justify-around">
                <ProgressRing
                  value={dailyGoalPct}
                  size={84}
                  colorClass="stroke-indigo-600"
                  trackClass="stroke-slate-100"
                  label={`${dailyGoalPct}%`}
                  sublabel="Daily Goal"
                />
                <ProgressRing
                  value={dashboard.stats.avg_quiz_score_pct || 0}
                  size={84}
                  colorClass="stroke-emerald-500"
                  trackClass="stroke-slate-100"
                  label={`${dashboard.stats.avg_quiz_score_pct}%`}
                  sublabel="Avg Quiz"
                />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center text-xs">
                <div>
                  <div className="font-extrabold text-slate-900">
                    {dashboard.stats.chapters_completed}
                  </div>
                  <div className="text-[10px] text-slate-500">Done</div>
                </div>
                <div>
                  <div className="font-extrabold text-indigo-600">
                    {dashboard.stats.words_tapped_total}
                  </div>
                  <div className="text-[10px] text-slate-500">Tapped</div>
                </div>
                <div>
                  <div className="font-extrabold text-emerald-600">
                    {dashboard.stats.words_saved}
                  </div>
                  <div className="text-[10px] text-slate-500">Saved</div>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Word Card of the Day */}
          <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-pink-50 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-indigo-900">
                <Bookmark className="h-3.5 w-3.5 text-indigo-600" />
                Vocabulary Flashcard
              </span>
              {vocab.length > 1 && (
                <button
                  type="button"
                  onClick={() => setVocabCardIdx((i) => (i + 1) % vocab.length)}
                  className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-indigo-700 shadow-xs hover:bg-indigo-100"
                >
                  Next Word →
                </button>
              )}
            </div>

            {currentVocab ? (
              <div className="rounded-2xl border border-white bg-white/90 p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-lg font-extrabold text-slate-950">
                      {currentVocab.word_span.surface_word}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {currentVocab.word_span.ipa_phonetic}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSpeakingVocabId(currentVocab.id);
                      speakText(currentVocab.word_span.surface_word, 0.88);
                      setTimeout(() => setSpeakingVocabId(null), 900);
                    }}
                    className="btn-tactile flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm hover:bg-indigo-700"
                  >
                    {speakingVocabId === currentVocab.id ? (
                      <SoundWave active color="bg-white" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {currentVocab.word_span.meaning_en}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {currentVocab.word_span.translations?.ar && (
                    <span
                      dir="rtl"
                      className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-800"
                    >
                      {currentVocab.word_span.translations.ar}
                    </span>
                  )}
                  {currentVocab.word_span.translations?.ml && (
                    <span className="rounded-lg bg-sky-50 px-2 py-0.5 text-xs font-extrabold text-sky-800">
                      {currentVocab.word_span.translations.ml}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Tap any highlighted word inside a chapter and save it to practice here!
              </p>
            )}
          </div>

          {/* Live School Homework Due Soon */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Calendar className="h-4 w-4 text-amber-600" />
                Homework Due Soon
              </span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                {dashboard?.homework_due.length ?? 0}
              </span>
            </div>

            {!dashboard?.homework_due.length ? (
              <p className="text-xs text-slate-500">No pending homework from school right now.</p>
            ) : (
              <div className="space-y-2.5">
                {dashboard.homework_due.map((hw) => (
                  <div
                    key={hw.id}
                    className="rounded-2xl border border-amber-100 bg-amber-50/50 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between text-[10px] font-extrabold">
                      <span className="text-indigo-700">{hw.subject}</span>
                      {hw.due_date && (
                        <span className="text-amber-700">Due {hw.due_date.slice(0, 10)}</span>
                      )}
                    </div>
                    <div className="mt-1 font-extrabold text-slate-900">{hw.title}</div>
                    {hw.chapter && (
                      <Link
                        href={`/student/chapters/${hw.chapter.id}`}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-600 hover:underline"
                      >
                        Open Chapter →
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compact Achievements Badge Strip */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
              <Award className="h-4 w-4 text-amber-500" />
              Effort Badges
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { icon: '🔎', name: 'Word Explorer', active: (dashboard?.stats.words_tapped_total ?? 0) >= 1 },
                { icon: '📚', name: 'Vocab Builder', active: vocab.length >= 1 },
                { icon: '🔥', name: '5-Day Streak', active: true },
                { icon: '🏆', name: 'Chapter Star', active: (dashboard?.stats.chapters_completed ?? 0) >= 1 },
              ].map((b) => (
                <div
                  key={b.name}
                  className={`flex items-center gap-2 rounded-2xl border p-2.5 text-[11px] font-extrabold ${
                    b.active
                      ? 'border-amber-200 bg-amber-50/70 text-slate-900'
                      : 'border-slate-100 bg-slate-50 text-slate-400 opacity-60'
                  }`}
                >
                  <span className="text-base">{b.icon}</span>
                  <span className="truncate">{b.name}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
