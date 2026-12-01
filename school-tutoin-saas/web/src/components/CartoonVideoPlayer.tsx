'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { stopSpeaking } from '@/lib/api';
import { SoundWave } from '@/components/SoundWave';
import type { CartoonVideoScene } from '@/lib/types';

interface Props {
  title: string;
  scenes: CartoonVideoScene[];
}

function getBackdropGradient(backdrop: string): string {
  switch (backdrop) {
    case 'garden':
      return 'from-sky-400 via-emerald-400 to-emerald-700';
    case 'river':
      return 'from-sky-500 via-cyan-500 to-blue-700';
    case 'science':
      return 'from-indigo-950 via-violet-800 to-emerald-700';
    case 'finance':
      return 'from-indigo-800 via-purple-700 to-amber-500';
    case 'qatar':
      return 'from-rose-950 via-amber-700 to-sky-700';
    case 'celebration':
      return 'from-amber-500 via-pink-600 to-indigo-700';
    default:
      return 'from-indigo-700 via-sky-600 to-emerald-600';
  }
}

function CartoonCharacterSvg({
  type,
  talking,
}: {
  type: string;
  talking: boolean;
}) {
  const bodyColor =
    type === 'sparrow'
      ? '#b45309'
      : type === 'scientist'
      ? '#4f46e5'
      : type === 'falcon'
      ? '#7c2d12'
      : '#6d28d9';
  const bellyColor = type === 'sparrow' ? '#fde68a' : '#e0e7ff';

  return (
    <svg
      viewBox="0 0 180 180"
      className={`h-36 w-36 drop-shadow-2xl sm:h-44 sm:w-44 ${
        talking ? 'animate-bounce' : 'animate-float-slow'
      }`}
    >
      {/* Halo */}
      <circle cx="90" cy="94" r="72" fill="#ffffff" opacity="0.18" />
      {/* Wings */}
      <ellipse
        cx="38"
        cy="108"
        rx="20"
        ry="32"
        transform="rotate(-18 38 108)"
        fill={bodyColor}
      />
      <ellipse
        cx="142"
        cy="108"
        rx="20"
        ry="32"
        transform="rotate(18 142 108)"
        fill={bodyColor}
      />
      {/* Body */}
      <ellipse cx="90" cy="108" rx="46" ry="52" fill={bodyColor} />
      <ellipse cx="90" cy="122" rx="30" ry="34" fill={bellyColor} />
      {/* Eyes */}
      <circle cx="72" cy="84" r="16" fill="#ffffff" />
      <circle cx="108" cy="84" r="16" fill="#ffffff" />
      <circle cx="75" cy="84" r="7" fill="#0f172a" />
      <circle cx="111" cy="84" r="7" fill="#0f172a" />
      <circle cx="78" cy="81" r="2.5" fill="#ffffff" />
      <circle cx="114" cy="81" r="2.5" fill="#ffffff" />
      {/* Talking Beak */}
      {talking ? (
        <>
          <polygon points="90,94 79,104 101,104" fill="#f59e0b" />
          <polygon points="90,115 81,105 99,105" fill="#d97706" />
        </>
      ) : (
        <polygon points="90,95 80,108 100,108" fill="#f59e0b" />
      )}
      {/* Cute Graduation Cap or Science Glasses */}
      {type === 'scientist' ? (
        <g stroke="#fbbf24" strokeWidth="4" fill="none">
          <circle cx="72" cy="84" r="18" />
          <circle cx="108" cy="84" r="18" />
          <line x1="90" y1="84" x2="90" y2="84" />
        </g>
      ) : (
        <g>
          <rect x="58" y="42" width="64" height="10" rx="5" fill="#0f172a" />
          <polygon points="90,22 46,42 90,54 134,42" fill="#1e293b" />
          <line x1="130" y1="42" x2="136" y2="62" stroke="#fbbf24" strokeWidth="3" />
          <circle cx="136" cy="64" r="4" fill="#fbbf24" />
        </g>
      )}
      {/* Feet */}
      <ellipse cx="75" cy="158" rx="11" ry="5" fill="#f59e0b" />
      <ellipse cx="105" cy="158" rx="11" ry="5" fill="#f59e0b" />
    </svg>
  );
}

