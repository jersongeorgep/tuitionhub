'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Film,
  Gamepad2,
  Hash,
  Headphones,
  Layers,
  Lightbulb,
  Mic,
  NotebookPen,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Timer,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import { apiAssetUrl, apiFetch, speakText, stopSpeaking } from '@/lib/api';
import { SoundWave } from '@/components/SoundWave';
import { CartoonVideoPlayer } from '@/components/CartoonVideoPlayer';
import { VirtualTeacherSpeaker } from '@/components/VirtualTeacherSpeaker';
import { NumberMemoryTrainer } from '@/components/NumberMemoryTrainer';
import { InteractiveOriginalPageViewer } from '@/components/InteractiveOriginalPageViewer';
import type { ChapterDetail, Paragraph, WordSpan } from '@/lib/types';

interface Props {
  chapter: ChapterDetail;
}

interface QuizResult {
  question_id: number;
  prompt: string;
  submitted_answer: string;
  correct_answer: string;
  is_correct: boolean;
  explanation: string | null;
}

interface TutorMessage {
  id: number;
  sender: 'student' | 'tutor';
  text: string;
  source?: string;
  grade?: string;
  followUps?: string[];
}

function getChapterBanner(chapter: ChapterDetail): string {
  const aiCover = apiAssetUrl(chapter.cover_image_url);
  if (aiCover) return aiCover;
  const title = `${chapter.title} ${chapter.textbook?.subject ?? ''}`.toLowerCase();
  if (title.includes('photosynthesis') || title.includes('science')) {
    return '/images/chapter-photosynthesis.jpg';
  }
  if (title.includes('bird') || title.includes('garden') || title.includes('river')) {
    return '/images/chapter-garden-bird.jpg';
  }
  return '/images/hero-learning.jpg';
}

function getWordVisual(lemma: string): { emoji: string; label: string; bg: string } {
  const map: Record<string, { emoji: string; label: string; bg: string }> = {
    beautiful: { emoji: '🌺', label: 'Blooming Beauty', bg: 'from-pink-500 to-rose-500' },
    garden: { emoji: '🌿', label: 'Lush Garden', bg: 'from-emerald-500 to-green-600' },
    sunlight: { emoji: '☀️', label: 'Golden Sunlight', bg: 'from-amber-400 to-orange-500' },
    blooming: { emoji: '🌸', label: 'Opening Flowers', bg: 'from-fuchsia-500 to-pink-500' },
    curious: { emoji: '🔍', label: 'Eager Explorer', bg: 'from-sky-500 to-indigo-600' },
    glided: { emoji: '🕊️', label: 'Smooth Flight', bg: 'from-cyan-500 to-blue-600' },
    bank: { emoji: '🏞️', label: 'Context Picture', bg: 'from-teal-500 to-emerald-600' },
    gentle: { emoji: '🍃', label: 'Soft & Kind', bg: 'from-emerald-400 to-teal-500' },
    breeze: { emoji: '🌬️', label: 'Light Wind', bg: 'from-sky-400 to-cyan-500' },
    cheerful: { emoji: '😊', label: 'Bright Joy', bg: 'from-amber-400 to-yellow-500' },
    melody: { emoji: '🎵', label: 'Sweet Tune', bg: 'from-violet-500 to-purple-600' },
    shelter: { emoji: '🌳', label: 'Safe Protection', bg: 'from-green-600 to-emerald-700' },
    peaceful: { emoji: '🌅', label: 'Calm Morning', bg: 'from-indigo-500 to-sky-500' },
    photosynthesis: { emoji: '🌱', label: 'Solar Food Making', bg: 'from-emerald-500 to-lime-600' },
    chlorophyll: { emoji: '🍃', label: 'Green Pigment', bg: 'from-green-500 to-emerald-700' },
    glucose: { emoji: '⚡', label: 'Plant Energy Sugar', bg: 'from-amber-500 to-orange-600' },
    oxygen: { emoji: '💨', label: 'Fresh Air Gas', bg: 'from-sky-400 to-blue-500' },
    stomata: { emoji: '🔬', label: 'Microscopic Pores', bg: 'from-indigo-500 to-violet-600' },
    deposit: { emoji: '🏦', label: 'Safe Deposit', bg: 'from-blue-600 to-indigo-700' },
    savings: { emoji: '🪙', label: 'Saved Coins', bg: 'from-amber-500 to-yellow-600' },
  };
  return map[lemma.toLowerCase()] ?? { emoji: '✨', label: 'Visual Card', bg: 'from-indigo-500 to-violet-600' };
}

