'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Flame,
  GraduationCap,
  Languages,
  Layers,
  ShieldCheck,
  Sparkles,
  Star,
  UploadCloud,
  Users,
  Volume2,
} from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { speakText } from '@/lib/api';
import { SoundWave } from '@/components/SoundWave';
import { LearningStoriesBar } from '@/components/LearningStoriesBar';

const HERO_DEMO_WORDS: Record<
  string,
  {
    word: string;
    pos: string;
    ipa: string;
    en: string;
    ar: string;
    ml: string;
    hi: string;
    example: string;
    emoji: string;
  }
> = {
  beautiful: {
    word: 'beautiful',
    pos: 'adjective',
    ipa: '/ˈbjuːtɪfəl/',
    en: 'Very pretty or pleasing to see.',
    ar: 'جميل',
    ml: 'മനോഹരമായ',
    hi: 'सुंदर',
    example: 'The Doha garden has beautiful flowers.',
    emoji: '🌺',
  },
  garden: {
    word: 'garden',
    pos: 'noun',
    ipa: '/ˈɡɑːrdən/',
    en: 'A piece of land where flowers, palms, or plants grow.',
    ar: 'حديقة',
    ml: 'പൂന്തോട്ടം',
    hi: 'बगीचा',
    example: 'Families stroll in the green garden at Aspire Park.',
    emoji: '🌿',
  },
  river: {
    word: 'river',
    pos: 'noun',
    ipa: '/ˈrɪvər/',
    en: 'A large natural stream of fresh water flowing toward the sea.',
    ar: 'نهر',
    ml: 'നദി',
    hi: 'नदी',
    example: 'Boats sail gently across the wide river.',
    emoji: '🌊',
  },
  bank: {
    word: 'bank',
    pos: 'noun (river context)',
    ipa: '/bæŋk/',
    en: 'The raised land along the side of a river — not a financial bank!',
    ar: 'ضفة النهر',
    ml: 'നദീതീരം',
    hi: 'नदी का किनारा',
    example: 'The little bird rested on the grassy river bank.',
    emoji: '🏞️',
  },
};

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Upload Textbook',
    badge: 'PDF / Images',
    desc: 'Admin uploads textbook pages and tags Board, Syllabus, Publisher, Class, and Language.',
    preview: 'SCERT Kerala • Class 4 English • Unit 1 (Pages 8–10)',
  },
  {
    step: '02',
    title: 'OCR & Extraction',
    badge: 'Smart Parser',
    desc: 'Extracts clean paragraphs, page numbers, headings, and visual diagram references automatically.',
    preview: '3 paragraphs detected • Page anchors verified',
  },
  {
    step: '03',
    title: 'Contextual AI Spans',
    badge: 'Offset Anchored',
    desc: 'Generates meanings anchored to exact sentence offsets so "river bank" vs "town bank" never collide.',
    preview: 'bank [offset 58..62] → നദീതീരം (river edge)',
  },
  {
    step: '04',
    title: 'Audio & Worksheets',
    badge: 'TTS + Quizzes',
    desc: 'Creates IPA phonetics, Normal/Slow audio, MCQs, 3D flashcards, slides, and printable worksheets.',
    preview: '13 word cards • 4 MCQs • 3 worksheet drills',
  },
  {
    step: '05',
    title: 'Teacher Review Gate',
    badge: 'Human Approved',
    desc: 'Chapters stay safely locked in review until a teacher checks accuracy, translations, and clicks Publish.',
    preview: 'Status: in_review → APPROVED & PUBLISHED ✓',
  },
];

