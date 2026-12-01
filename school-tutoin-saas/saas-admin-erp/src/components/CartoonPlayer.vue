<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, Film, Pause, Play, RotateCcw, Sparkles, Volume2 } from 'lucide-vue-next';
import { speakText, stopSpeaking } from '../lib/api';

export interface CartoonScene {
  scene_number: number;
  title: string;
  backdrop: string;
  character_name: string;
  character_type: string;
  dialogue_bubble: string;
  narration: string;
  key_word?: string | null;
  key_word_meaning?: string | null;
  duration_sec?: number;
}

const props = defineProps<{
  title: string;
  scenes: CartoonScene[];
}>();

const index = ref(0);
const playing = ref(false);
const rate = ref(0.95);
let timer: ReturnType<typeof setTimeout> | null = null;

const current = computed(() => props.scenes[index.value] || null);

const backdropClass = computed(() => {
  const b = current.value?.backdrop || 'general';
  if (b === 'garden') return 'from-sky-400 via-emerald-300 to-lime-200';
  if (b === 'science') return 'from-indigo-700 via-violet-600 to-cyan-400';
  if (b === 'finance') return 'from-amber-400 via-orange-300 to-yellow-200';
  if (b === 'qatar') return 'from-rose-900 via-amber-500 to-orange-200';
  return 'from-indigo-600 via-purple-500 to-pink-400';
});

const clearTimer = () => {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
};

const stopAll = () => {
  playing.value = false;
  clearTimer();
  stopSpeaking();
};

const playScene = (i: number) => {
  clearTimer();
  const s = props.scenes[i];
  if (!s) {
    stopAll();
    return;
  }
  index.value = i;
  playing.value = true;
  speakText(s.narration || s.dialogue_bubble, rate.value, 'en-GB');
  const ms = Math.max(4500, ((s.duration_sec || 8) * 1000) / rate.value);
  timer = setTimeout(() => {
    if (i + 1 < props.scenes.length) {
      playScene(i + 1);
    } else {
      stopAll();
    }
  }, ms);
};

const togglePlay = () => {
  if (playing.value) {
    stopAll();
  } else {
    playScene(index.value);
  }
};

watch(() => props.scenes, () => {
  stopAll();
  index.value = 0;
});

onBeforeUnmount(stopAll);
</script>

<template>
  <div v-if="current" class="overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 text-white shadow-xl">
    <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-5 py-3">
      <div class="flex items-center gap-2 text-xs font-extrabold">
        <Film class="h-4 w-4 text-amber-400" />
        <span>AI Cartoon Video • {{ title }}</span>
      </div>
      <div class="flex items-center gap-2 text-[11px] font-bold">
        <span class="rounded-full bg-white/10 px-2.5 py-0.5 text-amber-300">
          Scene {{ index + 1 }} / {{ scenes.length }}
        </span>
        <button
          type="button"
          class="rounded-lg bg-white/10 px-2 py-1 hover:bg-white/20"
          @click="rate = rate === 0.95 ? 0.78 : 0.95"
        >
          {{ rate === 0.95 ? '1x Speed' : '0.8x Slow' }}
        </button>
      </div>
    </div>

    <div :class="['relative min-h-[270px] bg-gradient-to-br p-6 sm:p-8', backdropClass]">
      <div class="relative z-10 grid items-center gap-6 md:grid-cols-12">
        <div class="flex flex-col items-center md:col-span-4">
          <div class="animate-float-slow flex h-28 w-28 items-center justify-center rounded-full border-4 border-white/80 bg-white/25 text-5xl shadow-xl backdrop-blur-sm">
            <span v-if="current.character_type === 'sparrow'">🐦</span>
            <span v-else-if="current.character_type === 'scientist'">🦉</span>
            <span v-else-if="current.character_type === 'falcon'">🦅</span>
            <span v-else>🎓</span>
          </div>
          <span class="mt-2 rounded-full bg-slate-950/75 px-3 py-1 text-[11px] font-extrabold text-white">
            {{ current.character_name }}
          </span>
        </div>

        <div class="space-y-3 md:col-span-8">
          <div class="inline-flex items-center gap-1.5 rounded-full bg-slate-950/65 px-3 py-1 text-[11px] font-extrabold text-amber-300">
            <Sparkles class="h-3.5 w-3.5" />
            {{ current.title }}
          </div>
          <div class="rounded-2xl border-2 border-slate-900/10 bg-white p-4 text-sm font-extrabold text-slate-900 shadow-lg">
            “{{ current.dialogue_bubble }}”
          </div>
          <div
            v-if="current.key_word"
            class="inline-flex flex-wrap items-center gap-2 rounded-xl bg-slate-950/75 px-3.5 py-2 text-xs text-white backdrop-blur-sm"
          >
            <span class="rounded bg-amber-400 px-2 py-0.5 font-extrabold text-slate-950">
              {{ current.key_word }}
            </span>
            <span class="opacity-90">{{ current.key_word_meaning }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-5 py-3">
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          @click="togglePlay"
        >
          <Pause v-if="playing" class="h-3.5 w-3.5" />
          <Play v-else class="h-3.5 w-3.5" />
          {{ playing ? 'Pause Cartoon' : 'Play Cartoon' }}
        </button>
        <button
          type="button"
          class="rounded-xl bg-white/10 p-2 hover:bg-white/20"
          :disabled="index === 0"
          @click="stopAll(); index = Math.max(0, index - 1)"
        >
          <ChevronLeft class="h-4 w-4" />
        </button>
        <button
          type="button"
          class="rounded-xl bg-white/10 p-2 hover:bg-white/20"
          :disabled="index >= scenes.length - 1"
          @click="stopAll(); index = Math.min(scenes.length - 1, index + 1)"
        >
          <ChevronRight class="h-4 w-4" />
        </button>
        <button
          type="button"
          class="rounded-xl bg-white/10 p-2 hover:bg-white/20"
          @click="playScene(0)"
        >
          <RotateCcw class="h-4 w-4" />
        </button>
      </div>
      <div class="flex items-center gap-1.5 text-[11px] text-slate-300">
        <Volume2 class="h-3.5 w-3.5 text-emerald-400" />
        <span class="max-w-xs truncate">{{ current.narration }}</span>
      </div>
    </div>
  </div>
</template>