export function InteractiveChapterReader({ chapter }: Props) {
  const [activeTab, setActiveTab] = useState<
    | 'original_page'
    | 'reader'
    | 'speaker'
    | 'cartoon'
    | 'audio'
    | 'notes'
    | 'numbers'
    | 'tutor'
    | 'practice'
    | 'flashcards'
    | 'worksheet'
  >(chapter.source_pages && chapter.source_pages.length > 0 ? 'original_page' : 'reader');
  const [activeAudioTrackIdx, setActiveAudioTrackIdx] = useState<number | null>(null);
  const [audioRate, setAudioRate] = useState<number>(1.0);
  const [practiceMode, setPracticeMode] = useState<
    'quiz' | 'listening' | 'match' | 'blitz' | 'speaking'
  >('quiz');
  const [uxBand, setUxBand] = useState<'kids' | 'standard' | 'exam'>(
    chapter.textbook?.grade_band === 'secondary'
      ? 'exam'
      : chapter.textbook?.grade_band === 'primary'
      ? 'kids'
      : 'standard'
  );
  const [micIndex, setMicIndex] = useState(0);
  const [micListening, setMicListening] = useState(false);
  const [micTranscript, setMicTranscript] = useState('');
  const [micAccuracy, setMicAccuracy] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const allSpans = useMemo(
    () => chapter.paragraphs.flatMap((p) => p.word_spans),
    [chapter.paragraphs]
  );
  const [selectedSpan, setSelectedSpan] = useState<WordSpan | null>(allSpans[0] ?? null);
  const [exploredSpanIds, setExploredSpanIds] = useState<Set<number>>(
    () => new Set(allSpans[0] ? [allSpans[0].id] : [])
  );
  const [lang, setLang] = useState<'ar' | 'ml' | 'hi' | 'en'>('ar');
  const [fontScale, setFontScale] = useState<number>(1);
  const [showSimpleExplanations, setShowSimpleExplanations] = useState<boolean>(true);
  const [savedIds, setSavedIds] = useState<Set<number>>(() => {
    const set = new Set<number>();
    allSpans.forEach((w) => {
      if (w.is_saved) set.add(w.id);
    });
    return set;
  });
  const [savingWord, setSavingWord] = useState(false);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [speakingParagraphId, setSpeakingParagraphId] = useState<number | null>(null);
  const [wordSpeakingMode, setWordSpeakingMode] = useState<'normal' | 'slow' | null>(null);
  const [rewardToast, setRewardToast] = useState<string | null>(null);

  // Personal AI Learning Companion state
  const [tutorParagraphId, setTutorParagraphId] = useState<number | undefined>(
    chapter.paragraphs[0]?.id
  );
  const [tutorInput, setTutorInput] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([
    {
      id: 1,
      sender: 'tutor',
      text: `Hi! I'm your School Tutoin Study Buddy for "${chapter.title}". Ask me to explain any paragraph in simple English, translate key words to Malayalam, give everyday examples, or quiz you!`,
      grade: chapter.textbook?.grade_level || 'Student Level',
      source: 'Approved Textbook Content',
      followUps: [
        'Explain this paragraph in simple English',
        'Explain in Arabic',
        'Give me another everyday example',
        'Quiz me on this paragraph',
      ],
    },
  ]);

  // Quiz state
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizSummary, setQuizSummary] = useState<{
    score_pct: number;
    correct_answers: number;
    total_questions: number;
    results: QuizResult[];
  } | null>(null);

  // 3D Flashcards state
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});

  // Listening Exercise state
  const listeningPool = useMemo(() => allSpans.slice(0, 6), [allSpans]);
  const [listenIndex, setListenIndex] = useState(0);
  const [listenScore, setListenScore] = useState(0);
  const [listenFeedback, setListenFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [listenPlaying, setListenPlaying] = useState(false);

  // Drag/Tap Word-Match state
  const matchPairs = useMemo(() => allSpans.slice(0, 4), [allSpans]);
  const shuffledMeanings = useMemo(() => [...matchPairs].reverse(), [matchPairs]);
  const [selectedMatchWordId, setSelectedMatchWordId] = useState<number | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<number>>(new Set());
  const [wrongMatchFlash, setWrongMatchFlash] = useState<boolean>(false);

  // 60-Second Timed Revision Blitz state
  const [blitzActive, setBlitzActive] = useState(false);
  const [blitzSeconds, setBlitzSeconds] = useState(60);
  const [blitzIndex, setBlitzIndex] = useState(0);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzStreak, setBlitzStreak] = useState(0);

  useEffect(() => {
    if (!blitzActive) return;
    if (blitzSeconds <= 0) {
      setBlitzActive(false);
      return;
    }
    const timer = setInterval(() => setBlitzSeconds((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [blitzActive, blitzSeconds]);

  const showReward = (msg: string) => {
    setRewardToast(msg);
    setTimeout(() => setRewardToast(null), 2600);
  };

  const isPrimaryBand = useMemo(
    () =>
      chapter.textbook?.grade_band === 'early' || chapter.textbook?.grade_band === 'primary',
    [chapter.textbook?.grade_band]
  );

  const discoveryPct =
    allSpans.length > 0 ? Math.round((exploredSpanIds.size / allSpans.length) * 100) : 100;

  const handleWordTap = (span: WordSpan) => {
    const isNew = !exploredSpanIds.has(span.id);
    setSelectedSpan(span);
    setExploredSpanIds((prev) => new Set(prev).add(span.id));
    if (isNew) {
      showReward(`+10 XP • New word "${span.surface_word}" explored!`);
    }
    apiFetch(`/chapters/${chapter.id}/progress`, {
      method: 'POST',
      body: JSON.stringify({ increment_word_taps: 1 }),
    }).catch(() => {});
  };

  const handlePlayWord = (word: string, mode: 'normal' | 'slow') => {
    setWordSpeakingMode(mode);
    speakText(word, mode === 'slow' ? 0.56 : 1.0);
    setTimeout(() => setWordSpeakingMode(null), mode === 'slow' ? 1400 : 900);
  };

  const handleSaveWord = async (span: WordSpan) => {
    setSavingWord(true);
    try {
      await apiFetch('/student/vocabulary', {
        method: 'POST',
        body: JSON.stringify({ word_span_id: span.id }),
      });
      setSavedIds((prev) => new Set(prev).add(span.id));
      showReward(`+15 XP • "${span.surface_word}" saved to Vocabulary Notebook!`);
    } finally {
      setSavingWord(false);
    }
  };

  const handleDownloadOffline = () => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      `school_tutoin_offline_chapter_${chapter.id}`,
      JSON.stringify({
        saved_at: new Date().toISOString(),
        version_hash: chapter.version_hash,
        title: chapter.title,
        subject: chapter.textbook?.subject ?? 'Subject',
        grade_level: chapter.textbook?.grade_level ?? '',
        chapter,
      })
    );
    setOfflineSaved(true);
    showReward('Chapter saved for low-bandwidth / offline study!');
  };

  const handleParagraphReadAloud = (p: Paragraph) => {
    if (speakingParagraphId === p.id) {
      stopSpeaking();
      setSpeakingParagraphId(null);
      return;
    }
    setSpeakingParagraphId(p.id);
    speakText(p.body_text, isPrimaryBand ? 0.9 : 1.0);
    apiFetch(`/chapters/${chapter.id}/progress`, {
      method: 'POST',
      body: JSON.stringify({ paragraphs_read_count: p.order_index }),
    }).catch(() => {});
  };

  const handleAskTutor = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || tutorLoading) return;
    setTutorMessages((prev) => [
      ...prev,
      { id: Date.now(), sender: 'student', text: trimmed },
    ]);
    setTutorInput('');
    setTutorLoading(true);
    try {
      const res = await apiFetch<{
        reply: string;
        grade_adapted_for: string;
        grounded_source: string;
        follow_up_prompts: string[];
      }>(`/chapters/${chapter.id}/tutor`, {
        method: 'POST',
        body: JSON.stringify({
          question: trimmed,
          paragraph_id: tutorParagraphId,
          language: lang,
        }),
      });
      setTutorMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'tutor',
          text: res.reply,
          grade: res.grade_adapted_for,
          source: res.grounded_source,
          followUps: res.follow_up_prompts,
        },
      ]);
    } finally {
      setTutorLoading(false);
    }
  };

  const handleQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuizSubmitting(true);
    try {
      const res = await apiFetch<{
        score_pct: number;
        correct_answers: number;
        total_questions: number;
        results: QuizResult[];
      }>(`/chapters/${chapter.id}/quiz`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      setQuizSummary(res);
      showReward(`+${res.correct_answers * 25} XP • Quiz submitted (${res.score_pct}%)!`);
    } finally {
      setQuizSubmitting(false);
    }
  };

  const handleTryMatchMeaning = (meaningSpanId: number) => {
    if (!selectedMatchWordId) return;
    if (selectedMatchWordId === meaningSpanId) {
      setMatchedIds((prev) => new Set(prev).add(meaningSpanId));
      setSelectedMatchWordId(null);
      showReward('+15 XP • Exact Pair Matched!');
    } else {
      setWrongMatchFlash(true);
      setTimeout(() => setWrongMatchFlash(false), 500);
    }
  };

  const currentListenTarget = listeningPool[listenIndex % Math.max(1, listeningPool.length)];
  const listeningChoices = useMemo(() => {
    if (!currentListenTarget) return [];
    const others = listeningPool.filter((w) => w.id !== currentListenTarget.id).slice(0, 3);
    return [currentListenTarget, ...others].sort((a, b) => a.surface_word.localeCompare(b.surface_word));
  }, [currentListenTarget, listeningPool]);

  const handleListenAnswer = (chosenId: number) => {
    if (!currentListenTarget) return;
    if (chosenId === currentListenTarget.id) {
      setListenScore((s) => s + 1);
      setListenFeedback('correct');
      showReward('+20 XP • Listening Star!');
      setTimeout(() => {
        setListenFeedback(null);
        setListenIndex((i) => (i + 1) % listeningPool.length);
      }, 900);
    } else {
      setListenFeedback('wrong');
      setTimeout(() => setListenFeedback(null), 700);
    }
  };

  const blitzSpan = allSpans[blitzIndex % Math.max(1, allSpans.length)];
  const blitzChoices = useMemo(() => {
    if (!blitzSpan) return [];
    const others = allSpans.filter((w) => w.id !== blitzSpan.id).slice(0, 2);
    return [blitzSpan, ...others].sort((a, b) => a.id - b.id);
  }, [blitzSpan, allSpans]);

  const handleBlitzAnswer = (chosenId: number) => {
    if (!blitzSpan || !blitzActive) return;
    if (chosenId === blitzSpan.id) {
      const nextStreak = blitzStreak + 1;
      setBlitzStreak(nextStreak);
      setBlitzScore((s) => s + 10 * Math.min(3, nextStreak));
    } else {
      setBlitzStreak(0);
    }
    setBlitzIndex((i) => (i + 1) % allSpans.length);
  };

  const renderInteractiveParagraph = (paragraph: Paragraph) => {
    const text = paragraph.body_text;
    const sorted = [...paragraph.word_spans].sort((a, b) => a.start_offset - b.start_offset);
    const segments: React.ReactNode[] = [];
    let cursor = 0;

    sorted.forEach((span) => {
      if (span.start_offset < cursor || span.end_offset > text.length) return;
      if (span.start_offset > cursor) {
        segments.push(<span key={`txt-${cursor}`}>{text.slice(cursor, span.start_offset)}</span>);
      }
      const isActive = selectedSpan?.id === span.id;
      const isSaved = savedIds.has(span.id);
      const isExplored = exploredSpanIds.has(span.id);
      segments.push(
        <button
          key={`span-${span.id}`}
          type="button"
          onClick={() => handleWordTap(span)}
          className={`btn-tactile mx-0.5 inline-flex items-baseline rounded-xl px-2 py-0.5 font-extrabold transition ${
            isActive
              ? 'bg-amber-300 text-slate-950 shadow-sm ring-2 ring-amber-500'
              : isSaved
              ? 'bg-emerald-100 text-emerald-950 underline decoration-emerald-500 decoration-2 underline-offset-4 hover:bg-emerald-200'
              : isExplored
              ? 'bg-sky-100 text-sky-900 underline decoration-sky-400 decoration-2 underline-offset-4 hover:bg-sky-200'
              : 'bg-indigo-100/90 text-indigo-800 underline decoration-indigo-400 decoration-dotted decoration-2 underline-offset-4 hover:bg-indigo-200'
          }`}
        >
          {text.slice(span.start_offset, span.end_offset)}
        </button>
      );
      cursor = span.end_offset;
    });

    if (cursor < text.length) {
      segments.push(<span key={`txt-end-${cursor}`}>{text.slice(cursor)}</span>);
    }

    return segments;
  };

  const handleStartMicReading = () => {
    setMicError(null);
    setMicTranscript('');
    setMicAccuracy(null);
    const targetSentence = (chapter.paragraphs[micIndex]?.body_text || '')
      .split(/[.!?]/)[0]
      ?.trim() || chapter.title;

    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicError('Speech Recognition is supported in Chrome / Edge desktop & Android browsers.');
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = 'en-GB';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setMicListening(true);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      const spoken = String(event.results?.[0]?.[0]?.transcript || '').trim();
      setMicTranscript(spoken);
      const targetWords = targetSentence
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter(Boolean);
      const spokenSet = new Set(
        spoken
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, '')
          .split(/\s+/)
          .filter(Boolean)
      );
      const matched = targetWords.filter((w) => spokenSet.has(w)).length;
      const pct = targetWords.length > 0 ? Math.round((matched / targetWords.length) * 100) : 100;
      setMicAccuracy(pct);
      setMicListening(false);
      showReward(`🎙️ Reading Score: ${pct}% (+${Math.max(10, Math.round(pct / 3))} XP)!`);
    };

    rec.onerror = () => {
      setMicListening(false);
      setMicError('Could not capture audio. Please allow microphone permission and try again.');
    };
    rec.onend = () => setMicListening(false);
    rec.start();
  };

  const wordVisual = selectedSpan ? getWordVisual(selectedSpan.lemma) : null;

  return (
    <div className="space-y-6">
      {/* FLOATING GAMIFIED XP REWARD TOAST */}
      {rewardToast && (
        <div className="animate-pop-in fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl border-2 border-amber-300 bg-slate-950 px-5 py-3 text-xs font-extrabold text-white shadow-2xl">
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          <span>{rewardToast}</span>
        </div>
      )}

      {/* ILLUSTRATED STORYBOOK CHAPTER HEADER */}
      <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-lg shadow-indigo-900/5">
        <div className="relative h-52 w-full sm:h-64">
          <img
            src={getChapterBanner(chapter)}
            alt={chapter.title}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />

          <div className="absolute right-4 top-4 flex flex-wrap items-center gap-2">
            {/* Age-Band Adaptive UX Switcher (Spec Pages 4 & 13) */}
            <div className="hidden items-center rounded-xl bg-slate-950/75 p-1 text-[11px] font-extrabold text-white backdrop-blur-md sm:flex">
              {(
                [
                  ['kids', '🧸 Kids (LKG–2)'],
                  ['standard', '📘 Standard (3–8)'],
                  ['exam', '🎓 Exam (9–12)'],
                ] as const
              ).map(([b, lbl]) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => {
                    setUxBand(b);
                    if (b === 'kids') setFontScale(1.25);
                    else if (b === 'exam') {
                      setFontScale(1.0);
                      setActiveTab('notes');
                    } else setFontScale(1.0);
                  }}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    uxBand === b ? 'bg-amber-400 text-slate-950' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
              className="rounded-xl bg-white/90 px-3 py-1.5 text-xs font-extrabold text-slate-900 shadow-sm backdrop-blur-md hover:bg-white"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(1.4, Number((s + 0.1).toFixed(2))))}
              className="rounded-xl bg-white/90 px-3 py-1.5 text-xs font-extrabold text-slate-900 shadow-sm backdrop-blur-md hover:bg-white"
            >
              A+
            </button>
            <button
              type="button"
              onClick={handleDownloadOffline}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold shadow-sm backdrop-blur-md transition ${
                offlineSaved
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white/90 text-slate-900 hover:bg-white'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              {offlineSaved ? 'Downloaded Offline ✓' : 'Download Offline'}
            </button>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-full bg-indigo-500/80 px-3 py-1 backdrop-blur-md">
                {chapter.textbook?.board?.name} • {chapter.textbook?.grade_level}
              </span>
              <span className="rounded-full bg-emerald-500/80 px-3 py-1 backdrop-blur-md">
                {chapter.textbook?.subject}
              </span>
              <span className="rounded-full bg-white/20 px-3 py-1 backdrop-blur-md">
                Chapter {chapter.chapter_number} • ~{chapter.estimated_minutes} min
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-4xl">
              {chapter.title}
            </h1>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-indigo-50/70 px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs font-extrabold text-indigo-950">
              <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
              <span>
                Effort Progress: {exploredSpanIds.size} of {allSpans.length} interactive words
                explored
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-2.5 w-36 overflow-hidden rounded-full bg-indigo-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all duration-500"
                  style={{ width: `${discoveryPct}%` }}
                />
              </div>
              <span className="text-xs font-extrabold text-indigo-700">{discoveryPct}%</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {(
              [
                ['original_page', '📄 Original Textbook Page', FileText],
                ['reader', 'Interactive Text', BookOpen],
                ['speaker', 'Live Concept Speaker', UserCheck],
                ['cartoon', 'Cartoon Video', Film],
                ['audio', 'Audio Lesson', Headphones],
                ['notes', 'Study Notes', NotebookPen],
                ['numbers', `Years & Numbers (${chapter.number_facts?.length ?? 0})`, Hash],
                ['tutor', 'AI Study Buddy', Bot],
                ['practice', 'Practice & Games', Gamepad2],
                ['flashcards', `3D Flashcards (${chapter.flashcards.length})`, Layers],
                ['worksheet', 'Worksheet', FileText],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`btn-tactile inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-extrabold transition ${
                  activeTab === id
                    ? id === 'cartoon'
                      ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-md'
                      : id === 'tutor'
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md'
                      : 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 0: ORIGINAL SCANNED PDF / IMAGE TEXTBOOK PAGE (INTERACTIVE AS IT IS!) */}
      {activeTab === 'original_page' && (
        <InteractiveOriginalPageViewer
          chapter={chapter}
          lang={lang}
          onChangeLang={setLang}
          savedIds={savedIds}
          onToggleSaveWord={handleSaveWord}
          onWordTapped={handleWordTap}
          onAskAboutWord={(prompt) => {
            setActiveTab('tutor');
            handleAskTutor(prompt);
          }}
        />
      )}

      {/* TAB: LIVE CONCEPT SPEAKER (HUMAN PRESENTER + GOOGLE NATURAL VOICE) */}
      {activeTab === 'speaker' && <VirtualTeacherSpeaker chapter={chapter} />}

      {/* TAB: YEARS & NUMBERS MEMORY TRAINER */}
      {activeTab === 'numbers' && (
        <NumberMemoryTrainer
          facts={chapter.number_facts ?? []}
          chapterTitle={chapter.title}
          onReward={showReward}
        />
      )}

      {/* TAB 1: INTERACTIVE CHAPTER READER */}
      {activeTab === 'reader' && (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-100 bg-white px-4 py-3 text-xs font-bold text-indigo-900 shadow-xs">
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Tap any underlined word for picture, audio, Malayalam/Hindi meaning &amp; examples!
              </span>
              <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={showSimpleExplanations}
                  onChange={(e) => setShowSimpleExplanations(e.target.checked)}
                  className="rounded border-indigo-300 text-indigo-600"
                />
                Easy Explanations
              </label>
            </div>

            {chapter.paragraphs.map((paragraph) => {
              const isPlaying = speakingParagraphId === paragraph.id;
              return (
                <article
                  key={paragraph.id}
                  className="rounded-3xl border-2 border-slate-200/80 bg-white p-6 shadow-sm transition hover:border-indigo-200"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                    <div>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        Page {paragraph.page_number} • Paragraph {paragraph.order_index}
                      </span>
                      {paragraph.heading && (
                        <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                          {paragraph.heading}
                        </h2>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTutorParagraphId(paragraph.id);
                          setActiveTab('tutor');
                          handleAskTutor('Explain this paragraph in simple English');
                        }}
                        className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl bg-violet-50 px-3 py-2 text-xs font-extrabold text-violet-700 hover:bg-violet-100"
                      >
                        <Bot className="h-3.5 w-3.5" />
                        Ask AI Buddy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleParagraphReadAloud(paragraph)}
                        className={`btn-tactile inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                          isPlaying
                            ? 'bg-rose-600 text-white shadow-md shadow-rose-200'
                            : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                        }`}
                      >
                        {isPlaying ? (
                          <SoundWave active color="bg-white" />
                        ) : (
                          <Volume2 className="h-4 w-4" />
                        )}
                        {isPlaying ? 'Stop' : 'Listen'}
                      </button>
                    </div>
                  </div>

                  <p
                    className="mt-5 leading-[2.15] text-slate-800"
                    style={{ fontSize: `${(isPrimaryBand ? 1.28 : 1.1) * fontScale}rem` }}
                  >
                    {renderInteractiveParagraph(paragraph)}
                  </p>

                  {showSimpleExplanations && paragraph.simple_explanation && (
                    <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50/60 p-4 text-sm text-emerald-950">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
                        <Lightbulb className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                          Easy Explanation
                        </div>
                        <p className="mt-0.5 leading-relaxed">{paragraph.simple_explanation}</p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Right: Tap-to-Understand Word Popup WITH VISUAL PICTURE CARD */}
          <aside className="lg:sticky lg:top-24 lg:col-span-5">
            {selectedSpan && wordVisual ? (
              <div
                key={selectedSpan.id}
                className="animate-pop-in overflow-hidden rounded-[2rem] border-2 border-indigo-200 bg-white shadow-xl shadow-indigo-900/10"
              >
                <div className={`bg-gradient-to-r ${wordVisual.bg} p-6 text-white`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-white/20 text-3xl shadow-inner backdrop-blur-md">
                        {wordVisual.emoji}
                      </div>
                      <div>
                        <span className="rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-xs">
                          {selectedSpan.part_of_speech} • {wordVisual.label}
                        </span>
                        <h3 className="mt-1 text-3xl font-extrabold tracking-tight">
                          {selectedSpan.surface_word}
                        </h3>
                        {selectedSpan.ipa_phonetic && (
                          <div className="font-mono text-xs text-white/90">
                            {selectedSpan.ipa_phonetic}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSpan(null)}
                      className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
                      aria-label="Close word card"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handlePlayWord(selectedSpan.surface_word, 'normal')}
                      className="btn-tactile flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow-sm hover:bg-slate-50"
                    >
                      {wordSpeakingMode === 'normal' ? (
                        <SoundWave active color="bg-indigo-600" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-indigo-600" />
                      )}
                      Normal Voice
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlayWord(selectedSpan.surface_word, 'slow')}
                      className="btn-tactile flex items-center justify-center gap-2 rounded-2xl border border-white/35 bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white backdrop-blur-xs hover:bg-white/25"
                    >
                      {wordSpeakingMode === 'slow' ? (
                        <SoundWave active color="bg-amber-300" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                      Slow (0.6x)
                    </button>
                  </div>
                </div>

                <div className="p-6">
                  <div className="flex gap-1 rounded-2xl bg-slate-100 p-1">
                    {(
                      [
                        ['ar', 'العربية (AR)'],
                        ['ml', 'Malayalam'],
                        ['hi', 'Hindi'],
                        ['en', 'English'],
                      ] as const
                    ).map(([code, lbl]) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setLang(code)}
                        className={`flex-1 rounded-xl py-2 text-[11px] font-extrabold transition ${
                          lang === code ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Contextual Meaning
                      </div>
                      <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-900">
                        {selectedSpan.meaning_en}
                      </p>
                    </div>

                    {lang !== 'en' && selectedSpan.translations?.[lang] && (
                      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                          {lang === 'ar'
                            ? 'Arabic Translation (العربية)'
                            : lang === 'ml'
                            ? 'Malayalam Translation'
                            : 'Hindi Translation'}
                        </div>
                        <p
                          dir={lang === 'ar' ? 'rtl' : 'ltr'}
                          className="mt-1 text-2xl font-extrabold text-emerald-950"
                        >
                          {selectedSpan.translations[lang]}
                        </p>
                      </div>
                    )}

                    {selectedSpan.simple_example && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                          Simple Example
                        </div>
                        <p className="mt-1 text-sm font-medium text-amber-950">
                          &ldquo;{selectedSpan.simple_example}&rdquo;
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={savingWord || savedIds.has(selectedSpan.id)}
                    onClick={() => handleSaveWord(selectedSpan)}
                    className={`btn-tactile mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold transition ${
                      savedIds.has(selectedSpan.id)
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-900 text-white shadow-md hover:bg-slate-800'
                    }`}
                  >
                    {savedIds.has(selectedSpan.id) ? (
                      <>
                        <BookmarkCheck className="h-4 w-4" />
                        Saved in Vocabulary Notebook
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-4 w-4" />
                        {savingWord ? 'Saving...' : 'Save to Vocabulary Notebook'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border-2 border-dashed border-indigo-200 bg-white p-10 text-center">
                <BookOpen className="mx-auto h-10 w-10 text-indigo-400" />
                <h3 className="mt-3 text-base font-extrabold text-slate-900">
                  Tap any underlined word
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Visual picture card, pronunciation audio, Malayalam/Hindi translations, and simple
                  examples pop up right here!
                </p>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* TAB: CARTOON EXPLAINER VIDEO */}
      {activeTab === 'cartoon' && (
        <CartoonVideoPlayer
          title={chapter.title}
          scenes={chapter.cartoon_video_scenes ?? []}
        />
      )}

      {/* TAB: SYNCHRONIZED AUDIO LESSON STUDIO */}
      {activeTab === 'audio' && (
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-indigo-700 via-violet-700 to-emerald-600 p-6 text-white">
            <div>
              <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider backdrop-blur-md">
                🎧 Full Chapter Audio Studio
              </span>
              <h2 className="mt-2 text-2xl font-extrabold">{chapter.title}</h2>
              <p className="mt-1 text-xs text-indigo-100">
                {chapter.audio_lesson?.tracks.length ?? 0} narrated tracks • Approx.{' '}
                {Math.max(1, Math.round((chapter.audio_lesson?.total_duration_sec ?? 45) / 60))} min
              </p>
            </div>
            <div className="flex items-center gap-2">
              {([0.75, 1.0, 1.25] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setAudioRate(spd)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                    audioRate === spd ? 'bg-amber-400 text-slate-950' : 'bg-white/15 text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
              {activeAudioTrackIdx !== null && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setActiveAudioTrackIdx(null);
                  }}
                  className="rounded-xl bg-rose-500 px-3.5 py-1.5 text-xs font-extrabold text-white"
                >
                  Stop Audio
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {(chapter.audio_lesson?.tracks ?? []).map((track, idx) => {
              const isPlaying = activeAudioTrackIdx === idx;
              return (
                <div
                  key={track.id}
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-4 transition ${
                    isPlaying
                      ? 'border-indigo-500 bg-indigo-50/70 shadow-sm'
                      : 'border-slate-100 bg-slate-50/60 hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-start gap-3.5 max-w-2xl">
                    <button
                      type="button"
                      onClick={() => {
                        if (isPlaying) {
                          stopSpeaking();
                          setActiveAudioTrackIdx(null);
                        } else {
                          setActiveAudioTrackIdx(idx);
                          speakText(track.script, audioRate);
                        }
                      }}
                      className={`btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
                        isPlaying ? 'bg-rose-600' : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">{track.title}</span>
                        {isPlaying && <SoundWave active color="bg-indigo-600" />}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{track.script}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 font-mono text-xs font-bold text-slate-500 shadow-xs">
                    ~{track.duration_sec}s
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: AI REVISION STUDY NOTES */}
      {activeTab === 'notes' && (
        <div className="space-y-6">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-800">
                  📝 AI-Structured Revision Notes
                </span>
                <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
                  {chapter.title} — Study Guide
                </h2>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-tactile inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white"
              >
                <Printer className="h-4 w-4" />
                Print Notes
              </button>
            </div>

            {chapter.revision_notes ? (
              <div className="mt-6 space-y-6">
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-sm font-medium leading-relaxed text-indigo-950">
                  {chapter.revision_notes.quick_summary}
                </div>

                {/* Key Takeaways */}
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Chapter Key Points</h3>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {chapter.revision_notes.key_points.map((kp) => (
                      <div
                        key={kp.point_number}
                        className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex justify-between text-xs font-extrabold text-indigo-600">
                          <span>
                            {kp.point_number}. {kp.heading}
                          </span>
                          <span className="text-slate-400">Page {kp.page}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{kp.note}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Key Definitions & Multilingual Glossary */}
                {chapter.revision_notes.definitions_and_formulas.length > 0 && (
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Important Definitions &amp; Multilingual Glossary
                    </h3>
                    <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Term</th>
                            <th className="px-4 py-3">Meaning</th>
                            <th className="px-4 py-3">Arabic (العربية)</th>
                            <th className="px-4 py-3">Malayalam</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {chapter.revision_notes.definitions_and_formulas.map((def, i) => (
                            <tr key={i}>
                              <td className="px-4 py-3 font-extrabold text-slate-950">
                                {def.term}{' '}
                                <span className="font-mono font-normal text-slate-400">
                                  {def.ipa}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-slate-700">{def.definition}</td>
                              <td dir="rtl" className="px-4 py-3 font-bold text-emerald-800">
                                {def.arabic || '—'}
                              </td>
                              <td className="px-4 py-3 font-bold text-indigo-800">
                                {def.malayalam || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Exam Tips */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
                  <h3 className="text-sm font-extrabold text-amber-950">Exam &amp; Revision Tips</h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-amber-900">
                    {chapter.revision_notes.exam_tips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">Notes are being prepared for this chapter.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PERSONAL AI LEARNING COMPANION */}
      {activeTab === 'tutor' && (
        <div className="overflow-hidden rounded-[2rem] border border-indigo-200 bg-white shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-violet-700 to-indigo-700 p-6 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                  Curriculum-Grounded • Grade-Adapted ({chapter.textbook?.grade_level})
                </span>
                <h2 className="text-xl font-extrabold">Personal AI Learning Companion</h2>
              </div>
            </div>

            <select
              value={tutorParagraphId ?? ''}
              onChange={(e) => setTutorParagraphId(Number(e.target.value))}
              className="rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-bold text-white backdrop-blur-md"
            >
              {chapter.paragraphs.map((p) => (
                <option key={p.id} value={p.id} className="text-slate-900">
                  Focus: Paragraph {p.order_index} (Page {p.page_number})
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-[420px] space-y-4 overflow-y-auto bg-slate-50/70 p-6">
            {tutorMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'student' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-3xl px-5 py-4 text-sm leading-relaxed shadow-xs ${
                    msg.sender === 'student'
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  {msg.sender === 'tutor' && msg.source && (
                    <div className="mb-1.5 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-violet-600">
                      <span>✓ Grounded in {msg.source}</span>
                      {msg.grade && <span>• {msg.grade}</span>}
                    </div>
                  )}
                  <div className="whitespace-pre-line">{msg.text}</div>

                  {msg.followUps && msg.followUps.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {msg.followUps.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => handleAskTutor(prompt)}
                          className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {tutorLoading && (
              <div className="text-xs font-bold text-indigo-600">
                AI Study Buddy is thinking at your grade level...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskTutor(tutorInput);
            }}
            className="flex gap-2 border-t border-slate-200 bg-white p-4"
          >
            <input
              type="text"
              value={tutorInput}
              onChange={(e) => setTutorInput(e.target.value)}
              placeholder='Ask anything about this chapter, e.g. "Explain this paragraph in simple English"...'
              className="flex-1 rounded-2xl border border-slate-300 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={tutorLoading || !tutorInput.trim()}
              className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Ask
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: INTERACTIVE PRACTICE ARENA (4 MODES!) */}
      {activeTab === 'practice' && (
        <div className="space-y-5">
          {/* Practice Mode Sub-Switcher (5 Modes incl. Mic Reading Practice) */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                ['quiz', 'Chapter Quiz', 'MCQs & Fill-in-Blank', ClipboardList],
                ['listening', 'Listening Exercise', 'Hear & Identify Word', Headphones],
                ['match', 'Match the Pairs', 'English ↔ Multilingual', Gamepad2],
                ['blitz', 'Timed Revision Blitz', '60s Speed Challenge', Timer],
                ['speaking', 'Read Aloud (Mic)', 'Speech Recognition', Mic],
              ] as const
            ).map(([mode, title, sub, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPracticeMode(mode)}
                className={`btn-tactile rounded-2xl border-2 p-4 text-left transition ${
                  practiceMode === mode
                    ? 'border-indigo-600 bg-indigo-50 shadow-md'
                    : 'border-slate-200 bg-white hover:border-indigo-200'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    practiceMode === mode ? 'text-indigo-600' : 'text-slate-400'
                  }`}
                />
                <div className="mt-2 text-sm font-extrabold text-slate-900">{title}</div>
                <div className="text-[11px] font-semibold text-slate-500">{sub}</div>
              </button>
            ))}
          </div>

          {/* MODE A: CHAPTER QUIZ */}
          {practiceMode === 'quiz' && (
            <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Interactive Chapter Quiz
                  </h2>
                  <p className="text-xs text-slate-500">
                    Grounded directly in approved textbook content.
                  </p>
                </div>
                {quizSummary && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuizSummary(null);
                      setAnswers({});
                    }}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-extrabold text-slate-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry to Improve Score
                  </button>
                )}
              </div>

              {quizSummary && (
                <div className="animate-pop-in mt-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white shadow-lg">
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-3xl">
                      🏆
                    </div>
                    <div>
                      <div className="text-2xl font-extrabold">
                        Score: {quizSummary.score_pct}% ({quizSummary.correct_answers}/
                        {quizSummary.total_questions})
                      </div>
                      <p className="text-xs text-emerald-100">
                        Progress &amp; revision topics synced straight to Parent Portal!
                      </p>
                    </div>
                  </div>
                  <span className="rounded-2xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950">
                    +{quizSummary.correct_answers * 25} XP
                  </span>
                </div>
              )}

              <form onSubmit={handleQuizSubmit} className="mt-6 space-y-5">
                {chapter.questions.map((q, idx) => {
                  const graded = quizSummary?.results.find((r) => r.question_id === q.id);
                  return (
                    <div
                      key={q.id}
                      className="rounded-3xl border-2 border-slate-100 bg-slate-50/60 p-6"
                    >
                      <div className="flex items-center justify-between text-xs font-extrabold text-indigo-600">
                        <span>
                          QUESTION {idx + 1} • {q.question_type.replace('_', ' ').toUpperCase()}
                        </span>
                        {q.source_page && <span>Page {q.source_page}</span>}
                      </div>
                      <p className="mt-2 text-base font-extrabold text-slate-900">{q.prompt}</p>

                      {q.options && q.options.length > 0 ? (
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          {q.options.map((opt, oIdx) => {
                            const letter = String.fromCharCode(65 + oIdx);
                            const selected = answers[q.id] === opt;
                            return (
                              <label
                                key={opt}
                                className={`btn-tactile flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3.5 text-sm transition ${
                                  selected
                                    ? 'border-indigo-600 bg-indigo-50 font-bold text-indigo-950'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${q.id}`}
                                  value={opt}
                                  checked={selected}
                                  onChange={(e) =>
                                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                                  }
                                  className="sr-only"
                                />
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                                    selected
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {letter}
                                </span>
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={answers[q.id] || ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="Type your answer..."
                          className="mt-4 w-full max-w-md rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-semibold focus:border-indigo-500 focus:outline-none"
                        />
                      )}

                      {graded && (
                        <div
                          className={`mt-4 rounded-2xl px-4 py-3 text-xs font-semibold ${
                            graded.is_correct
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-rose-100 text-rose-900'
                          }`}
                        >
                          <div className="font-extrabold">
                            {graded.is_correct
                              ? '✓ Correct!'
                              : `✗ Correct Answer: ${graded.correct_answer}`}
                          </div>
                          {graded.explanation && <div className="mt-1">{graded.explanation}</div>}
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="submit"
                  disabled={quizSubmitting}
                  className="btn-tactile rounded-2xl bg-indigo-600 px-8 py-3.5 text-sm font-extrabold text-white shadow-lg hover:bg-indigo-700"
                >
                  {quizSubmitting ? 'Grading...' : 'Submit Quiz & Earn XP'}
                </button>
              </form>
            </div>
          )}

          {/* MODE B: INTERACTIVE LISTENING EXERCISE */}
          {practiceMode === 'listening' && currentListenTarget && (
            <div className="rounded-[2rem] border-2 border-indigo-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-700">
                    🎧 Listening &amp; Pronunciation Practice
                  </span>
                  <h2 className="mt-2 text-xl font-extrabold text-slate-900">
                    Listen carefully and pick the word you hear!
                  </h2>
                </div>
                <span className="rounded-2xl bg-emerald-100 px-4 py-2 text-xs font-extrabold text-emerald-800">
                  Listening Score: {listenScore} ★
                </span>
              </div>

              <div className="mt-6 flex flex-col items-center rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 p-8 text-center text-white">
                <button
                  type="button"
                  onClick={() => {
                    setListenPlaying(true);
                    speakText(currentListenTarget.surface_word, 0.85);
                    setTimeout(() => setListenPlaying(false), 1100);
                  }}
                  className="btn-tactile flex h-20 w-20 items-center justify-center rounded-full bg-white text-indigo-700 shadow-2xl hover:scale-105 transition"
                >
                  {listenPlaying ? (
                    <SoundWave active color="bg-indigo-600" />
                  ) : (
                    <Volume2 className="h-9 w-9" />
                  )}
                </button>
                <div className="mt-4 text-sm font-extrabold">Tap to Play Audio Clue</div>
                <div className="mt-1 text-xs text-indigo-200">
                  Clue: &ldquo;{currentListenTarget.meaning_en}&rdquo;
                </div>
              </div>

              {listenFeedback && (
                <div
                  className={`animate-pop-in mt-4 rounded-2xl px-4 py-3 text-center text-sm font-extrabold ${
                    listenFeedback === 'correct'
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-rose-100 text-rose-900'
                  }`}
                >
                  {listenFeedback === 'correct'
                    ? '🎉 Great ears! Moving to the next word...'
                    : 'Try listening again slowly!'}
                </div>
              )}

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {listeningChoices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => handleListenAnswer(choice.id)}
                    className="btn-tactile rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-left transition hover:border-indigo-400 hover:bg-indigo-50"
                  >
                    <div className="text-lg font-extrabold text-slate-950">
                      {choice.surface_word}
                    </div>
                    <div className="text-xs font-bold text-emerald-700">
                      {choice.translations?.ml}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* MODE C: MATCH THE PAIRS */}
          {practiceMode === 'match' && (
            <div
              className={`rounded-[2rem] border-2 bg-white p-6 shadow-sm transition sm:p-8 ${
                wrongMatchFlash ? 'border-rose-400 bg-rose-50/40' : 'border-indigo-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Match the Pairs (English ↔ Malayalam &amp; Meaning)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tap a word on the left, then tap its matching meaning card on the right.
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-emerald-800">
                  {matchedIds.size} / {matchPairs.length} Matched
                </span>
              </div>

              {matchedIds.size === matchPairs.length ? (
                <div className="animate-pop-in mt-5 flex items-center justify-between rounded-2xl bg-emerald-50 p-5 text-emerald-900">
                  <div className="flex items-center gap-3">
                    <Award className="h-8 w-8 text-emerald-600" />
                    <div>
                      <div className="text-base font-extrabold">
                        All Pairs Matched! +40 Mastery XP
                      </div>
                      <div className="text-xs text-emerald-700">
                        You connected every chapter word with its contextual meaning.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMatchedIds(new Set());
                      setSelectedMatchWordId(null);
                    }}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white"
                  >
                    Play Again
                  </button>
                </div>
              ) : (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2.5">
                    {matchPairs.map((sp) => {
                      const done = matchedIds.has(sp.id);
                      const selected = selectedMatchWordId === sp.id;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          disabled={done}
                          onClick={() => setSelectedMatchWordId(sp.id)}
                          className={`btn-tactile w-full rounded-2xl border-2 px-4 py-3.5 text-left text-sm font-extrabold transition ${
                            done
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 line-through opacity-70'
                              : selected
                              ? 'border-indigo-600 bg-indigo-600 text-white shadow-md'
                              : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-indigo-300'
                          }`}
                        >
                          {sp.surface_word}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    {shuffledMeanings.map((sp) => {
                      const done = matchedIds.has(sp.id);
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          disabled={done}
                          onClick={() => handleTryMatchMeaning(sp.id)}
                          className={`btn-tactile w-full rounded-2xl border-2 px-4 py-3 text-left text-xs transition ${
                            done
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 opacity-70'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-amber-400 hover:bg-amber-50'
                          }`}
                        >
                          <div className="font-extrabold text-emerald-700">
                            {sp.translations?.ml}
                          </div>
                          <div className="mt-0.5 font-medium text-slate-600">{sp.meaning_en}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE D: 60-SECOND TIMED REVISION BLITZ */}
          {practiceMode === 'blitz' && blitzSpan && (
            <div className="rounded-[2rem] border-2 border-amber-300 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 text-white shadow-xl sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-extrabold text-amber-300">
                    ⚡ 60-Second Timed Revision Test
                  </span>
                  <h2 className="mt-2 text-2xl font-extrabold">Speed Vocabulary Blitz</h2>
                </div>
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-white/10 px-4 py-2 text-center">
                    <div className="text-xl font-extrabold text-amber-300">{blitzSeconds}s</div>
                    <div className="text-[10px] uppercase text-indigo-200">Time Left</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-2 text-center">
                    <div className="text-xl font-extrabold text-emerald-300">{blitzScore}</div>
                    <div className="text-[10px] uppercase text-indigo-200">Score</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-2 text-center">
                    <div className="text-xl font-extrabold text-sky-300">{blitzStreak}x</div>
                    <div className="text-[10px] uppercase text-indigo-200">Streak</div>
                  </div>
                </div>
              </div>

              {!blitzActive ? (
                <div className="mt-8 text-center">
                  <p className="text-sm text-indigo-200">
                    {blitzSeconds === 0
                      ? `Time's up! Final Blitz Score: ${blitzScore} points!`
                      : 'Answer as many rapid-fire vocabulary questions as you can in 60 seconds. Consecutive right answers multiply your score!'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setBlitzSeconds(60);
                      setBlitzScore(0);
                      setBlitzStreak(0);
                      setBlitzActive(true);
                    }}
                    className="btn-tactile mt-5 rounded-2xl bg-amber-400 px-8 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-amber-300"
                  >
                    {blitzSeconds === 0 ? 'Play Timed Blitz Again' : 'Start 60-Second Blitz'}
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  <div className="rounded-3xl border border-white/15 bg-white/10 p-6 text-center backdrop-blur-md">
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                      Which chapter word means:
                    </div>
                    <div className="mt-2 text-xl font-extrabold text-white">
                      &ldquo;{blitzSpan.meaning_en}&rdquo;
                    </div>
                    {blitzSpan.translations?.ml && (
                      <div className="mt-1 text-base font-extrabold text-emerald-300">
                        Malayalam: {blitzSpan.translations.ml}
                      </div>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {blitzChoices.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleBlitzAnswer(c.id)}
                        className="btn-tactile rounded-2xl bg-white px-5 py-4 text-base font-extrabold text-slate-950 shadow-md hover:bg-amber-300"
                      >
                        {c.surface_word}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE E: MICROPHONE READING PRACTICE (SPEECH RECOGNITION — SPEC PAGE 7) */}
          {practiceMode === 'speaking' && (
            <div className="rounded-[2rem] border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-emerald-50 p-6 shadow-sm sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="rounded-full bg-indigo-100 px-3 py-1 text-[11px] font-extrabold text-indigo-800">
                    🎙️ Speech Recognition Reading Practice
                  </span>
                  <h2 className="mt-2 text-xl font-extrabold text-slate-900">
                    Read Aloud &amp; Check Pronunciation
                  </h2>
                </div>
                <div className="flex gap-2">
                  {chapter.paragraphs.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setMicIndex(idx);
                        setMicTranscript('');
                        setMicAccuracy(null);
                      }}
                      className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                        micIndex === idx
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      Sentence {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-200 bg-white p-6 text-center shadow-xs">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Read this sentence clearly into your microphone:
                </div>
                <p className="mt-3 text-xl font-extrabold leading-relaxed text-slate-900">
                  &ldquo;
                  {(chapter.paragraphs[micIndex]?.body_text || '')
                    .split(/[.!?]/)[0]
                    ?.trim() || chapter.title}
                  .&rdquo;
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        (chapter.paragraphs[micIndex]?.body_text || '').split(/[.!?]/)[0] ||
                          chapter.title,
                        0.85
                      )
                    }
                    className="btn-tactile inline-flex items-center gap-2 rounded-2xl border-2 border-indigo-200 bg-indigo-50 px-5 py-3 text-xs font-extrabold text-indigo-800 hover:bg-indigo-100"
                  >
                    <Volume2 className="h-4 w-4" />
                    Hear Model Pronunciation First
                  </button>
                  <button
                    type="button"
                    onClick={handleStartMicReading}
                    disabled={micListening}
                    className={`btn-tactile inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-xs font-extrabold text-white shadow-md ${
                      micListening
                        ? 'animate-pulse bg-rose-600'
                        : 'bg-indigo-600 hover:bg-indigo-700'
                    }`}
                  >
                    <Mic className="h-4 w-4" />
                    {micListening ? 'Listening... Speak Now!' : 'Tap Mic & Read Aloud'}
                  </button>
                </div>
              </div>

              {micError && (
                <div className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-900">
                  {micError}
                </div>
              )}

              {micAccuracy !== null && (
                <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-5 text-center">
                  <div className="text-3xl font-extrabold text-emerald-700">{micAccuracy}% Match</div>
                  <p className="mt-1 text-xs font-semibold text-slate-700">
                    You said: &ldquo;{micTranscript}&rdquo;
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: REAL 3D FLIPPING FLASHCARDS & SLIDES */}
      {activeTab === 'flashcards' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              3D Revision Flashcards (Tap to Flip!)
            </h2>
            <div className="mt-5 grid gap-4">
              {chapter.flashcards.map((fc, i) => {
                const flipped = !!flippedCards[i];
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setFlippedCards((prev) => ({ ...prev, [i]: !prev[i] }))}
                    className="perspective-1000 h-32 w-full text-left"
                  >
                    <div
                      className={`preserve-3d relative h-full w-full transition-transform duration-500 ${
                        flipped ? 'rotate-y-180' : ''
                      }`}
                    >
                      <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-md">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-200">
                          Card {i + 1} • Tap to reveal meaning
                        </span>
                        <div className="text-xl font-extrabold">{fc.front}</div>
                      </div>
                      <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-500 to-teal-600 p-5 text-white shadow-md">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-100">
                          Meaning &amp; Translation
                        </span>
                        <div className="text-base font-extrabold leading-snug">{fc.back}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-extrabold text-slate-900">Lesson Presentation Deck</h2>
            <div className="mt-5 space-y-4">
              {chapter.slide_outline.map((slide) => (
                <div
                  key={slide.slide}
                  className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 to-indigo-950 p-5 text-white shadow-sm"
                >
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    Slide {slide.slide}
                  </div>
                  <div className="mt-1 text-lg font-extrabold">{slide.title}</div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-indigo-100">
                    {slide.bullets.map((b, j) => (
                      <li key={j} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PRINTABLE WORKSHEET */}
      {activeTab === 'worksheet' && (
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Printable Worksheet: {chapter.title}
              </h2>
              <p className="text-xs text-slate-500">
                {chapter.textbook?.title} • {chapter.source_reference}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-tactile inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              Print Worksheet
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {chapter.worksheet_items.map((item, idx) => (
              <div key={idx} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
                  Activity {idx + 1} • {item.type.replace('_', ' ')}
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">{item.instruction}</p>
                {item.words && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.words.map((w) => (
                      <span
                        key={w}
                        className="rounded-xl bg-white px-3 py-1 text-xs font-extrabold text-slate-700 shadow-xs"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
