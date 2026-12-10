'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  Brain,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Play,
  Sparkles,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import { apiFetch, speakText } from '@/lib/api';

interface RevisionItem {
  id: number;
  chapter_id: number;
  concept_title: string;
  short_concept: string;
  key_fact: string | null;
  day_number: number;
  due_date: string;
  completed_at: string | null;
  chapter?: { id: number; title: string };
}

interface TestAttempt {
  id: number;
  test_type: string;
  title: string;
  score_pct: number;
  grade: string;
  completed_at: string;
}

interface GeneratedTest {
  test_type: string;
  title: string;
  description: string;
  time_limit_sec: number;
  questions: Array<{
    id: number;
    chapter_title: string;
    prompt: string;
    options: string[];
    correct_answer: string;
    explanation: string | null;
  }>;
}

const TEST_LADDER = [
  {
    type: 'weekly_speed_revision',
    label: 'Weekly Speed Revision',
    sub: 'Fast prep before Class Test',
    badge: 'Step 2 • 2 min',
    color: 'from-amber-500 to-orange-500',
  },
  {
    type: 'weekly_class_test',
    label: 'Weekly Class Test',
    sub: 'This week’s chapter quiz',
    badge: 'Step 3 • 5 min',
    color: 'from-indigo-600 to-violet-600',
  },
  {
    type: 'half_yearly',
    label: 'Half-Yearly Test',
    sub: 'Mid-year multi-chapter exam',
    badge: 'Step 4 • 15 min',
    color: 'from-emerald-600 to-teal-600',
  },
  {
    type: 'semester',
    label: 'Semester-Wise Exam',
    sub: 'Full semester syllabus test',
    badge: 'Step 5 • 20 min',
    color: 'from-rose-600 to-pink-600',
  },
] as const;

