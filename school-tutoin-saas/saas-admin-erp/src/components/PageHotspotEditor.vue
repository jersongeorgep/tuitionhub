<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { CheckCircle2, Crosshair, Save, Trash2 } from 'lucide-vue-next';
import { apiRequest, assetUrl } from '../lib/api';

const props = defineProps<{
  chapter: any;
}>();

const emit = defineEmits<{
  (e: 'saved', chapter: any): void;
  (e: 'notify', msg: string, type?: 'ok' | 'err'): void;
}>();

const localPages = ref<any[]>([]);
const pageIdx = ref(0);
const selectedSpanId = ref<number | null>(null);
const saving = ref(false);

const allSpans = computed(() =>
  (props.chapter?.paragraphs || []).flatMap((p: any) => p.word_spans || [])
);

watch(
  () => props.chapter,
  (ch) => {
    localPages.value = JSON.parse(JSON.stringify(ch?.source_pages || []));
    pageIdx.value = 0;
    selectedSpanId.value = allSpans.value[0]?.id ?? null;
  },
  { immediate: true }
);

const currentPage = computed(() => localPages.value[pageIdx.value] || null);
const activeSpan = computed(() =>
  allSpans.value.find((s: any) => s.id === selectedSpanId.value) || null
);

const handleImageClick = (ev: MouseEvent) => {
  if (!currentPage.value || !activeSpan.value) return;
  const el = ev.currentTarget as HTMLElement;
  const rect = el.getBoundingClientRect();
  const clickX = ((ev.clientX - rect.left) / rect.width) * 100;
  const clickY = ((ev.clientY - rect.top) / rect.height) * 100;

  const wPct = Math.min(24, Math.max(8, activeSpan.value.surface_word.length * 1.45));
  const hPct = 4.2;
  const xPct = Number(Math.max(0, Math.min(100 - wPct, clickX - wPct / 2)).toFixed(2));
  const yPct = Number(Math.max(0, Math.min(100 - hPct, clickY - hPct / 2)).toFixed(2));

  const existingIdx = currentPage.value.hotspots.findIndex(
    (h: any) => h.word_span_id === activeSpan.value.id
  );
  const entry = {
    id: `hs-${activeSpan.value.id}`,
    word_span_id: activeSpan.value.id,
    paragraph_id: activeSpan.value.paragraph_id || null,
    surface_word: activeSpan.value.surface_word,
    x_pct: xPct,
    y_pct: yPct,
    w_pct: Number(wPct.toFixed(2)),
    h_pct: hPct,
  };

  if (existingIdx >= 0) {
    currentPage.value.hotspots.splice(existingIdx, 1, entry);
  } else {
    currentPage.value.hotspots.push(entry);
  }
};

const removeHotspot = (hsId: string) => {
  if (!currentPage.value) return;
  currentPage.value.hotspots = currentPage.value.hotspots.filter((h: any) => h.id !== hsId);
};

const saveHotspots = async () => {
  if (!props.chapter?.id || localPages.value.length === 0) return;
  saving.value = true;
  try {
    const res = await apiRequest(`/admin/chapters/${props.chapter.id}/page-hotspots`, {
      method: 'PATCH',
      body: JSON.stringify({ source_pages: localPages.value }),
    });
    emit('notify', 'Interactive word hotspots saved to original textbook page!', 'ok');
    emit('saved', res.chapter);
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : 'Failed to save hotspots.', 'err');
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div v-if="currentPage" class="erp-surface-muted space-y-4 rounded-2xl border p-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <div class="flex items-center gap-1.5 text-xs font-extrabold" style="color: var(--erp-accent)">
          <Crosshair class="h-4 w-4" />
          Visual Original Page Hotspot Calibrator (Click directly on the scanned page to pin word!)
        </div>
        <div class="text-[11px] opacity-70">
          1) Pick a word below → 2) Click exact word location on the page image → 3) Save Hotspots.
        </div>
      </div>

      <button
        type="button"
        :disabled="saving"
        class="erp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold disabled:opacity-60"
        @click="saveHotspots"
      >
        <Save class="h-3.5 w-3.5" />
        {{ saving ? 'Saving...' : 'Save Page Hotspots' }}
      </button>
    </div>

    <!-- Word Selector Strip -->
    <div v-if="allSpans.length" class="flex flex-wrap gap-1.5">
      <button
        v-for="sp in allSpans"
        :key="sp.id"
        type="button"
        class="rounded-full px-3 py-1 text-[11px] font-extrabold transition"
        :style="
          selectedSpanId === sp.id
            ? 'background: var(--erp-accent); color: #fff'
            : 'background: var(--erp-surface); border: 1px solid var(--erp-border)'
        "
        @click="selectedSpanId = sp.id"
      >
        {{ sp.surface_word }}
      </button>
    </div>

    <!-- Page Switcher if Multi-Page -->
    <div v-if="localPages.length > 1" class="flex flex-wrap gap-1.5">
      <button
        v-for="(pg, idx) in localPages"
        :key="pg.page_number"
        type="button"
        class="rounded-xl px-3 py-1 text-[11px] font-extrabold"
        :style="
          pageIdx === idx
            ? 'background: var(--erp-accent); color: #fff'
            : 'background: var(--erp-surface); border: 1px solid var(--erp-border)'
        "
        @click="pageIdx = idx"
      >
        Page {{ pg.page_number }} ({{ pg.hotspots.length }} pins)
      </button>
    </div>

    <!-- Interactive Scanned Image Canvas -->
    <div
      v-if="currentPage.file_type === 'image'"
      class="relative mx-auto max-w-xl cursor-crosshair overflow-hidden rounded-2xl border-2 bg-white shadow-md"
      style="border-color: var(--erp-border)"
      @click="handleImageClick"
    >
      <img
        :src="assetUrl(currentPage.file_url)"
        :alt="currentPage.original_name"
        class="block h-auto w-full select-none"
        draggable="false"
      />
      <div
        v-for="hs in currentPage.hotspots"
        :key="hs.id"
        :style="{
          left: `${hs.x_pct}%`,
          top: `${hs.y_pct}%`,
          width: `${hs.w_pct}%`,
          height: `${hs.h_pct}%`,
        }"
        class="group absolute flex items-center justify-center rounded border-2 border-indigo-600 bg-amber-300/45 text-[9px] font-extrabold text-slate-950"
        @click.stop="selectedSpanId = hs.word_span_id"
      >
        <span class="truncate px-1">{{ hs.surface_word }}</span>
        <button
          type="button"
          class="absolute -right-2 -top-2 hidden rounded-full bg-rose-600 p-0.5 text-white group-hover:block"
          @click.stop="removeHotspot(hs.id)"
        >
          <Trash2 class="h-2.5 w-2.5" />
        </button>
      </div>
    </div>

    <div v-else class="erp-surface rounded-xl border p-4 text-xs">
      <div class="flex items-center gap-2 font-extrabold text-emerald-700">
        <CheckCircle2 class="h-4 w-4" />
        Original PDF preserved AS IT IS ({{ localPages.length }} page(s)) — student reader renders
        exact PDF canvas via PDF.js with live interactive word overlays!
      </div>
    </div>
  </div>
</template>
