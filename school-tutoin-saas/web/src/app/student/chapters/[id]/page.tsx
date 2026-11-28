'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { InteractiveChapterReader } from '@/components/InteractiveChapterReader';
import type { ChapterDetail } from '@/lib/types';

function ChapterReaderContent() {
  const params = useParams<{ id: string }>();
  const [chapter, setChapter] = useState<ChapterDetail | null>(null);
  const [error, setError] = useState<{ message: string; requiresUpgrade?: boolean } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ chapter: ChapterDetail }>(`/chapters/${params.id}`);
        setChapter(res.chapter);
      } catch (err) {
        if (err instanceof ApiError) {
          setError({
            message: err.message,
            requiresUpgrade: Boolean(err.data?.requires_upgrade),
          });
        } else {
          setError({ message: 'Unable to load chapter.' });
        }
      } finally {
        setLoading(false);
      }
    };
    if (params.id) load();
  }, [params.id]);

  return (
    <>
      {loading && (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading interactive textbook chapter...
        </div>
      )}

      {!loading && error && (
        <div className="mx-auto max-w-xl rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
          <Lock className="mx-auto h-10 w-10 text-amber-600" />
          <h2 className="mt-4 text-xl font-extrabold text-slate-900">Chapter Access Restricted</h2>
          <p className="mt-2 text-sm text-slate-700">{error.message}</p>
          {error.requiresUpgrade && (
            <Link
              href="/pricing"
              className="mt-5 inline-block rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              View Student &amp; School Plans
            </Link>
          )}
        </div>
      )}

      {!loading && chapter && <InteractiveChapterReader chapter={chapter} />}
    </>
  );
}

export default function ChapterReaderPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/student"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Student Studio
      </Link>

      <Suspense
        fallback={
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading interactive textbook chapter...
          </div>
        }
      >
        <ChapterReaderContent />
      </Suspense>
    </div>
  );
}