export function DailyRevisionAndTests() {
  const [dueToday, setDueToday] = useState<RevisionItem[]>([]);
  const [upcoming, setUpcoming] = useState<RevisionItem[]>([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [history, setHistory] = useState<TestAttempt[]>([]);
  const [activeTest, setActiveTest] = useState<GeneratedTest | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState<{
    score_pct: number;
    grade: string;
    correct_answers: number;
    total_questions: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    try {
      const res = await apiFetch<{
        due_today: RevisionItem[];
        upcoming_4day: RevisionItem[];
        completed_count: number;
        test_history: TestAttempt[];
      }>('/student/revisions');
      setDueToday(res.due_today);
      setUpcoming(res.upcoming_4day);
      setCompletedCount(res.completed_count);
      setHistory(res.test_history);
    } catch {
      // ignore if guest
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!activeTest || result) return;
    if (secondsLeft <= 0) return;
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [activeTest, result, secondsLeft]);

  const markRevised = async (id: number) => {
    await apiFetch(`/student/revisions/${id}/complete`, { method: 'POST' });
    await load();
  };

  const launchTest = async (testType: string) => {
    setResult(null);
    setAnswers({});
    const data = await apiFetch<GeneratedTest>(`/student/structured-tests/${testType}`);
    setActiveTest(data);
    setSecondsLeft(data.time_limit_sec);
  };

  const submitTest = async () => {
    if (!activeTest) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        score_pct: number;
        grade: string;
        correct_answers: number;
        total_questions: number;
      }>('/student/structured-tests/submit', {
        method: 'POST',
        body: JSON.stringify({
          test_type: activeTest.test_type,
          title: activeTest.title,
          answers,
          duration_seconds: Math.max(1, activeTest.time_limit_sec - secondsLeft),
        }),
      });
      setResult(res);
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. 4-DAY CONSECUTIVE SHORT CONCEPT REPETITION LOOP */}
      <div className="rounded-3xl border border-indigo-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-800">
              <Brain className="h-3.5 w-3.5" />
              4-Day Consecutive Short-Concept Memory Loop
            </span>
            <h3 className="mt-1 text-base font-extrabold text-slate-900">
              Today&apos;s Quick Concept Repeats ({dueToday.length} due)
            </h3>
            <p className="text-[11px] text-slate-500">
              Everything you learn today automatically repeats as a 15-second short concept for the
              next 4 consecutive days so you never forget before exams!
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            {completedCount} Revised
          </span>
        </div>

        {dueToday.length === 0 ? (
          <div className="rounded-2xl bg-emerald-50 p-4 text-xs font-bold text-emerald-800">
            ✓ All short concepts due today are revised! Open any chapter to schedule its next 4 days
            of concept repeats.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {dueToday.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/60 to-white p-4 space-y-2.5"
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-extrabold">
                    <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-white">
                      Day {item.day_number} of 4
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speakText(`${item.concept_title}. ${item.short_concept}`, 0.94)
                      }
                      className="inline-flex items-center gap-1 text-indigo-700 hover:underline"
                    >
                      <Volume2 className="h-3.5 w-3.5" /> Listen
                    </button>
                  </div>
                  <div className="mt-2 text-xs font-extrabold text-slate-900">
                    {item.concept_title}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    {item.short_concept}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-indigo-100 pt-2">
                  <span className="truncate text-[10px] font-semibold text-slate-400">
                    {item.chapter?.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => markRevised(item.id)}
                    className="btn-tactile inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-extrabold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Got It ✓
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {upcoming.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            <span className="font-extrabold text-slate-700">Scheduled Next Days:</span>
            {upcoming.slice(0, 4).map((u) => (
              <span
                key={u.id}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600"
              >
                Day {u.day_number} ({u.due_date.slice(5, 10)}): {u.concept_title.slice(0, 22)}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 2. 4-TIER ASSESSMENT LADDER (SPEED REVISION -> WEEKLY -> HALF-YEARLY -> SEMESTER) */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
              <GraduationCap className="h-3.5 w-3.5" />
              Structured Exam Progression Ladder
            </span>
            <h3 className="mt-1 text-base font-extrabold text-slate-900">
              Weekly Speed Revision → Class Test → Half-Yearly → Semester Exam
            </h3>
          </div>
          {history.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-extrabold text-slate-700">
              <Award className="h-3.5 w-3.5 text-amber-500" />
              Latest: {history[0].score_pct}% ({history[0].grade})
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {TEST_LADDER.map((tier) => (
            <button
              key={tier.type}
              type="button"
              onClick={() => launchTest(tier.type)}
              className="btn-tactile group flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:border-indigo-300 hover:bg-white hover:shadow-md"
            >
              <div>
                <span
                  className={`inline-block rounded-full bg-gradient-to-r px-2.5 py-0.5 text-[10px] font-extrabold text-white ${tier.color}`}
                >
                  {tier.badge}
                </span>
                <div className="mt-1.5 text-sm font-extrabold text-slate-900 group-hover:text-indigo-700">
                  {tier.label}
                </div>
                <div className="text-[11px] text-slate-500">{tier.sub}</div>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white group-hover:bg-indigo-600">
                <Play className="ml-0.5 h-4 w-4" />
              </span>
            </button>
          ))}
        </div>

        {/* Active Interactive Test Runner */}
        {activeTest && (
          <div className="animate-pop-in rounded-3xl border-2 border-indigo-400 bg-slate-50 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <div className="text-sm font-extrabold text-indigo-900">{activeTest.title}</div>
                <div className="text-[11px] text-slate-500">{activeTest.description}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
                  <Timer className="h-3.5 w-3.5" />
                  {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTest(null)}
                  className="rounded-full bg-white p-1.5 text-slate-500 shadow-xs"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {result ? (
              <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-5 text-center space-y-2">
                <Sparkles className="mx-auto h-7 w-7 text-emerald-600" />
                <div className="text-2xl font-extrabold text-emerald-900">
                  {result.score_pct}% • Grade {result.grade}
                </div>
                <div className="text-xs font-bold text-emerald-800">
                  {result.correct_answers} / {result.total_questions} correct — recorded in your
                  academic progress history!
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeTest.questions.map((q, idx) => (
                  <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4">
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
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                              answers[q.id] === opt
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                                : 'border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Type your answer..."
                        className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={submitTest}
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Clock className="h-3.5 w-3.5" />
                  {submitting ? 'Grading...' : `Submit ${activeTest.title}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