export default function HomePage() {
  const { demoLogin } = useAuth();
  const { formatMoney } = useCurrency();
  const router = useRouter();
  const [selectedWord, setSelectedWord] = useState<string>('beautiful');
  const [exploredWords, setExploredWords] = useState<string[]>(['beautiful']);
  const [langTab, setLangTab] = useState<'ar' | 'ml' | 'hi' | 'en'>('ar');
  const [speakingMode, setSpeakingMode] = useState<'normal' | 'slow' | null>(null);
  const [activePipeline, setActivePipeline] = useState<number>(2);
  const [loadingRole, setLoadingRole] = useState<string | null>(null);

  const activeDemo = HERO_DEMO_WORDS[selectedWord];
  const xpEarned = exploredWords.length * 10;

  const handleSelectDemoWord = (key: string) => {
    setSelectedWord(key);
    if (!exploredWords.includes(key)) {
      setExploredWords((prev) => [...prev, key]);
    }
  };

  const playDemoAudio = (mode: 'normal' | 'slow') => {
    setSpeakingMode(mode);
    speakText(activeDemo.word, mode === 'slow' ? 0.58 : 1.0);
    setTimeout(() => setSpeakingMode(null), mode === 'slow' ? 1400 : 900);
  };

  const launchDemo = async (email: string, route: string) => {
    setLoadingRole(email);
    try {
      await demoLogin(email);
      router.push(route);
    } finally {
      setLoadingRole(null);
    }
  };

  return (
    <div className="bg-[#f0f2f5]">
      {/* INSTAGRAM-INSPIRED QUICK LEARNING STORIES STRIP AT TOP OF HOME */}
      <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        <LearningStoriesBar title="Tap a Learning Story — Familiar Like Instagram, Built 100% for Study" />
      </section>

      {/* VIBRANT GRAPHIC-RICH HERO */}
      <section className="relative mx-auto mt-5 max-w-7xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-emerald-950 text-white shadow-2xl sm:mx-6 lg:mx-auto">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-emerald-400/25 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-bold text-emerald-200 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Qatar &amp; GCC • Cambridge • IB • British • Qatar MOEHE • CBSE Intl
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-[3.3rem] lg:leading-[1.1]">
                Learn every chapter.{' '}
                <span className="bg-gradient-to-r from-amber-300 via-emerald-300 to-sky-300 bg-clip-text text-transparent">
                  Understand every word.
                </span>{' '}
                Manage every school day.
              </h1>

              <p className="mt-5 text-base leading-relaxed text-indigo-100 sm:text-lg">
                As effortless to browse as YouTube &amp; Instagram, designed 100% for focused
                learning: tap any word for instant Arabic, English, Malayalam &amp; Hindi meanings,
                watch AI Cartoon Videos, practice aloud with mic feedback, and manage every school
                day under one unified identity.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => launchDemo('yusuf.student@example.qa', '/student')}
                  disabled={!!loadingRole}
                  className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-7 py-4 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/30 hover:from-amber-300 hover:to-orange-300"
                >
                  <BookOpen className="h-4 w-4" />
                  Launch Interactive Reader
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => launchDemo('principal@dohaintl.edu.qa', '/school')}
                  disabled={!!loadingRole}
                  className="btn-tactile inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 py-4 text-sm font-bold text-white backdrop-blur-md hover:bg-white/20"
                >
                  <Building2 className="h-4 w-4 text-emerald-300" />
                  Explore Doha School ERP
                </button>
              </div>

              <div className="mt-9 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
                <div>
                  <div className="text-xl font-extrabold text-amber-300">1 Identity</div>
                  <div className="text-xs text-indigo-200">Home &amp; School, zero double billing</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-emerald-300">100% Reviewed</div>
                  <div className="text-xs text-indigo-200">Teacher approval before live publish</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-sky-300">Multi-Tenant</div>
                  <div className="text-xs text-indigo-200">Isolated per-school workspaces</div>
                </div>
              </div>
            </div>

            {/* Hero Bespoke Artwork + Floating Interactive Chips */}
            <div className="relative lg:col-span-6">
              <div className="relative overflow-hidden rounded-[2rem] border-2 border-white/20 bg-white/10 p-2 shadow-2xl backdrop-blur-md">
                <img
                  src="/images/hero-learning.jpg"
                  alt="Student exploring interactive digital textbook on tablet"
                  className="h-72 w-full rounded-[1.5rem] object-cover sm:h-96"
                />

                {/* Floating Interactive Badge 1 */}
                <div className="animate-float-slow absolute left-5 top-5 flex items-center gap-2.5 rounded-2xl border border-white/40 bg-white/95 px-4 py-2.5 text-slate-900 shadow-xl backdrop-blur-md">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-lg">
                    🌺
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">beautiful</div>
                    <div className="text-[11px] font-bold text-emerald-700">മനോഹരമായ • /ˈbjuːtɪfəl/</div>
                  </div>
                </div>

                {/* Floating Interactive Badge 2 */}
                <div className="absolute bottom-5 right-5 flex items-center gap-2.5 rounded-2xl border border-white/40 bg-slate-950/85 px-4 py-2.5 text-white shadow-xl backdrop-blur-md">
                  <Flame className="h-5 w-5 text-amber-400" />
                  <div>
                    <div className="text-xs font-extrabold">Daily Learning Streak</div>
                    <div className="text-[11px] text-emerald-300">Tap words • Listen • Earn XP</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE GAMIFIED TAP-TO-UNDERSTAND PLAYGROUND */}
      <section className="mx-auto -mt-8 max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="relative z-10 overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl shadow-indigo-900/10">
          <div className="grid lg:grid-cols-12">
            {/* Left Storybook Scene + Interactive Sentence */}
            <div className="bg-dot-grid p-6 sm:p-8 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-800">
                  <Sparkles className="h-3.5 w-3.5" />
                  Interactive Demo • Tap All 4 Highlighted Words
                </span>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                  {xpEarned} / 40 XP
                </div>
              </div>

              {/* Custom Storybook Scene Banner */}
              <div className="relative mt-4 overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                <img
                  src="/images/chapter-garden-bird.jpg"
                  alt="The little bird flying over the beautiful Kerala garden and river bank"
                  className="h-44 w-full object-cover sm:h-52"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent px-4 py-3 text-white">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Kerala State Board • Class 4 English • Chapter 1
                  </div>
                  <div className="text-base font-extrabold">The Little Bird and the Garden</div>
                </div>
              </div>

              {/* Tappable Paragraph */}
              <div className="mt-5 rounded-2xl border-2 border-indigo-100 bg-white p-6 text-xl leading-[2.2] text-slate-800 shadow-xs sm:text-2xl">
                The little bird flew over the{' '}
                {(['beautiful', 'garden'] as const).map((w, i) => (
                  <React.Fragment key={w}>
                    <button
                      type="button"
                      onClick={() => handleSelectDemoWord(w)}
                      className={`btn-tactile mx-0.5 inline-flex items-center rounded-xl px-2.5 py-0.5 font-extrabold transition ${
                        selectedWord === w
                          ? 'bg-amber-300 text-slate-950 shadow-sm ring-2 ring-amber-500'
                          : exploredWords.includes(w)
                          ? 'bg-emerald-100 text-emerald-900 underline decoration-emerald-500 decoration-2 underline-offset-4 hover:bg-emerald-200'
                          : 'bg-indigo-100 text-indigo-800 underline decoration-indigo-400 decoration-dotted decoration-2 underline-offset-4 hover:bg-indigo-200'
                      }`}
                    >
                      {w}
                    </button>
                    {i === 0 ? ' ' : ''}
                  </React.Fragment>
                ))}{' '}
                and glided down beside the sparkling{' '}
                <button
                  type="button"
                  onClick={() => handleSelectDemoWord('river')}
                  className={`btn-tactile mx-0.5 inline-flex items-center rounded-xl px-2.5 py-0.5 font-extrabold transition ${
                    selectedWord === 'river'
                      ? 'bg-amber-300 text-slate-950 shadow-sm ring-2 ring-amber-500'
                      : exploredWords.includes('river')
                      ? 'bg-emerald-100 text-emerald-900 underline decoration-emerald-500 decoration-2 underline-offset-4 hover:bg-emerald-200'
                      : 'bg-indigo-100 text-indigo-800 underline decoration-indigo-400 decoration-dotted decoration-2 underline-offset-4 hover:bg-indigo-200'
                  }`}
                >
                  river
                </button>{' '}
                <button
                  type="button"
                  onClick={() => handleSelectDemoWord('bank')}
                  className={`btn-tactile mx-0.5 inline-flex items-center rounded-xl px-2.5 py-0.5 font-extrabold transition ${
                    selectedWord === 'bank'
                      ? 'bg-amber-300 text-slate-950 shadow-sm ring-2 ring-amber-500'
                      : exploredWords.includes('bank')
                      ? 'bg-emerald-100 text-emerald-900 underline decoration-emerald-500 decoration-2 underline-offset-4 hover:bg-emerald-200'
                      : 'bg-indigo-100 text-indigo-800 underline decoration-indigo-400 decoration-dotted decoration-2 underline-offset-4 hover:bg-indigo-200'
                  }`}
                >
                  bank
                </button>
                .
              </div>

              {exploredWords.length === 4 && (
                <div className="animate-pop-in mt-4 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-extrabold text-emerald-800">
                  <Award className="h-5 w-5 text-emerald-600" />
                  Awesome! You explored every word in this sentence (+40 XP). Launch the full
                  Student Studio to play quizzes and 3D flashcards!
                </div>
              )}
            </div>

            {/* Right Interactive Word Popup Panel */}
            <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-50 via-white to-emerald-50/50 p-6 sm:p-8 lg:col-span-5 lg:border-l lg:border-slate-200">
              <div key={activeDemo.word} className="animate-pop-in">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-3xl shadow-sm ring-1 ring-slate-200">
                      {activeDemo.emoji}
                    </div>
                    <div>
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                        {activeDemo.pos}
                      </span>
                      <h3 className="mt-1 text-3xl font-extrabold text-slate-950">
                        {activeDemo.word}
                      </h3>
                      <div className="font-mono text-xs text-slate-500">{activeDemo.ipa}</div>
                    </div>
                  </div>
                </div>

                {/* Live SoundWave Pronunciation Controls */}
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => playDemoAudio('normal')}
                    className="btn-tactile flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-xs font-extrabold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700"
                  >
                    {speakingMode === 'normal' ? (
                      <SoundWave active color="bg-white" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                    Normal Voice
                  </button>
                  <button
                    type="button"
                    onClick={() => playDemoAudio('slow')}
                    className="btn-tactile flex items-center justify-center gap-2 rounded-2xl border-2 border-indigo-200 bg-white px-4 py-3 text-xs font-extrabold text-indigo-700 hover:bg-indigo-50"
                  >
                    {speakingMode === 'slow' ? (
                      <SoundWave active color="bg-indigo-600" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                    Slow (0.6x)
                  </button>
                </div>

                {/* Language Switcher */}
                <div className="mt-5 flex gap-1 rounded-2xl bg-slate-200/70 p-1">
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
                      onClick={() => setLangTab(code)}
                      className={`flex-1 rounded-xl py-2 text-[11px] font-extrabold transition ${
                        langTab === code
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Simple Meaning
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{activeDemo.en}</p>
                  </div>

                  {langTab === 'ar' && (
                    <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                        Arabic Translation (العربية)
                      </div>
                      <div dir="rtl" className="mt-1 text-2xl font-extrabold text-emerald-950">
                        {activeDemo.ar}
                      </div>
                    </div>
                  )}

                  {langTab === 'ml' && (
                    <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                        Malayalam Translation
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-emerald-950">
                        {activeDemo.ml}
                      </div>
                    </div>
                  )}

                  {langTab === 'hi' && (
                    <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-4">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                        Hindi Translation
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-amber-950">
                        {activeDemo.hi}
                      </div>
                    </div>
                  )}

                  <div className="rounded-2xl bg-indigo-950 px-4 py-3 text-xs text-indigo-100">
                    <span className="font-extrabold text-amber-300">Example: </span>
                    &ldquo;{activeDemo.example}&rdquo;
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => launchDemo('yusuf.student@example.qa', '/student/chapters/1')}
                className="btn-tactile mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-md shadow-emerald-200 hover:bg-emerald-700"
              >
                Open Full Interactive Chapter 1
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* WHY STUDENTS & PARENTS CHOOSE SCHOOL TUTOIN — 6 CORE DIFFERENTIATORS */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-emerald-800">
            <Award className="h-3.5 w-3.5" />
            6 Built-In Differentiators
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Why students and parents choose School Tutoin
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Not just another video library or question bank — every differentiator below is live and
            interactive inside the app today.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              num: '01',
              badge: 'Core Differentiator',
              title: 'Every textbook becomes interactive',
              desc: 'Tap any word to get contextual meaning, IPA pronunciation, Normal/Slow audio, Malayalam/Hindi translation, example & visual picture without leaving the lesson.',
              tone: 'from-indigo-600 to-violet-600',
            },
            {
              num: '02',
              badge: 'AI Study Buddy',
              title: 'Personal AI learning companion',
              desc: 'Students ask "Explain this paragraph in simple English" or "Give me another example" — answered at their grade level from approved curriculum content.',
              tone: 'from-violet-600 to-fuchsia-600',
            },
            {
              num: '03',
              badge: 'Effort Rewards',
              title: 'Learning feels like a game',
              desc: 'Daily goal rings, XP stars, streaks, exploration progress, and effort badges reward curiosity and improvement — not only top exam marks.',
              tone: 'from-amber-500 to-orange-500',
            },
            {
              num: '04',
              badge: '4 Interactive Modes',
              title: 'Hands-on interactive practice',
              desc: 'Listening exercises, English ↔ Malayalam pair matching, 60-second timed revision blitzes, 3D flipping flashcards, and textbook-grounded quizzes.',
              tone: 'from-emerald-500 to-teal-600',
            },
            {
              num: '05',
              badge: 'Real Insights',
              title: 'Parents see actual learning progress',
              desc: 'Go beyond attendance: inspect chapters completed, vocabulary words learned, topics needing revision, weekly improvement, and effort badges.',
              tone: 'from-rose-500 to-pink-600',
            },
            {
              num: '06',
              badge: 'Built for India',
              title: 'Designed for Indian students',
              desc: 'Kerala State Board & CBSE curricula, regional Indian language support, affordable ₹99/mo plans, unified school seats, and downloadable offline lessons.',
              tone: 'from-sky-600 to-indigo-700',
            },
          ].map((item) => (
            <div
              key={item.num}
              className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-1 hover:border-indigo-300 hover:shadow-xl"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${item.tone} font-mono text-sm font-extrabold text-white shadow-sm`}
                >
                  {item.num}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                  {item.badge}
                </span>
              </div>
              <h3 className="mt-4 text-base font-extrabold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* INTERACTIVE AI CONTENT PIPELINE STEPPER */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700">
                <UploadCloud className="h-3.5 w-3.5" />
                Human-Reviewed AI Content Engine
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Upload a textbook once. Generate a full interactive year of learning.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => launchDemo('admin@schooltutoin.app', '/admin')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Try AI Studio Live
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-5">
            {PIPELINE_STEPS.map((st, idx) => (
              <button
                key={st.step}
                type="button"
                onClick={() => setActivePipeline(idx)}
                className={`rounded-2xl border-2 p-4 text-left transition ${
                  activePipeline === idx
                    ? 'border-indigo-600 bg-indigo-50/80 shadow-md'
                    : 'border-slate-200 bg-slate-50/70 hover:border-indigo-200 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-indigo-600">{st.step}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 shadow-xs">
                    {st.badge}
                  </span>
                </div>
                <div className="mt-2 text-sm font-extrabold text-slate-900">{st.title}</div>
              </button>
            ))}
          </div>

          <div
            key={activePipeline}
            className="animate-pop-in mt-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-slate-900 to-indigo-950 p-6 text-white"
          >
            <div className="max-w-2xl">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                Stage {PIPELINE_STEPS[activePipeline].step} • {PIPELINE_STEPS[activePipeline].badge}
              </div>
              <h3 className="mt-1 text-xl font-extrabold">{PIPELINE_STEPS[activePipeline].title}</h3>
              <p className="mt-1 text-sm text-indigo-100">{PIPELINE_STEPS[activePipeline].desc}</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 font-mono text-xs text-emerald-300 backdrop-blur-md">
              {PIPELINE_STEPS[activePipeline].preview}
            </div>
          </div>
        </div>
      </section>

      {/* VISUAL PORTALS & 1-CLICK ROLE LAUNCHER */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <img
              src="/images/chapter-photosynthesis.jpg"
              alt="Science visual diagram for Classes 6-12"
              className="h-52 w-full object-cover"
            />
            <div className="p-6">
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-700">
                Age-Adaptive UX • LKG to Class 12
              </span>
              <h3 className="mt-3 text-xl font-extrabold text-slate-900">
                Playful storybooks for primary. Deep formulas &amp; diagrams for Classes 6–12.
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Younger students get oversized touch targets, illustrations, and slow audio. Senior
                learners unlock concept maps, chemical equations, revision flashcards, and exam quizzes.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <img
              src="/images/school-campus-dashboard.jpg"
              alt="Smart Indian school campus management"
              className="h-52 w-full object-cover"
            />
            <div className="p-6">
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-700">
                Multi-Tenant School ERP + Parent App
              </span>
              <h3 className="mt-3 text-xl font-extrabold text-slate-900">
                One platform connecting classrooms, parents, teachers, and principals.
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Bulk CSV student import auto-activates school learning seats. Teachers assign
                homework linked straight to interactive textbook chapters, while parents monitor
                attendance and fees in real time.
              </p>
            </div>
          </div>
        </div>

        {/* 1-Click Role Launcher Cards */}
        <div className="mt-10">
          <h2 className="text-xl font-extrabold text-slate-900">
            Jump straight into any live SaaS workspace
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {DEMO_ACCOUNTS.map((acc, idx) => {
              const styles = [
                'from-indigo-600 to-sky-500',
                'from-amber-500 to-orange-500',
                'from-rose-500 to-pink-600',
                'from-emerald-600 to-teal-500',
                'from-violet-600 to-indigo-700',
              ];
              const icons = [GraduationCap, Languages, Users, Building2, Layers];
              const Icon = icons[idx] || CheckCircle2;
              return (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => launchDemo(acc.email, acc.route)}
                  disabled={!!loadingRole}
                  className="btn-tactile group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:-translate-y-1 hover:border-indigo-300 hover:shadow-xl"
                >
                  <div>
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${styles[idx]} text-white shadow-md`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-sm font-extrabold text-slate-900">{acc.label}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{acc.sub}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-indigo-600 group-hover:translate-x-0.5 transition">
                    {loadingRole === acc.email ? 'Opening...' : 'Launch Now'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-200 bg-indigo-50/70 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-indigo-600" />
            <div>
              <div className="text-lg font-extrabold text-slate-900">
                Ready to see Individual &amp; School pricing?
              </div>
              <div className="text-xs text-slate-600">
                Start free, subscribe from {formatMoney(29)}/month, or launch a 30-day multi-tenant
                Qatar school pilot in QAR, USD, AED, SAR, GBP, or INR.
              </div>
            </div>
          </div>
          <Link
            href="/pricing"
            className="btn-tactile rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-indigo-700"
          >
            Compare Plans →
          </Link>
        </div>
      </section>
    </div>
  );
}