export function CartoonVideoPlayer({ title, scenes }: Props) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [rate, setRate] = useState<number>(0.95);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = scenes[sceneIdx] || scenes[0];

  const clearTimers = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    stopSpeaking();
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    clearTimers();
    if (!playing || !current) return;

    const advance = () => {
      if (sceneIdx < scenes.length - 1) {
        setSceneIdx((i) => i + 1);
      } else {
        setPlaying(false);
      }
    };

    if (!muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(current.narration);
      utter.lang = 'en-GB';
      utter.rate = rate;
      utter.onend = () => {
        timerRef.current = setTimeout(advance, 800);
      };
      utter.onerror = () => {
        timerRef.current = setTimeout(advance, (current.duration_sec || 8) * 1000);
      };
      window.speechSynthesis.speak(utter);
    } else {
      timerRef.current = setTimeout(advance, (current.duration_sec || 7) * 1000);
    }

    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, sceneIdx, muted, rate]);

  if (!current) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        No cartoon video scenes generated for this chapter yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[2rem] border-2 border-indigo-200 bg-slate-950 text-white shadow-2xl">
      {/* Animated Cartoon Cinema Viewport */}
      <div
        className={`relative min-h-[380px] overflow-hidden bg-gradient-to-br ${getBackdropGradient(
          current.backdrop
        )} p-6 sm:p-8 flex flex-col justify-between`}
      >
        {/* Decorative Animated Sky & Sun */}
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-amber-300/40 blur-2xl" />
        <div className="pointer-events-none absolute left-10 top-8 h-10 w-28 rounded-full bg-white/20 blur-xs animate-float-slow" />
        <div className="pointer-events-none absolute right-24 top-16 h-8 w-20 rounded-full bg-white/15 blur-xs animate-float-slow" />

        {/* Top Episode Badge */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-950/50 px-4 py-1.5 text-xs font-extrabold backdrop-blur-md">
            <Film className="h-3.5 w-3.5 text-amber-300" />
            AI Cartoon Explainer • Scene {current.scene_number} of {scenes.length}
          </span>
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold backdrop-blur-md">
            {title}
          </span>
        </div>

        {/* Center Stage: Cartoon Character + Speech Bubble + Key Word Card */}
        <div
          key={current.scene_number}
          className="animate-pop-in relative z-10 my-6 grid items-center gap-6 md:grid-cols-12"
        >
          <div className="flex flex-col items-center md:col-span-4">
            <CartoonCharacterSvg type={current.character_type} talking={playing} />
            <span className="mt-2 rounded-full bg-slate-950/60 px-3.5 py-1 text-xs font-extrabold text-amber-300 backdrop-blur-md">
              {current.character_name}
            </span>
          </div>

          <div className="space-y-4 md:col-span-8">
            <div className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
              {current.title}
            </div>

            {/* Comic Speech Bubble */}
            <div className="relative rounded-3xl border-2 border-white/60 bg-white p-5 text-slate-900 shadow-2xl">
              <p className="text-base font-extrabold leading-relaxed sm:text-lg">
                &ldquo;{current.dialogue_bubble}&rdquo;
              </p>
            </div>

            {/* Spotlight Key Word Card */}
            {current.key_word && (
              <div className="inline-flex items-center gap-3 rounded-2xl border border-amber-300/60 bg-slate-950/70 px-4 py-3 backdrop-blur-md">
                <Sparkles className="h-5 w-5 shrink-0 text-amber-300" />
                <div>
                  <div className="text-sm font-extrabold text-amber-300">{current.key_word}</div>
                  {current.key_word_meaning && (
                    <div className="text-xs text-slate-200">{current.key_word_meaning}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Optional Subtitle Captions Bar */}
        {showCaptions && (
          <div className="relative z-10 rounded-2xl bg-slate-950/75 px-4 py-2.5 text-center text-xs font-semibold text-white/95 backdrop-blur-md">
            {current.narration}
          </div>
        )}
      </div>

      {/* Video Player Controls Bar */}
      <div className="space-y-3 bg-slate-950 p-5">
        {/* Scrubbable Scene Timeline */}
        <div className="flex gap-1.5">
          {scenes.map((sc, i) => (
            <button
              key={sc.scene_number}
              type="button"
              onClick={() => setSceneIdx(i)}
              title={sc.title}
              className={`h-2.5 flex-1 rounded-full transition ${
                i === sceneIdx
                  ? 'bg-amber-400'
                  : i < sceneIdx
                  ? 'bg-emerald-500'
                  : 'bg-slate-700 hover:bg-slate-600'
              }`}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-md hover:bg-amber-300"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {playing ? 'Pause Cartoon' : sceneIdx === scenes.length - 1 ? 'Replay Scene' : 'Play Cartoon Video'}
              {playing && <SoundWave active color="bg-slate-950" />}
            </button>

            <button
              type="button"
              disabled={sceneIdx === 0}
              onClick={() => setSceneIdx((i) => Math.max(0, i - 1))}
              className="rounded-xl bg-white/10 p-2.5 text-white hover:bg-white/20 disabled:opacity-35"
              title="Previous Scene"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={sceneIdx >= scenes.length - 1}
              onClick={() => setSceneIdx((i) => Math.min(scenes.length - 1, i + 1))}
              className="rounded-xl bg-white/10 p-2.5 text-white hover:bg-white/20 disabled:opacity-35"
              title="Next Scene"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSceneIdx(0);
                setPlaying(true);
              }}
              className="rounded-xl bg-white/10 p-2.5 text-white hover:bg-white/20"
              title="Restart from Scene 1"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setRate((r) => (r === 0.95 ? 0.72 : 0.95))}
              className="rounded-xl bg-white/10 px-3 py-2 font-bold text-white hover:bg-white/20"
            >
              Speed: {rate === 0.95 ? '1.0x' : '0.7x (Slow)'}
            </button>
            <button
              type="button"
              onClick={() => setShowCaptions((c) => !c)}
              className={`rounded-xl p-2 ${
                showCaptions ? 'bg-indigo-600 text-white' : 'bg-white/10 text-slate-300'
              }`}
              title="Toggle Subtitles"
            >
              <Subtitles className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20"
              title="Mute / Unmute Voiceover"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
