'use client';

import React, { useState } from 'react';
import { Brain, CheckCircle2, Eye, EyeOff, Hash, Sparkles, Volume2 } from 'lucide-react';
import { speakText } from '@/lib/api';
import type { NumberMemoryFact } from '@/lib/types';

interface Props {
  facts: NumberMemoryFact[];
  chapterTitle: string;
  onReward?: (msg: string) => void;
}

export function NumberMemoryTrainer({ facts, chapterTitle, onReward }: Props) {
  const [mode, setMode] = useState<'study' | 'drill'>('study');
  const [revealedIds, setRevealedIds] = useState<Set<number>>(() => new Set());
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [masteredIds, setMasteredIds] = useState<Set<number>>(() => new Set());

  const handlePickOption = (fact: NumberMemoryFact, opt: string) => {
    setAnswers((prev) => ({ ...prev, [fact.id]: opt }));
    if (opt === fact.value && !masteredIds.has(fact.id)) {
      setMasteredIds((prev) => new Set(prev).add(fact.id));
      onReward?.(`🔢 +20 XP • Memorised "${fact.value}"!`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-amber-50 p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-[11px] font-extrabold text-indigo-800">
            <Hash className="h-3.5 w-3.5" />
            Years, Dates &amp; Numbers Memory Trainer
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-slate-900">
            Memorise Every Year &amp; Number in &ldquo;{chapterTitle}&rdquo;
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Automatically extracted {facts.length} important number(s)/year(s) from this chapter
            with mnemonic tricks and instant hide-and-recall practice.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-2xl bg-emerald-100 px-3.5 py-2 text-xs font-extrabold text-emerald-800">
            Mastered: {masteredIds.size} / {facts.length}
          </span>
          <div className="flex rounded-2xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setMode('study')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold ${
                mode === 'study' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              1. Study Tricks
            </button>
            <button
              type="button"
              onClick={() => setMode('drill')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold ${
                mode === 'drill' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              2. Recall Quiz
            </button>
          </div>
        </div>
      </div>

      {mode === 'study' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {facts.map((fact) => {
            const hidden = revealedIds.has(fact.id);
            return (
              <div
                key={fact.id}
                className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-amber-900">
                      {fact.kind} • Page {fact.page_number}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          speakText(`${fact.value}. ${fact.context_sentence}`, 0.9)
                        }
                        className="rounded-full bg-indigo-50 p-2 text-indigo-700 hover:bg-indigo-100"
                        title="Listen aloud"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(fact.id)) next.delete(fact.id);
                            else next.add(fact.id);
                            return next;
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-extrabold text-slate-700"
                      >
                        {hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        {hidden ? 'Show Number' : 'Hide to Test'}
                      </button>
                    </div>
                  </div>

                  <div className="text-3xl font-extrabold tracking-tight text-indigo-700">
                    {hidden ? '• • • •' : fact.value}
                  </div>

                  <p className="rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                    {hidden ? fact.masked_sentence : fact.context_sentence}
                  </p>
                </div>

                <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                  <Brain className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <span className="font-extrabold">Memory Trick: </span>
                    {fact.memory_tip}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {facts.map((fact, idx) => {
            const picked = answers[fact.id];
            const isCorrect = picked === fact.value;
            return (
              <div
                key={fact.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-indigo-700">
                    Memory Check #{idx + 1} ({fact.kind.toUpperCase()})
                  </span>
                  {isCorrect && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-extrabold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Memorised!
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold leading-relaxed text-slate-900">
                  {fact.masked_sentence}
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {fact.options.map((opt) => {
                    const selected = picked === opt;
                    const rightChoice = picked && opt === fact.value;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handlePickOption(fact, opt)}
                        className={`btn-tactile rounded-2xl border-2 px-4 py-3 text-sm font-extrabold transition ${
                          rightChoice
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                            : selected
                            ? 'border-rose-400 bg-rose-50 text-rose-800'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-400 hover:bg-indigo-50'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {picked && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>{fact.memory_tip}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
