'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { stopSpeaking } from '@/lib/api';
import { SoundWave } from '@/components/SoundWave';
import type { ChapterDetail } from '@/lib/types';

interface Props {
  chapter: ChapterDetail;
}

const PRESENTERS = [
  {
    id: 'nadia',
    name: 'Ms. Nadia Al-Mansoor',
    role: 'International Concept Presenter',
    accent: 'from-indigo-600 via-violet-600 to-purple-700',
    hair: '#1e1b4b',
    outfit: '#4f46e5',
    skin: '#f1c27d',
    voicePref: 'Google UK English Female',
  },
  {
    id: 'arjun',
    name: 'Prof. Arjun Menon',
    role: 'Science & Exam Concept Coach',
    accent: 'from-emerald-600 via-teal-600 to-sky-700',
    hair: '#111827',
    outfit: '#059669',
    skin: '#d99b66',
    voicePref: 'Google US English',
  },
  {
    id: 'layla',
    name: 'Dr. Layla Hassan',
    role: 'Bilingual Curriculum Speaker',
    accent: 'from-rose-700 via-pink-600 to-amber-600',
    hair: '#27121b',
    outfit: '#9f1239',
    skin: '#eab686',
    voicePref: 'Google UK English Female',
  },
];

export function VirtualTeacherSpeaker({ chapter }: Props) {
  const [presenterIdx, setPresenterIdx] = useState(0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(0.95);
  const [mouthTick, setMouthTick] = useState(false);

  const presenter = PRESENTERS[presenterIdx];

  const conceptSlides = useMemo(() => {
    const slides: Array<{
      badge: string;
      heading: string;
      bullets: string[];
      script: string;
      highlightTerm?: string;
    }> = [
      {
        badge: 'Step 1 • Whole Concept Overview',
        heading: `Understanding "${chapter.title}"`,
        bullets: [
          chapter.summary || `Let us understand the big idea of ${chapter.title} step by step.`,
          ...(chapter.learning_objectives?.slice(0, 2) || []),
        ],
        script: `Hello! I am ${presenter.name}, your personal concept speaker. Today we will master the entire concept of ${chapter.title}. ${chapter.summary || ''} Let's break it down clearly so you remember it forever!`,
      },
    ];

    chapter.paragraphs.forEach((p, idx) => {
      const topWord = p.word_spans[0];
      slides.push({
        badge: `Step ${idx + 2} • Concept Breakdown (Page ${p.page_number})`,
        heading: p.heading || `Key Idea ${idx + 1}`,
        bullets: [
          p.simple_explanation || p.body_text.slice(0, 150),
          topWord
            ? `Key Term: "${topWord.surface_word}" — ${topWord.meaning_en}`
            : 'Focus on the main cause and real-life connection in this section.',
        ],
        script: `Now let's look at ${p.heading || `part ${idx + 1}`}. ${p.simple_explanation || p.body_text} ${topWord ? `Notice the important word ${topWord.surface_word}, which means ${topWord.meaning_en}` : ''}`,
        highlightTerm: topWord ? `${topWord.surface_word} = ${topWord.meaning_en}` : undefined,
      });
    });

    if (chapter.revision_notes?.exam_tips?.length) {
      slides.push({
        badge: `Final Step • Exam & 4-Day Memory Tip`,
        heading: 'How to Remember This Concept for Tests',
        bullets: chapter.revision_notes.exam_tips.slice(0, 3),
        script: `Before we finish, here is your exam memory tip for ${chapter.title}: ${chapter.revision_notes.exam_tips.join(' ')} We will automatically revise this short concept with you over the next 4 days!`,
      });
    }

    return slides;
  }, [chapter, presenter.name]);

  const current = conceptSlides[slideIdx] || conceptSlides[0];

  useEffect(() => {
    if (!speaking) return;
    const id = setInterval(() => setMouthTick((v) => !v), 180);
    return () => clearInterval(id);
  }, [speaking]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const speakSlide = (idx: number) => {
    stopSpeaking();
    const target = conceptSlides[idx];
    if (!target || typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    setSlideIdx(idx);
    setSpeaking(true);

    const utterance = new SpeechSynthesisUtterance(target.script);
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.name.includes(presenter.voicePref)) ||
      voices.find((v) => v.name.toLowerCase().includes('google') && v.lang.startsWith('en')) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) utterance.voice = preferred;
    utterance.rate = rate;

    utterance.onend = () => {
      if (idx + 1 < conceptSlides.length) {
        speakSlide(idx + 1);
      } else {
        setSpeaking(false);
      }
    };
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const toggleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
    } else {
      speakSlide(slideIdx);
    }
  };

  return (
    <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-lg">
      {/* Top Speaker Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-950 px-6 py-4 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
            <UserCheck className="h-5 w-5" />
          </span>
          <div>
            <div className="text-xs font-extrabold">
              Live Concept Speaker (Human Presenter + Google Natural Voice)
            </div>
            <div className="text-[11px] text-slate-400">
              Explains the whole concept step-by-step on a live classroom smartboard
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESENTERS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                stopSpeaking();
                setSpeaking(false);
                setPresenterIdx(idx);
              }}
              className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                presenterIdx === idx
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              {p.name.split(' ').slice(0, 2).join(' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Main Presenter + Smartboard Stage */}
      <div className={`grid gap-6 bg-gradient-to-br p-6 text-white lg:grid-cols-12 sm:p-8 ${presenter.accent}`}>
        {/* Animated Human Speaker Avatar */}
        <div className="flex flex-col items-center justify-center lg:col-span-4">
          <div className="relative flex h-52 w-52 items-center justify-center rounded-[2rem] border-2 border-white/25 bg-white/10 p-3 shadow-2xl backdrop-blur-md">
            <svg viewBox="0 0 180 180" className="h-full w-full">
              {/* Studio Halo */}
              <circle cx="90" cy="90" r="80" fill="rgba(255,255,255,0.12)" />
              {/* Shoulders / Blazer */}
              <path d="M32 170 C36 128, 60 118, 90 118 C120 118, 144 128, 148 170 Z" fill={presenter.outfit} />
              <path d="M74 118 L90 144 L106 118 Z" fill="#ffffff" />
              {/* Neck */}
              <rect x="79" y="98" width="22" height="24" rx="8" fill={presenter.skin} />
              {/* Hair Back */}
              <ellipse cx="90" cy="64" rx="38" ry="38" fill={presenter.hair} />
              {/* Face */}
              <ellipse cx="90" cy="74" rx="31" ry="34" fill={presenter.skin} />
              {/* Hair Top */}
              <path d="M58 64 C62 35, 118 35, 122 64 C112 52, 68 52, 58 64 Z" fill={presenter.hair} />
              {/* Eyes */}
              <circle cx="77" cy="70" r="3.6" fill="#0f172a" />
              <circle cx="103" cy="70" r="3.6" fill="#0f172a" />
              <circle cx="78.2" cy="68.8" r="1.1" fill="#ffffff" />
              <circle cx="104.2" cy="68.8" r="1.1" fill="#ffffff" />
              {/* Animated Speaking Mouth */}
              {speaking && mouthTick ? (
                <ellipse cx="90" cy="90" rx="9" ry="6" fill="#7f1d1d" />
              ) : (
                <path
                  d="M79 89 Q90 97 101 89"
                  stroke="#7f1d1d"
                  strokeWidth="3.2"
                  fill="none"
                  strokeLinecap="round"
                />
              )}
              {/* Presenter Headset Mic */}
              <path d="M120 74 Q124 91 102 91" stroke="#f8fafc" strokeWidth="2.5" fill="none" />
              <circle cx="101" cy="91" r="3.2" fill="#fbbf24" />
            </svg>

            {speaking && (
              <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-slate-950/80 px-2.5 py-1 text-[10px] font-extrabold text-amber-300">
                <SoundWave active color="bg-amber-300" />
                Speaking
              </div>
            )}
          </div>
          <div className="mt-3 text-center">
            <div className="text-sm font-extrabold">{presenter.name}</div>
            <div className="text-[11px] text-white/80">{presenter.role}</div>
          </div>
        </div>

        {/* Interactive Concept Smartboard */}
        <div className="flex flex-col justify-between rounded-3xl border border-white/20 bg-slate-950/65 p-6 backdrop-blur-md lg:col-span-8">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-extrabold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                {current.badge}
              </span>
              <span className="text-xs font-bold text-white/70">
                Slide {slideIdx + 1} / {conceptSlides.length}
              </span>
            </div>

            <h3 className="text-xl font-extrabold text-white sm:text-2xl">{current.heading}</h3>

            <ul className="space-y-2.5 pt-1">
              {current.bullets.map((b, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/10 p-3.5 text-xs leading-relaxed text-slate-100 sm:text-sm"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[10px] font-extrabold text-slate-950">
                    {i + 1}
                  </span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>

            {current.highlightTerm && (
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200">
                💡 Spotlight: {current.highlightTerm}
              </div>
            )}
          </div>

          {/* Speaker Playback Controls */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSpeak}
                className="btn-tactile inline-flex items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-md hover:bg-amber-300"
              >
                {speaking ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {speaking ? 'Pause Presenter' : 'Play Whole Concept Explanation'}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSpeaking(false);
                  setSlideIdx((i) => Math.max(0, i - 1));
                }}
                disabled={slideIdx === 0}
                className="rounded-full bg-white/15 p-2 hover:bg-white/25 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSpeaking(false);
                  setSlideIdx((i) => Math.min(conceptSlides.length - 1, i + 1));
                }}
                disabled={slideIdx >= conceptSlides.length - 1}
                className="rounded-full bg-white/15 p-2 hover:bg-white/25 disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => speakSlide(0)}
                className="rounded-full bg-white/15 p-2 hover:bg-white/25"
                title="Restart from Step 1"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRate((r) => (r === 0.95 ? 0.78 : 0.95))}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25"
            >
              <Volume2 className="h-3.5 w-3.5 text-amber-300" />
              {rate === 0.95 ? '1x Normal' : '0.8x Clear Slow'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
