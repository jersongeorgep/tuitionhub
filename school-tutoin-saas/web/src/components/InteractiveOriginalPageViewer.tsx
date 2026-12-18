'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Bot,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Pause,
  Play,
  Sparkles,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiAssetUrl, speakText, stopSpeaking } from '@/lib/api';
import { SoundWave } from '@/components/SoundWave';
import type { ChapterDetail, PageWordHotspot, WordSpan } from '@/lib/types';

interface Props {
  chapter: ChapterDetail;
  lang: 'ar' | 'ml' | 'hi' | 'en';
  onChangeLang: (l: 'ar' | 'ml' | 'hi' | 'en') => void;
  savedIds: Set<number>;
  onToggleSaveWord: (span: WordSpan) => void;
  onAskAboutWord: (wordOrPrompt: string) => void;
  onWordTapped?: (span: WordSpan) => void;
}

export function InteractiveOriginalPageViewer({
  chapter,
  lang,
  onChangeLang,
  savedIds,
  onToggleSaveWord,
  onAskAboutWord,
  onWordTapped,
}: Props) {
  const pages = useMemo(() => {
    if (chapter.source_pages && chapter.source_pages.length > 0) {
      return chapter.source_pages;
    }
    if (chapter.source_pdf_path) {
      const isPdf = chapter.source_pdf_path.toLowerCase().endsWith('.pdf');
      return [
        {
          page_number: 1,
          file_url: chapter.source_pdf_path,
          file_type: (isPdf ? 'pdf' : 'image') as 'pdf' | 'image',
          pdf_page_index: 1,
          original_name: chapter.source_reference || 'Original Textbook Page',
          hotspots: [],
        },
      ];
    }
    return [];
  }, [chapter]);

  const allSpansById = useMemo(() => {
    const map = new Map<number, WordSpan>();
    chapter.paragraphs.forEach((p) => {
      p.word_spans.forEach((w) => map.set(w.id, w));
    });
    return map;
  }, [chapter.paragraphs]);

  const allSpansByWord = useMemo(() => {
    const map = new Map<string, WordSpan>();
    chapter.paragraphs.forEach((p) => {
      p.word_spans.forEach((w) => {
        const key = w.surface_word.toLowerCase().trim();
        if (!map.has(key)) map.set(key, w);
      });
    });
    return map;
  }, [chapter.paragraphs]);

  const [pageIdx, setPageIdx] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [showHotspots, setShowHotspots] = useState(true);
  const [activeSpan, setActiveSpan] = useState<WordSpan | null>(
    () => chapter.paragraphs[0]?.word_spans[0] ?? null
  );
  const [activeHotspot, setActiveHotspot] = useState<PageWordHotspot | null>(null);
  const [readingPage, setReadingPage] = useState(false);
  const [speakingWordMode, setSpeakingWordMode] = useState<'normal' | 'slow' | null>(null);
  const [readRate, setReadRate] = useState(0.95);

  // PDF Canvas + Auto-detected PDF text layer hotspots
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfTextHotspots, setPdfTextHotspots] = useState<PageWordHotspot[]>([]);

  // Tap-anywhere quick lookup pin on scanned pages
  const [customPin, setCustomPin] = useState<{ x: number; y: number } | null>(null);
  const [customWordQuery, setCustomWordQuery] = useState('');

  const currentPage = pages[pageIdx] ?? null;
  const currentUrl = currentPage ? apiAssetUrl(currentPage.file_url) : null;

  // Render exact PDF page onto <canvas> via pdfjs-dist when currentPage.file_type === 'pdf'
  useEffect(() => {
    if (!currentPage || currentPage.file_type !== 'pdf' || !currentUrl) {
      setPdfTextHotspots([]);
      return;
    }

    let cancelled = false;
    setPdfLoading(true);
    setPdfError(null);
    setPdfTextHotspots([]);

    (async () => {
      try {
        const pdfjsLib = await import('pdfjs-dist');
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        const loadingTask = pdfjsLib.getDocument({ url: currentUrl });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        const targetPageNum = Math.min(
          pdfDoc.numPages,
          Math.max(1, currentPage.pdf_page_index || 1)
        );
        const pdfPage = await pdfDoc.getPage(targetPageNum);
        if (cancelled) return;

        const scale = 1.6;
        const viewport = pdfPage.getViewport({ scale });
        const canvas = pdfCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          if (ctx) {
            await pdfPage.render({ canvasContext: ctx, viewport, canvas }).promise;
          }
        }

        // Extract clickable PDF text layer coordinates automatically when digital PDF text exists!
        try {
          const textContent = await pdfPage.getTextContent();
          const detected: PageWordHotspot[] = [];
          const seenSpanIds = new Set<number>();

          for (const item of textContent.items) {
            if (!('str' in item) || !item.str.trim()) continue;
            const words = item.str.split(/\s+/);
            const tx = item.transform; // [scaleX, skewY, skewX, scaleY, x, y]
            const itemW = item.width || 40;
            const itemH = Math.abs(tx[3]) || 14;
            const totalChars = Math.max(1, item.str.length);
            let charCursor = 0;

            for (const rawW of words) {
              const clean = rawW.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '').toLowerCase();
              const matched = allSpansByWord.get(clean);
              if (matched && !seenSpanIds.has(matched.id)) {
                seenSpanIds.add(matched.id);
                const wordX = tx[4] + (charCursor / totalChars) * itemW;
                const wordW = Math.max(24, (rawW.length / totalChars) * itemW);
                const [vx, vy] = viewport.convertToViewportPoint(wordX, tx[5]);
                const xPct = Math.max(0, Math.min(94, (vx / viewport.width) * 100));
                const yPct = Math.max(0, Math.min(95, ((vy - itemH * scale) / viewport.height) * 100));
                const wPct = Math.max(5, Math.min(35, ((wordW * scale) / viewport.width) * 100));
                const hPct = Math.max(2.6, Math.min(8, ((itemH * scale * 1.35) / viewport.height) * 100));

                detected.push({
                  id: `pdf-hs-${matched.id}`,
                  word_span_id: matched.id,
                  surface_word: matched.surface_word,
                  x_pct: Number(xPct.toFixed(2)),
                  y_pct: Number(yPct.toFixed(2)),
                  w_pct: Number(wPct.toFixed(2)),
                  h_pct: Number(hPct.toFixed(2)),
                });
              }
              charCursor += rawW.length + 1;
            }
          }
          if (!cancelled && detected.length > 0) {
            setPdfTextHotspots(detected);
          }
        } catch {
          // Scanned image PDF — uses server hotspots cleanly
        }
      } catch {
        if (!cancelled) {
          setPdfError('Rendering fallback preview — click Open PDF to view full file.');
        }
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentPage, currentUrl, allSpansByWord]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const effectiveHotspots = useMemo(() => {
    if (pdfTextHotspots.length > 0) return pdfTextHotspots;
    return currentPage?.hotspots ?? [];
  }, [pdfTextHotspots, currentPage]);

  const handleHotspotClick = (hs: PageWordHotspot, e: React.MouseEvent) => {
    e.stopPropagation();
    setCustomPin(null);
    const span = allSpansById.get(hs.word_span_id) || allSpansByWord.get(hs.surface_word.toLowerCase());
    if (span) {
      setActiveSpan(span);
      setActiveHotspot(hs);
      onWordTapped?.(span);
      speakText(span.surface_word, 0.95);
    }
  };

  const handlePageBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setCustomPin({ x: Math.min(88, Math.max(8, x)), y: Math.min(88, Math.max(8, y)) });
    setCustomWordQuery('');
  };

  const handleReadFullPage = () => {
    if (readingPage) {
      stopSpeaking();
      setReadingPage(false);
      return;
    }
    const fullText = chapter.paragraphs.map((p) => p.body_text).join('. ');
    if (!fullText) return;
    setReadingPage(true);
    speakText(fullText, readRate);
  };

  const playActiveWord = (mode: 'normal' | 'slow') => {
    if (!activeSpan) return;
    setSpeakingWordMode(mode);
    speakText(activeSpan.surface_word, mode === 'slow' ? 0.56 : 1.0);
    setTimeout(() => setSpeakingWordMode(null), mode === 'slow' ? 1400 : 900);
  };

  if (!currentPage || !currentUrl) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        No original textbook page image or PDF attached to this chapter yet. Upload a scanned PDF or
        textbook page photo in SaaS Admin ERP to make it interactive!
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Book Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-800">
            <FileText className="h-3.5 w-3.5" />
            Original Textbook Page ({currentPage.file_type.toUpperCase()})
          </span>
          <span className="text-xs font-semibold text-slate-500">
            Tap any highlighted word directly on the page for instant audio &amp; meaning!
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReadFullPage}
            className={`btn-tactile inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold shadow-xs transition ${
              readingPage
                ? 'bg-rose-600 text-white'
                : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
          >
            {readingPage ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {readingPage ? 'Stop Reading Page' : 'Read Page Aloud'}
          </button>

          <button
            type="button"
            onClick={() => setReadRate((r) => (r === 0.95 ? 0.72 : 0.95))}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            {readRate === 0.95 ? '1x Speed' : '0.7x Slow'}
          </button>

          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            title="Toggle word highlight boxes"
          >
            {showHotspots ? <Eye className="h-3.5 w-3.5 text-indigo-600" /> : <EyeOff className="h-3.5 w-3.5" />}
            {showHotspots ? 'Highlights On' : 'Clean Page'}
          </button>

          <div className="flex items-center rounded-full border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(75, z - 15))}
              className="rounded-full p-1.5 text-slate-600 hover:bg-white"
              title="Zoom Out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-extrabold text-slate-700">{zoom}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(165, z + 15))}
              className="rounded-full p-1.5 text-slate-600 hover:bg-white"
              title="Zoom In"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Interactive Original Page (Left 7 cols) + Live Word Inspector (Right 5 cols) */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* LEFT: ORIGINAL TEXTBOOK PAGE AS IT IS + CLICKABLE HOTSPOTS */}
        <div className="space-y-3 lg:col-span-7">
          <div className="overflow-auto rounded-[2rem] border-2 border-slate-200 bg-slate-200/70 p-4 shadow-inner">
            <div
              className="relative mx-auto select-none overflow-hidden rounded-2xl bg-white shadow-2xl transition-all duration-200"
              style={{ width: `${zoom}%`, minWidth: '300px' }}
              onClick={handlePageBackgroundClick}
            >
              {currentPage.file_type === 'pdf' ? (
                <div className="relative w-full">
                  {pdfLoading && (
                    <div className="flex h-96 items-center justify-center text-xs font-bold text-slate-500">
                      Rendering original textbook PDF page...
                    </div>
                  )}
                  <canvas
                    ref={pdfCanvasRef}
                    className={`block h-auto w-full ${pdfLoading ? 'hidden' : ''}`}
                  />
                  {pdfError && (
                    <div className="p-6 text-center text-xs text-slate-600">
                      <p>{pdfError}</p>
                      <a
                        href={currentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block font-extrabold text-indigo-600 underline"
                      >
                        Open Raw PDF ↗
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <img
                  src={currentUrl}
                  alt={currentPage.original_name || `Page ${currentPage.page_number}`}
                  className="block h-auto w-full"
                  draggable={false}
                />
              )}

              {/* INTERACTIVE CLICKABLE WORD HOTSPOTS OVERLAID DIRECTLY ON THE PAGE */}
              {effectiveHotspots.map((hs) => {
                const isSelected = activeHotspot?.id === hs.id || activeSpan?.id === hs.word_span_id;
                return (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={(e) => handleHotspotClick(hs, e)}
                    title={`Tap "${hs.surface_word}" for meaning & audio`}
                    style={{
                      left: `${hs.x_pct}%`,
                      top: `${hs.y_pct}%`,
                      width: `${hs.w_pct}%`,
                      height: `${hs.h_pct}%`,
                    }}
                    className={`group absolute rounded-md transition-all focus:outline-none ${
                      isSelected
                        ? 'z-20 border-2 border-indigo-600 bg-amber-300/45 shadow-md ring-4 ring-indigo-500/25'
                        : showHotspots
                        ? 'z-10 border border-indigo-400/70 bg-indigo-400/15 hover:border-indigo-600 hover:bg-amber-300/35'
                        : 'z-10 border border-transparent hover:border-indigo-400 hover:bg-amber-200/30'
                    }`}
                  >
                    <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-md group-hover:block">
                      🔊 {hs.surface_word}
                    </span>
                  </button>
                );
              })}

              {/* TAP-ANYWHERE QUICK LOOKUP PIN ON SCANNED PAGES */}
              {customPin && (
                <div
                  style={{ left: `${customPin.x}%`, top: `${customPin.y}%` }}
                  className="animate-pop-in absolute z-30 w-60 -translate-x-1/2 -translate-y-full rounded-2xl border-2 border-indigo-500 bg-white p-3 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between text-[10px] font-extrabold text-indigo-700">
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3" /> Ask / Look Up Word Here
                    </span>
                    <button type="button" onClick={() => setCustomPin(null)}>
                      <X className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                  <form
                    className="mt-2 flex gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const q = customWordQuery.trim();
                      if (!q) return;
                      const found = allSpansByWord.get(q.toLowerCase());
                      if (found) {
                        setActiveSpan(found);
                        speakText(found.surface_word, 0.95);
                      } else {
                        onAskAboutWord(`Explain "${q}" from page ${currentPage.page_number} in simple words`);
                      }
                      setCustomPin(null);
                    }}
                  >
                    <input
                      type="text"
                      value={customWordQuery}
                      onChange={(e) => setCustomWordQuery(e.target.value)}
                      placeholder="Type word on page..."
                      autoFocus
                      className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-extrabold text-white"
                    >
                      Go
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>

          {/* Multi-Page Flipper */}
          {pages.length > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold">
              <button
                type="button"
                disabled={pageIdx === 0}
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700 hover:bg-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous Page
              </button>
              <span className="text-slate-600">
                Page {pageIdx + 1} of {pages.length} ({currentPage.original_name})
              </span>
              <button
                type="button"
                disabled={pageIdx >= pages.length - 1}
                onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700 hover:bg-slate-200 disabled:opacity-40"
              >
                Next Page <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: STICKY INTERACTIVE WORD POPUP & PAGE VOCABULARY DRAWER */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-5">
          {activeSpan ? (
            <div className="animate-pop-in overflow-hidden rounded-[2rem] border-2 border-indigo-200 bg-white shadow-xl">
              <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-pink-500 p-5 text-white">
                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-indigo-100">
                  <span>✨ Interactive Page Word Popup</span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5">
                    {activeSpan.part_of_speech || 'keyword'}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <h3 className="text-3xl font-extrabold">{activeSpan.surface_word}</h3>
                  <span className="font-mono text-xs text-amber-200">
                    {activeSpan.ipa_phonetic}
                  </span>
                </div>

                {/* Audio Pronunciation Controls */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => playActiveWord('normal')}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-indigo-700 shadow-sm hover:bg-amber-300 hover:text-slate-950"
                  >
                    {speakingWordMode === 'normal' ? (
                      <SoundWave active color="bg-indigo-600" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                    Normal Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => playActiveWord('slow')}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-xs font-extrabold text-white backdrop-blur-md hover:bg-white/30"
                  >
                    {speakingWordMode === 'slow' ? (
                      <SoundWave active color="bg-white" />
                    ) : (
                      <span>🐢</span>
                    )}
                    Slow Audio
                  </button>
                </div>
              </div>

              <div className="space-y-4 p-5">
                {/* Language Switcher */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['ar', 'العربية Arabic'],
                      ['ml', 'മലയാളം Malayalam'],
                      ['hi', 'हिन्दी Hindi'],
                      ['en', 'English'],
                    ] as const
                  ).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onChangeLang(code)}
                      className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                        lang === code
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {lang !== 'en' && activeSpan.translations?.[lang] && (
                  <div
                    dir={lang === 'ar' ? 'rtl' : 'ltr'}
                    className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xl font-extrabold text-emerald-900"
                  >
                    {activeSpan.translations[lang]}
                  </div>
                )}

                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Meaning in This Page Context
                  </div>
                  <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-800">
                    {activeSpan.meaning_en}
                  </p>
                </div>

                {activeSpan.simple_example && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
                    <span className="font-extrabold">Easy Example: </span>
                    {activeSpan.simple_example}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onToggleSaveWord(activeSpan)}
                    className={`btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-extrabold transition ${
                      savedIds.has(activeSpan.id)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-white hover:bg-indigo-600'
                    }`}
                  >
                    {savedIds.has(activeSpan.id) ? (
                      <>
                        <BookmarkCheck className="h-4 w-4" /> Saved in Notebook
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-4 w-4" /> Save Word
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAskAboutWord(`Explain "${activeSpan.surface_word}" with another example`)
                    }
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-extrabold text-indigo-800 hover:bg-indigo-100"
                  >
                    <Bot className="h-4 w-4" /> Ask AI Tutor
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* Quick Clickable Word Index for This Page */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="text-xs font-extrabold text-slate-900">
              All Interactive Words on This Page ({effectiveHotspots.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {effectiveHotspots.map((hs) => (
                <button
                  key={hs.id}
                  type="button"
                  onClick={(e) => handleHotspotClick(hs, e)}
                  className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                    activeSpan?.id === hs.word_span_id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  {hs.surface_word}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
