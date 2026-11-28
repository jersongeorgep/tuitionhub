'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Languages,
  Layers,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '@/context/AuthContext';
import { speakText } from '@/lib/api';

const HERO_DEMO_WORDS: Record<
  string,
  {
    word: string;
    ipa: string;
    en: string;
    ml: string;
    hi: string;
    example: string;
  }
> = {
  beautiful: {
    word: 'beautiful',
    ipa: '/ˈbjuːtɪfəl/',
    en: 'Very pretty or pleasing to see.',
    ml: 'മനോഹരമായ',
    hi: 'सुंदर',
    example: 'The garden has beautiful flowers.',
  },
  garden: {
    word: 'garden',
    ipa: '/ˈɡɑːrdən/',
    en: 'A piece of land where flowers, fruits, or plants grow.',
    ml: 'പൂന്തോട്ടം',
    hi: 'बगीचा',
    example: 'Grandfather waters our green garden every morning.',
  },
  bank: {
    word: 'bank',
    ipa: '/bæŋk/',
    en: 'The raised land along the side of a river (contextual river meaning!).',
    ml: 'നദീതീരം',
    hi: 'नदी का किनारा',
    example: 'The little bird rested on the grassy river bank.',
  },
};

export default function HomePage() {
  const { demoLogin } = useAuth();
  const router = useRouter();
  const [selectedWord, setSelectedWord] = useState<string>('beautiful');
  const [langTab, setLangTab] = useState<'en' | 'ml' | 'hi'>('ml');
  const [loadingRole, setLoadingRole] = useState<string | null>(null);

  const activeDemo = HERO_DEMO_WORDS[selectedWord];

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
    <div className="bg-gradient-to-b from-indigo-50/60 via-white to-slate-50">
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              One Platform • LKG to Class 12 • Kerala State Board &amp; CBSE
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.12]">
              Learn every chapter.{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-emerald-600 bg-clip-text text-transparent">
                Understand every word.
              </span>{' '}
              Manage every school day.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              School Tutoin transforms textbooks into tap-to-understand interactive chapters with
              contextual English &amp; Malayalam meanings, pronunciation audio, teacher-reviewed AI
              worksheets, and a complete multi-tenant school management workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => launchDemo('aarav.student@example.com', '/student')}
                disabled={!!loadingRole}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700"
              >
                Try Interactive Reader
                <ArrowRight className="h-4 w-4" />
              </button>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                View Individual &amp; School Plans
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
              <div>
                <div className="text-xl font-bold text-slate-900">1 Identity</div>
                <div className="text-xs text-slate-500">Home &amp; School without duplicate billing</div>
              </div>
              <div>
                <div className="text-xl font-bold text-slate-900">100% Reviewed</div>
                <div className="text-xs text-slate-500">Teacher approval before publishing AI content</div>
              </div>
              <div>
                <div className="text-xl font-bold text-slate-900">Multi-Tenant</div>
                <div className="text-xs text-slate-500">Strict per-school data &amp; seat isolation</div>
              </div>
            </div>
          </div>

          {/* Interactive Live Tap-a-Word Demo Card */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-indigo-100/60">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                    Live Interactive Preview • Class 4 English
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">
                    Tap any highlighted word below
                  </h2>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  Contextual AI
                </span>
              </div>

              {/* Interactive Sentence */}
              <div className="mt-5 rounded-2xl bg-slate-50 p-5 text-xl leading-relaxed text-slate-800">
                The little bird flew over the{' '}
                <button
                  type="button"
                  onClick={() => setSelectedWord('beautiful')}
                  className={`rounded-lg px-2 py-0.5 font-semibold transition ${
                    selectedWord === 'beautiful'
                      ? 'bg-amber-200 text-slate-950 ring-2 ring-amber-400'
                      : 'bg-indigo-100/80 text-indigo-800 underline decoration-indigo-400 decoration-dotted underline-offset-4 hover:bg-indigo-200'
                  }`}
                >
                  beautiful
                </button>{' '}
                <button
                  type="button"
                  onClick={() => setSelectedWord('garden')}
                  className={`rounded-lg px-2 py-0.5 font-semibold transition ${
                    selectedWord === 'garden'
                      ? 'bg-amber-200 text-slate-950 ring-2 ring-amber-400'
                      : 'bg-indigo-100/80 text-indigo-800 underline decoration-indigo-400 decoration-dotted underline-offset-4 hover:bg-indigo-200'
                  }`}
                >
                  garden
                </button>{' '}
                and rested beside the grassy river{' '}
                <button
                  type="button"
                  onClick={() => setSelectedWord('bank')}
                  className={`rounded-lg px-2 py-0.5 font-semibold transition ${
                    selectedWord === 'bank'
                      ? 'bg-amber-200 text-slate-950 ring-2 ring-amber-400'
                      : 'bg-indigo-100/80 text-indigo-800 underline decoration-indigo-400 decoration-dotted underline-offset-4 hover:bg-indigo-200'
                  }`}
                >
                  bank
                </button>
                .
              </div>

              {/* Word Popup Card */}
              <div className="mt-4 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-extrabold text-indigo-950">
                        {activeDemo.word}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs text-slate-600 shadow-xs">
                        {activeDemo.ipa}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakText(activeDemo.word, 1.0)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Normal
                    </button>
                    <button
                      type="button"
                      onClick={() => speakText(activeDemo.word, 0.6)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Slow
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex gap-1.5">
                  {(
                    [
                      ['en', 'English'],
                      ['ml', 'Malayalam'],
                      ['hi', 'Hindi'],
                    ] as const
                  ).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLangTab(code)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                        langTab === code
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="mt-3 space-y-2 text-sm text-slate-700">
                  <p>
                    <span className="font-semibold text-slate-900">Meaning: </span>
                    {activeDemo.en}
                  </p>
                  {langTab === 'ml' && (
                    <p className="rounded-lg bg-emerald-50 px-3 py-2 text-base font-bold text-emerald-800">
                      Malayalam: {activeDemo.ml}
                    </p>
                  )}
                  {langTab === 'hi' && (
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-base font-bold text-amber-900">
                      Hindi: {activeDemo.hi}
                    </p>
                  )}
                  <p className="rounded-lg bg-white/80 px-3 py-2 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Simple example: </span>
                    &ldquo;{activeDemo.example}&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Experiences Launcher */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Explore all 5 SaaS experiences in 1 click
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every portal shares one Laravel multi-tenant backend, unified subscription
              entitlements, and real seeded Kerala State Board &amp; CBSE content.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {DEMO_ACCOUNTS.map((acc, idx) => {
              const icons = [BookOpen, Languages, Users, Building2, Sparkles];
              const Icon = icons[idx] || ShieldCheck;
              return (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => launchDemo(acc.email, acc.route)}
                  disabled={!!loadingRole}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-left transition hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:shadow-lg"
                >
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white transition">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-slate-900">{acc.label}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{acc.sub}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                    {loadingRole === acc.email ? 'Signing in...' : 'Open Workspace'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Architecture Highlights */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Layers,
              title: 'Character-Offset Contextual Word Spans',
              desc: 'Words like "bank" resolve cleanly to river bank (നദീതീരം) in stories and financial bank (ബാങ്ക്) in civic lessons because every meaning is anchored to paragraph offsets.',
            },
            {
              icon: ShieldCheck,
              title: 'Human-Reviewed AI Content Pipeline',
              desc: 'Upload textbook text once to generate paragraphs, translations, MCQs, flashcards, and worksheets. Chapters remain gated in review until a teacher approves and publishes.',
            },
            {
              icon: CheckCircle2,
              title: 'Hybrid B2B School + B2C Parent SaaS',
              desc: 'Parents can track multiple children under one login. Students covered by a school seat automatically unlock full content at home with duplicate-billing protection.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <Icon className="h-6 w-6 text-indigo-600" />
                <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
