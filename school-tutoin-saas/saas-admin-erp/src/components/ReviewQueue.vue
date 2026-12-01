<script setup lang="ts">
import { ref } from 'vue';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Film,
  Headphones,
  Rocket,
  Trash2,
  Volume2,
} from 'lucide-vue-next';
import { apiRequest, assetUrl, speakText } from '../lib/api';

const props = defineProps<{
  chapters: any[];
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'preview', chapter: any): void;
  (e: 'editChapter', chapter: any): void;
  (e: 'deleteChapter', chapter: any): void;
  (e: 'notify', msg: string, type?: 'ok' | 'err'): void;
}>();

const filterStatus = ref<'all' | 'in_review' | 'published'>('all');
const editingSpan = ref<any | null>(null);
const spanDraft = ref({ ipa_phonetic: '', meaning_en: '', ar: '', ml: '', hi: '', simple_example: '' });

const openEditSpan = (span: any) => {
  editingSpan.value = span;
  spanDraft.value = {
    ipa_phonetic: span.ipa_phonetic || '',
    meaning_en: span.meaning_en || '',
    ar: span.translations?.ar || '',
    ml: span.translations?.ml || '',
    hi: span.translations?.hi || '',
    simple_example: span.simple_example || '',
  };
};

const saveSpan = async () => {
  if (!editingSpan.value) return;
  try {
    await apiRequest(`/admin/word-spans/${editingSpan.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ipa_phonetic: spanDraft.value.ipa_phonetic,
        meaning_en: spanDraft.value.meaning_en,
        translations: {
          ...(editingSpan.value.translations || {}),
          ar: spanDraft.value.ar,
          ml: spanDraft.value.ml,
          hi: spanDraft.value.hi,
        },
        simple_example: spanDraft.value.simple_example,
      }),
    });
    emit('notify', `Updated word meaning for "${editingSpan.value.surface_word}".`, 'ok');
    editingSpan.value = null;
    emit('refresh');
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : 'Failed to save word.', 'err');
  }
};

const publishChapter = async (ch: any) => {
  try {
    await apiRequest(`/admin/chapters/${ch.id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision: 'published', notes: 'Approved via Vue SaaS ERP.' }),
    });
    emit('notify', `Chapter "${ch.title}" approved & published live!`, 'ok');
    emit('refresh');
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : 'Publish failed.', 'err');
  }
};

