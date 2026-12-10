'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { speakText, stopSpeaking } from '@/lib/api';

export interface LearningStory {
  id: string;
  label: string;
  badge: string;
  emoji: string;
  image?: string | null;
  gradient: string;
  headline: string;
  body: string;
  speakContent: string;
  arabic?: string;
  malayalam?: string;
  ctaLabel: string;
  ctaHref: string;
}

export const DEFAULT_LEARNING_STORIES: LearningStory[] = [
  {
    id: 'word-beautiful',
    label: 'Word of Day',
    badge: '📖 Vocabulary Story',
    emoji: '🌺',
    image: '/images/chapter-garden-bird.jpg',
    gradient: 'from-pink-600 via-rose-500 to-amber-500',
    headline: 'beautiful  /ˈbjuːtɪfəl/',
    body: 'Very pretty or pleasing to see. Example: "The Doha Pearl garden has beautiful blooming flowers every morning."',
    speakContent: 'beautiful. Very pretty or pleasing to see. The Doha garden has beautiful flowers.',
    arabic: 'جميل',
    malayalam: 'മനോഹരമായ',
    ctaLabel: 'Open English Chapter',
    ctaHref: '/student',
  },
  {
    id: 'science-solar',
    label: 'Solar Science',
    badge: '🧪 15-Sec Concept',
    emoji: '☀️',
    image: '/images/chapter-photosynthesis.jpg',
    gradient: 'from-emerald-600 via-teal-500 to-sky-500',
    headline: 'How Plants Make Food (Photosynthesis)',
    body: 'Green leaves trap golden sunlight with chlorophyll, mix water + carbon dioxide, and release fresh oxygen into the air!',
    speakContent: 'Photosynthesis. Green leaves trap sunlight with chlorophyll and release fresh oxygen into the air.',
    arabic: 'البناء الضوئي',
    malayalam: 'പ്രകാശസംശ്ലേഷണം',
    ctaLabel: 'Watch Cartoon Lesson',
    ctaHref: '/student',
  },
  {
    id: 'context-bank',
    label: 'River vs Bank',
    badge: '✨ Smart Context AI',
    emoji: '🏞️',
    image: '/images/hero-learning.jpg',
    gradient: 'from-indigo-600 via-violet-600 to-fuchsia-500',
    headline: 'Same Word, Two Different Meanings!',
    body: 'In Chapter 1, "river bank" means grassy land beside water (ضفة النهر). In Chapter 2, "savings bank" means a safe place for money (بنك)!',
    speakContent: 'River bank means the land beside a river. Savings bank means a safe place to keep money.',
    arabic: 'ضفة النهر / بنك',
    malayalam: 'നദീതീരം / ബാങ്ക്',
    ctaLabel: 'Try Tap-Any-Word',
    ctaHref: '/student',
  },
  {
    id: 'mic-reading',
    label: 'Read Aloud',
    badge: '🎙️ Mic Practice',
    emoji: '🎙️',
    image: '/images/parent-family-learning.jpg',
    gradient: 'from-amber-500 via-orange-500 to-rose-500',
    headline: 'Practice Reading Aloud with Mic Score',
    body: 'Tap the microphone inside any chapter Practice tab, read the textbook sentence aloud, and earn XP stars for pronunciation accuracy!',
    speakContent: 'Read your textbook sentence aloud into the microphone and earn stars for clear pronunciation.',
    arabic: 'تدريب القراءة الصوتية',
    malayalam: 'ഉച്ചാരണ പരിശീലനം',
    ctaLabel: 'Start Reading Studio',
    ctaHref: '/student',
  },
  {
    id: 'school-erp',
    label: 'Timetable',
    badge: '🏫 School Pulse',
    emoji: '📅',
    image: '/images/school-campus-dashboard.jpg',
    gradient: 'from-sky-600 via-blue-600 to-indigo-700',
    headline: 'Timetable, Report Cards & Digital Diary',
    body: 'Parents sign homework in 1 tap, view published Term 1 report cards, and check Sunday–Thursday Qatar timetables in real time.',
    speakContent: 'Check your weekly timetable, sign digital diary homework, and view report cards in one tap.',
    arabic: 'الجدول المدرسي والتقارير',
    malayalam: 'ടൈംടേബിളും റിപ്പോർട്ട് കാർഡും',
    ctaLabel: 'Open Parent Portal',
    ctaHref: '/parent',
  },
  {
    id: 'ai-cartoon',
    label: 'AI Cartoons',
    badge: '🎬 Cartoon Explainer',
    emoji: '🦉',
    image: '/images/ai-content-studio.jpg',
    gradient: 'from-violet-600 via-purple-600 to-indigo-600',
    headline: 'Every Textbook Chapter Becomes a Cartoon!',
    body: 'Professor Owl, Pip the Sparrow, and Captain Falcon animate every uploaded textbook chapter with voiceover & revision notes.',
    speakContent: 'Professor Owl and Captain Falcon turn every chapter into an animated cartoon lesson.',
    arabic: 'فيديو كرتون تعليمي',
    malayalam: 'കാർട്ടൂൺ വീഡിയോ പാഠം',
    ctaLabel: 'Explore Lessons',
    ctaHref: '/student',
  },
];

interface Props {
  stories?: LearningStory[];
  title?: string;
}

