'use client';

import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Layers,
  Lightbulb,
  Printer,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { apiFetch, speakText, stopSpeaking } from '@/lib/api';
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

export function InteractiveChapterReader({ chapter }: Props) {
  const [activeTab, setActiveTab] = useState<'reader' | 'quiz' | 'flashcards' | 'worksheet'>(
    'reader'
  );
  const [selectedSpan, setSelectedSpan] = useState<WordSpan | null>(
    chapter.paragraphs[0]?.word_spans[0] ?? null
  );
  const [lang, setLang] = useState<'ml' | 'hi' | 'en'>('ml');
  const [fontScale, setFontScale] = useState<number>(1);
  const [showSimpleExplanations, setShowSimpleExplanations] = useState<boolean>(true);
  const [savedIds, setSavedIds] = useState<Set<number>>(() => {
    const set = new Set<number>();
    chapter.paragraphs.forEach((p) =>
      p.word_spans.forEach((w) => {
        if (w.is_saved) set.add(w.id);
      })
    );
    return set;
  });
  const [savingWord, setSavingWord] = useState(false);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [speakingParagraphId, setSpeakingParagraphId] = useState<number | null>(null);

  // Quiz state
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizSummary, setQuizSummary] = useState<{
    score_pct: number;
    correct_answers: number;
    total_questions: number;
    results: QuizResult[];
  } | null>(null);

  // Flashcards state
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});

  const isPrimaryBand = useMemo(
    () =>
      chapter.textbook?.grade_band === 'early' || chapter.textbook?.grade_band === 'primary',
    [chapter.textbook?.grade_band]
  );

  const handleWordTap = (span: WordSpan) => {
    setSelectedSpan(span);
    apiFetch(`/chapters/${chapter.id}/progress`, {
      method: 'POST',
      body: JSON.stringify({ increment_word_taps: 1 }),
    }).catch(() => {});
  };

  const handleSaveWord = async (span: WordSpan) => {
    setSavingWord(true);
    try {
      await apiFetch('/student/vocabulary', {
        method: 'POST',
        body: JSON.stringify({ word_span_id: span.id }),
      });
      setSavedIds((prev) => new Set(prev).add(span.id));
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
        chapter,
      })
    );
    setOfflineSaved(true);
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
    } finally {
      setQuizSubmitting(false);
    }
  };

  /**
   * Renders paragraph text using exact character offset spans so interactive words
   * highlight cleanly in-place even if the same word appears with different meanings elsewhere.
   */
  const renderInteractiveParagraph = (paragraph: Paragraph) => {
    const text = paragraph.body_text;
    const sorted = [...paragraph.word_spans].sort((a, b) => a.start_offset - b.start_offset);
    const segments: React.ReactNode[] = [];
    let cursor = 0;

    sorted.forEach((span) => {
      if (span.start_offset < cursor || span.end_offset > text.length) return;
      if (span.start_offset > cursor) {
        segments.push(
          <span key={`txt-${cursor}`}>{text.slice(cursor, span.start_offset)}</span>
        );
      }
      const isActive = selectedSpan?.id === span.id;
      const isSaved = savedIds.has(span.id);
      segments.push(
        <button
          key={`span-${span.id}`}
          type="button"
          onClick={() => handleWordTap(span)}
          className={`inline-flex items-baseline rounded-lg px-1.5 py-0.5 font-semibold transition ${
            isActive
              ? 'bg-amber-200 text-slate-950 ring-2 ring-amber-400'
              : isSaved
              ? 'bg-emerald-100/90 text-emerald-900 underline decoration-emerald-500 decoration-2 underline-offset-4 hover:bg-emerald-200'
              : 'bg-indigo-50 text-indigo-800 underline decoration-indigo-400 decoration-dotted decoration-2 underline-offset-4 hover:bg-indigo-100'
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

  return (
    <div className="space-y-6">
      {/* Chapter Header Banner */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700">
                {chapter.textbook?.board?.name} • {chapter.textbook?.grade_level}
              </span>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                {chapter.textbook?.subject}
              </span>
              <span className="text-slate-400">
                Chapter {chapter.chapter_number} • ~{chapter.estimated_minutes} min
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {chapter.title}
            </h1>
            {chapter.summary && (
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
                {chapter.summary}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(1.4, Number((s + 0.1).toFixed(2))))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              A+
            </button>
            <button
              type="button"
              onClick={handleDownloadOffline}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                offlineSaved
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              {offlineSaved ? 'Saved Offline' : 'Offline Sync'}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {(
            [
              ['reader', 'Interactive Chapter', BookOpen],
              ['quiz', `Practice Quiz (${chapter.questions.length})`, ClipboardList],
              ['flashcards', `Flashcards & Slides (${chapter.flashcards.length})`, Layers],
              ['worksheet', 'Printable Worksheet', FileText],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: INTERACTIVE CHAPTER READER */}
      {activeTab === 'reader' && (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left: Interactive Paragraphs */}
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs font-medium text-indigo-800">
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Tap any underlined word for instant pronunciation, meaning &amp; translation.
              </span>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showSimpleExplanations}
                  onChange={(e) => setShowSimpleExplanations(e.target.checked)}
                  className="rounded border-indigo-300 text-indigo-600"
                />
                Simple Explanations
              </label>
            </div>

            {chapter.paragraphs.map((paragraph) => (
              <article
                key={paragraph.id}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Page {paragraph.page_number} • Paragraph {paragraph.order_index}
                    </span>
                    {paragraph.heading && (
                      <h2 className="text-lg font-bold text-slate-900">{paragraph.heading}</h2>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleParagraphReadAloud(paragraph)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      speakingParagraphId === paragraph.id
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-indigo-100 hover:text-indigo-700'
                    }`}
                  >
                    <Volume2 className="h-4 w-4" />
                    {speakingParagraphId === paragraph.id ? 'Stop Audio' : 'Listen Paragraph'}
                  </button>
                </div>

                <p
                  className="mt-4 leading-loose text-slate-800"
                  style={{ fontSize: `${(isPrimaryBand ? 1.25 : 1.08) * fontScale}rem` }}
                >
                  {renderInteractiveParagraph(paragraph)}
                </p>

                {showSimpleExplanations && paragraph.simple_explanation && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-emerald-50/70 p-4 text-sm text-emerald-950">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <span className="font-bold">Easy Explanation: </span>
                      {paragraph.simple_explanation}
                    </div>
                  </div>
                )}

                {paragraph.illustration_caption && (
                  <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Visual Cue: </span>
                    {paragraph.illustration_caption}
                  </div>
                )}
              </article>
            ))}

            {/* Key Concepts & Objectives */}
            {chapter.key_concepts.length > 0 && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6">
                <h3 className="text-base font-bold text-slate-900">Key Concepts &amp; Formulas</h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {chapter.key_concepts.map((c, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Right: Sticky Tap-to-Understand Word Inspector */}
          <aside className="lg:sticky lg:top-24 lg:col-span-5">
            {selectedSpan ? (
              <div className="rounded-3xl border-2 border-indigo-200 bg-white p-6 shadow-lg shadow-indigo-100/50">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                      {selectedSpan.part_of_speech} • {selectedSpan.difficulty_level}
                    </span>
                    <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">
                      {selectedSpan.surface_word}
                    </h3>
                    {selectedSpan.ipa_phonetic && (
                      <div className="mt-1 font-mono text-sm text-slate-500">
                        Pronunciation: {selectedSpan.ipa_phonetic}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSpan(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Close word card"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Audio Controls */}
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => speakText(selectedSpan.surface_word, 1.0)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
                  >
                    <Volume2 className="h-4 w-4" />
                    Play Normal
                  </button>
                  <button
                    type="button"
                    onClick={() => speakText(selectedSpan.surface_word, 0.58)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Volume2 className="h-4 w-4" />
                    Play Slow (0.6x)
                  </button>
                </div>

                {/* Language Switcher */}
                <div className="mt-5 flex gap-1.5 rounded-xl bg-slate-100 p-1">
                  {(
                    [
                      ['ml', 'Malayalam'],
                      ['hi', 'Hindi'],
                      ['en', 'English Only'],
                    ] as const
                  ).map(([code, lbl]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                        lang === code ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {/* Meaning + Translation + Example */}
                <div className="mt-4 space-y-3">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Contextual Meaning
                    </div>
                    <p className="mt-1 text-sm font-medium leading-relaxed text-slate-900">
                      {selectedSpan.meaning_en}
                    </p>
                  </div>

                  {lang !== 'en' && selectedSpan.translations?.[lang] && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        {lang === 'ml' ? 'Malayalam Translation' : 'Hindi Translation'}
                      </div>
                      <p className="mt-1 text-xl font-extrabold text-emerald-950">
                        {selectedSpan.translations[lang]}
                      </p>
                    </div>
                  )}

                  {selectedSpan.simple_example && (
                    <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        Simple Example
                      </div>
                      <p className="mt-1 text-sm text-amber-950">
                        &ldquo;{selectedSpan.simple_example}&rdquo;
                      </p>
                    </div>
                  )}
                </div>

                {/* Save to Vocabulary Notebook */}
                <button
                  type="button"
                  disabled={savingWord || savedIds.has(selectedSpan.id)}
                  onClick={() => handleSaveWord(selectedSpan)}
                  className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
                    savedIds.has(selectedSpan.id)
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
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
            ) : (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <BookOpen className="mx-auto h-8 w-8 text-indigo-400" />
                <h3 className="mt-3 text-base font-bold text-slate-800">
                  Tap any highlighted word
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Contextual meaning, pronunciation audio, Malayalam/Hindi translation, and simple
                  examples will appear here instantly.
                </p>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* TAB 2: PRACTICE QUIZ */}
      {activeTab === 'quiz' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Chapter Practice Quiz</h2>
              <p className="text-sm text-slate-500">
                Answer all questions grounded directly in this chapter&apos;s textbook content.
              </p>
            </div>
            {quizSummary && (
              <button
                type="button"
                onClick={() => {
                  setQuizSummary(null);
                  setAnswers({});
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Quiz
              </button>
            )}
          </div>

          {quizSummary && (
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <div className="text-2xl font-extrabold text-emerald-900">
                Score: {quizSummary.score_pct}% ({quizSummary.correct_answers}/
                {quizSummary.total_questions} correct)
              </div>
              <p className="mt-1 text-sm text-emerald-800">
                Your progress and weak-topic revision insights have been saved automatically.
              </p>
            </div>
          )}

          <form onSubmit={handleQuizSubmit} className="mt-6 space-y-6">
            {chapter.questions.map((q, idx) => {
              const graded = quizSummary?.results.find((r) => r.question_id === q.id);
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                    <span>
                      Question {idx + 1} • {q.question_type.replace('_', ' ').toUpperCase()}
                    </span>
                    {q.source_page && <span>Textbook Page {q.source_page}</span>}
                  </div>
                  <p className="mt-2 text-base font-bold text-slate-900">{q.prompt}</p>

                  {q.options && q.options.length > 0 ? (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm transition ${
                            answers[q.id] === opt
                              ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            value={opt}
                            checked={answers[q.id] === opt}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            className="text-indigo-600"
                          />
                          <span>{opt}</span>
                        </label>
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
                      className="mt-3 w-full max-w-md rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  )}

                  {graded && (
                    <div
                      className={`mt-3 rounded-xl px-4 py-3 text-xs ${
                        graded.is_correct
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-rose-100 text-rose-900'
                      }`}
                    >
                      <div className="font-bold">
                        {graded.is_correct
                          ? 'Correct!'
                          : `Correct Answer: ${graded.correct_answer}`}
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
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {quizSubmitting ? 'Grading Quiz...' : 'Submit Answers & Save Score'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: FLASHCARDS & PRESENTATION SLIDES */}
      {activeTab === 'flashcards' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">Revision Flashcards (Click to Flip)</h2>
            <div className="mt-4 space-y-3">
              {chapter.flashcards.map((fc, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() =>
                    setFlippedCards((prev) => ({ ...prev, [i]: !prev[i] }))
                  }
                  className={`w-full rounded-2xl border p-5 text-left transition ${
                    flippedCards[i]
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                      : 'border-indigo-200 bg-indigo-50/50 text-indigo-950 hover:bg-indigo-50'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider opacity-60">
                    {flippedCards[i] ? 'Meaning & Translation' : 'Term • Tap to Flip'}
                  </div>
                  <div className="mt-1 text-base font-bold">
                    {flippedCards[i] ? fc.back : fc.front}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">Lesson Presentation Outline</h2>
            <div className="mt-4 space-y-3">
              {chapter.slide_outline.map((slide) => (
                <div
                  key={slide.slide}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="text-xs font-bold text-indigo-600">Slide {slide.slide}</div>
                  <div className="mt-0.5 text-base font-bold text-slate-900">{slide.title}</div>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                    {slide.bullets.map((b, j) => (
                      <li key={j}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PRINTABLE WORKSHEET */}
      {activeTab === 'worksheet' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Worksheet: {chapter.title}
              </h2>
              <p className="text-xs text-slate-500">
                {chapter.textbook?.title} • {chapter.source_reference}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              Print Worksheet
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {chapter.worksheet_items.map((item, idx) => (
              <div key={idx} className="rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Activity {idx + 1} • {item.type.replace('_', ' ')}
                </div>
                <p className="mt-1 text-sm font-semibold text-slate-900">{item.instruction}</p>
                {item.words && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.words.map((w) => (
                      <span
                        key={w}
                        className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700"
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