const filtered = () => {
  if (filterStatus.value === 'all') return props.chapters;
  if (filterStatus.value === 'published') {
    return props.chapters.filter((c) => c.review_status === 'published');
  }
  return props.chapters.filter((c) => c.review_status !== 'published');
};
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-extrabold">Teacher Review Queue &amp; Published Chapters</h2>
        <p class="text-xs opacity-70">
          Human-in-the-loop quality gate: inspect AI Cover Art, Cartoon Video, Audio &amp; Word Meanings before publishing.
        </p>
      </div>
      <div class="flex gap-1.5">
        <button
          v-for="tab in [
            { id: 'all', label: `All (${chapters.length})` },
            { id: 'in_review', label: `Pending Review (${chapters.filter((c) => c.review_status !== 'published').length})` },
            { id: 'published', label: `Published (${chapters.filter((c) => c.review_status === 'published').length})` },
          ]"
          :key="tab.id"
          type="button"
          class="rounded-xl px-3.5 py-2 text-xs font-extrabold"
          :style="
            filterStatus === tab.id
              ? 'background: var(--erp-accent); color: #fff'
              : 'background: var(--erp-surface); border: 1px solid var(--erp-border)'
          "
          @click="filterStatus = tab.id as any"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <!-- Inline Word Meaning Editor -->
    <form
      v-if="editingSpan"
      class="erp-surface rounded-2xl border-2 p-5 space-y-3 shadow-md"
      style="border-color: var(--erp-accent)"
      @submit.prevent="saveSpan"
    >
      <div class="flex items-center justify-between">
        <span class="text-sm font-extrabold">
          Editing Word Span: “{{ editingSpan.surface_word }}”
        </span>
        <button type="button" class="text-xs font-bold opacity-70 hover:opacity-100" @click="editingSpan = null">
          Cancel
        </button>
      </div>
      <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <input v-model="spanDraft.ipa_phonetic" placeholder="IPA /.../" class="erp-input rounded-xl px-3 py-2 font-mono text-xs" />
        <input v-model="spanDraft.meaning_en" required placeholder="English Meaning" class="erp-input rounded-xl px-3 py-2 text-xs" />
        <input v-model="spanDraft.ar" placeholder="Arabic (العربية)" dir="rtl" class="erp-input rounded-xl px-3 py-2 text-xs font-bold" />
        <input v-model="spanDraft.ml" placeholder="Malayalam" class="erp-input rounded-xl px-3 py-2 text-xs font-bold" />
        <input v-model="spanDraft.hi" placeholder="Hindi" class="erp-input rounded-xl px-3 py-2 text-xs font-bold" />
      </div>
      <button type="submit" class="erp-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold">
        Save Word Correction
      </button>
    </form>

    <!-- Chapter Cards -->
    <div v-for="ch in filtered()" :key="ch.id" class="erp-surface rounded-3xl border p-5 shadow-xs space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b pb-4" style="border-color: var(--erp-border)">
        <div class="flex items-center gap-4">
          <img
            v-if="ch.cover_image_url"
            :src="assetUrl(ch.cover_image_url)"
            :alt="ch.title"
            class="h-16 w-28 rounded-xl border object-cover shadow-xs"
          />
          <div>
            <div class="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
              <span
                :class="[
                  'rounded-full px-2.5 py-0.5 uppercase',
                  ch.review_status === 'published'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900',
                ]"
              >
                {{ ch.review_status }}
              </span>
              <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                {{ ch.textbook_version?.textbook?.board?.name || 'International' }} •
                {{ ch.textbook_version?.textbook?.grade_level || '' }} •
                {{ ch.textbook_version?.textbook?.subject || '' }}
              </span>
              <span
                v-if="(ch.cartoon_video_scenes?.length || 0) > 0"
                class="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-700"
              >
                <Film class="h-3 w-3" /> {{ ch.cartoon_video_scenes.length }} Cartoon Scenes
              </span>
              <span
                v-if="ch.audio_lesson?.tracks?.length"
                class="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-700"
              >
                <Headphones class="h-3 w-3" /> {{ ch.audio_lesson.tracks.length }} Audio Tracks
              </span>
            </div>
            <h3 class="mt-1.5 text-lg font-extrabold">{{ ch.title }}</h3>
            <p class="text-xs opacity-70">{{ ch.textbook_version?.textbook?.title }}</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="erp-surface-muted inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-extrabold hover:opacity-85"
            @click="emit('preview', ch)"
          >
            <Eye class="h-3.5 w-3.5" /> View
          </button>
          <button
            type="button"
            class="erp-surface-muted inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-extrabold hover:opacity-85"
            @click="emit('editChapter', ch)"
          >
            <Edit3 class="h-3.5 w-3.5" /> Edit
          </button>
          <button
            v-if="ch.review_status !== 'published'"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
            @click="publishChapter(ch)"
          >
            <Rocket class="h-3.5 w-3.5" /> Approve &amp; Publish
          </button>
          <span
            v-else
            class="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-700"
          >
            <CheckCircle2 class="h-3.5 w-3.5" /> Live
          </span>
          <button
            type="button"
            class="rounded-xl bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
            @click="emit('deleteChapter', ch)"
          >
            <Trash2 class="h-4 w-4" />
          </button>
        </div>
      </div>

      <!-- Clickable Word Spans Preview -->
      <div v-if="ch.paragraphs?.[0]?.word_spans?.length" class="flex flex-wrap gap-2">
        <button
          v-for="span in ch.paragraphs[0].word_spans.slice(0, 8)"
          :key="span.id"
          type="button"
          class="erp-surface-muted inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition hover:border-indigo-400"
          @click="openEditSpan(span)"
        >
          <span class="font-extrabold">{{ span.surface_word }}</span>
          <span v-if="span.translations?.ar" class="font-bold text-emerald-700">{{ span.translations.ar }}</span>
          <Volume2
            class="h-3.5 w-3.5 opacity-60 hover:opacity-100"
            @click.stop="speakText(span.surface_word, 0.9)"
          />
        </button>
      </div>
    </div>
  </div>
</template>