export function LearningStoriesBar({
  stories = DEFAULT_LEARNING_STORIES,
  title = 'Quick Learning Stories',
}: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());

  const openStory = (idx: number) => {
    setActiveIndex(idx);
    const s = stories[idx];
    if (s) {
      setSeenIds((prev) => new Set(prev).add(s.id));
    }
  };

  const closeStory = () => {
    stopSpeaking();
    setActiveIndex(null);
  };

  const nextStory = () => {
    stopSpeaking();
    if (activeIndex === null) return;
    if (activeIndex + 1 < stories.length) {
      openStory(activeIndex + 1);
    } else {
      setActiveIndex(null);
    }
  };

  const prevStory = () => {
    stopSpeaking();
    if (activeIndex === null) return;
    if (activeIndex > 0) {
      openStory(activeIndex - 1);
    }
  };

  useEffect(() => {
    if (activeIndex === null) return;
    const t = setTimeout(() => {
      if (activeIndex + 1 < stories.length) {
        openStory(activeIndex + 1);
      } else {
        setActiveIndex(null);
      }
    }, 7000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, stories.length]);

  const activeStory = activeIndex !== null ? stories[activeIndex] : null;

  return (
    <>
      <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
            <Sparkles className="h-3.5 w-3.5 text-pink-500" />
            {title}
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            Tap any ring to watch 15s bite-sized story
          </span>
        </div>

        <div className="no-scrollbar flex items-center gap-4 overflow-x-auto pb-1">
          {stories.map((story, idx) => {
            const seen = seenIds.has(story.id);
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => openStory(idx)}
                className="group flex shrink-0 flex-col items-center gap-1.5 focus:outline-none"
              >
                <div
                  className={`rounded-full transition-transform duration-200 group-hover:scale-105 ${
                    seen ? 'story-ring-seen' : 'story-ring'
                  }`}
                >
                  <div className="relative h-16 w-16 overflow-hidden rounded-full border-2 border-white bg-slate-900">
                    {story.image ? (
                      <img
                        src={story.image}
                        alt={story.label}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                      />
                    ) : (
                      <div
                        className={`flex h-full w-full items-center justify-center bg-gradient-to-br text-2xl ${story.gradient}`}
                      >
                        {story.emoji}
                      </div>
                    )}
                    <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border border-white bg-white/95 text-xs shadow-xs">
                      {story.emoji}
                    </span>
                  </div>
                </div>
                <span className="max-w-[74px] truncate text-[11px] font-bold text-slate-700 group-hover:text-indigo-700">
                  {story.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FULLSCREEN INSTAGRAM-STYLE INTERACTIVE LEARNING STORY VIEWER */}
      {activeStory && activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
          onClick={closeStory}
        >
          <div
            className="animate-pop-in relative flex h-[600px] max-h-[88vh] w-full max-w-sm flex-col justify-between overflow-hidden rounded-[2rem] border border-white/15 bg-slate-900 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Background Artwork */}
            {activeStory.image && (
              <img
                src={activeStory.image}
                alt={activeStory.headline}
                className="absolute inset-0 h-full w-full object-cover opacity-45"
              />
            )}
            <div
              className={`absolute inset-0 bg-gradient-to-b ${activeStory.gradient} opacity-75 mix-blend-multiply`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-slate-950/60" />

            {/* Top Segmented Progress Bars + Header */}
            <div className="relative z-10 p-4 space-y-3">
              <div className="flex gap-1.5">
                {stories.map((s, i) => (
                  <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                    <div
                      key={`${s.id}-${activeIndex}`}
                      className={`h-full rounded-full bg-white ${
                        i < activeIndex
                          ? 'w-full'
                          : i === activeIndex
                          ? 'animate-story-bar'
                          : 'w-0'
                      }`}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-lg backdrop-blur-md">
                    {activeStory.emoji}
                  </span>
                  <div>
                    <div className="text-xs font-extrabold">{activeStory.badge}</div>
                    <div className="text-[10px] text-white/75">School Tutoin Interactive Story</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeStory}
                  className="rounded-full bg-black/40 p-2 text-white hover:bg-black/60"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Left/Right Navigation Tap Arrows */}
            <button
              type="button"
              onClick={prevStory}
              disabled={activeIndex === 0}
              className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/35 p-2 text-white backdrop-blur-sm hover:bg-black/60 disabled:opacity-20"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={nextStory}
              className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/35 p-2 text-white backdrop-blur-sm hover:bg-black/60"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Bottom Interactive Story Content Card */}
            <div className="relative z-10 p-5 space-y-4">
              <div className="rounded-3xl border border-white/20 bg-slate-950/60 p-5 backdrop-blur-md space-y-3">
                <h3 className="text-xl font-extrabold leading-snug">{activeStory.headline}</h3>
                <p className="text-xs leading-relaxed text-slate-200">{activeStory.body}</p>

                {(activeStory.arabic || activeStory.malayalam) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeStory.arabic && (
                      <span
                        dir="rtl"
                        className="rounded-xl bg-emerald-400/20 px-3 py-1 text-sm font-extrabold text-emerald-200"
                      >
                        {activeStory.arabic}
                      </span>
                    )}
                    {activeStory.malayalam && (
                      <span className="rounded-xl bg-sky-400/20 px-3 py-1 text-xs font-extrabold text-sky-200">
                        {activeStory.malayalam}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => speakText(activeStory.speakContent, 0.92)}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2.5 text-xs font-extrabold text-white hover:bg-white/25"
                  >
                    <Volume2 className="h-4 w-4 text-amber-300" />
                    Listen
                  </button>
                  <Link
                    href={activeStory.ctaHref}
                    onClick={closeStory}
                    className="btn-tactile flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md hover:bg-amber-300"
                  >
                    {activeStory.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
