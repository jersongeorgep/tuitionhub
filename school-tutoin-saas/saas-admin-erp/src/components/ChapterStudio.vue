<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  FileText,
  Film,
  Headphones,
  Image as ImageIcon,
  Loader2,
  Rocket,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-vue-next';
import { apiRequest, apiUploadWithProgress, assetUrl, ErpApiError } from '../lib/api';

export interface BoardItem {
  id: number;
  name: string;
  code: string;
  region?: string;
}

export interface PublisherItem {
  id: number;
  name: string;
  code: string;
  license_type: string;
}

export interface TextbookItem {
  id: number;
  board_id: number;
  publisher_id: number;
  title: string;
  grade_level: string;
  subject: string;
  board?: { id: number; name: string };
  publisher?: { id: number; name: string };
  versions: Array<{ id: number; version_number: number; status: string }>;
}

const props = defineProps<{
  boards: BoardItem[];
  publishers: PublisherItem[];
  textbooks: TextbookItem[];
}>();

const emit = defineEmits<{
  (e: 'generated', chapter: any): void;
  (e: 'openReview'): void;
  (e: 'previewChapter', chapter: any): void;
  (e: 'notify', msg: string, type?: 'ok' | 'err'): void;
}>();

const CLASS_OPTIONS = [
  'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6',
  'Year 7', 'Year 8', 'Year 9', 'Year 10', 'Year 11', 'Year 12',
  'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6',
  'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12',
];

const SUBJECT_OPTIONS = [
  'English',
  'Science',
  'Mathematics',
  'Arabic',
  'Social Studies',
  'Geography',
  'History',
  'Islamic Studies',
  'Computer Science',
  'Physics',
  'Chemistry',
  'Biology',
];

const SAMPLE_CHAPTERS = [
  {
    label: 'Science: Solar Energy & Desert Plants',
    subject: 'Science',
    grade: 'Grade 5',
    title: 'Solar Energy & Desert Photosynthesis',
    text: `Sunlight gives green leaves energy to make food through photosynthesis every bright morning.\n\nDesert plants in Qatar store fresh water safely and release clean oxygen into the air to protect nature.`,
  },
  {
    label: 'English: Doha Corniche Morning',
    subject: 'English',
    grade: 'Year 4',
    title: 'A Morning Walk Along Doha Corniche',
    text: `A curious child walked along the beautiful waterfront garden in the golden morning sunlight.\n\nGentle waves shimmered near the traditional dhow boats celebrating Qatar heritage and nature.`,
  },
];

// Step 1: Mandatory Curriculum Selection
const selectedBoardId = ref<string>('');
const selectedPublisherId = ref<string>('');
const selectedGrade = ref<string>('Year 4');
const selectedSubject = ref<string>('English');
const customTextbookTitle = ref<string>('');

// Step 2: Chapter & Source Files
const chapterTitle = ref<string>('');
const targetLanguage = ref<string>('ar');
const provider = ref<string>('demo');
const sourceMode = ref<'all' | 'pdf' | 'image' | 'text'>('all');
const rawSourceText = ref<string>('');
const isDragging = ref(false);

interface QueuedFile {
  file: File;
  kind: 'pdf' | 'image' | 'text';
  previewUrl: string | null;
}
const queuedFiles = ref<QueuedFile[]>([]);

// Step 3: Live Progress, Error, and Generated Result state
const uploading = ref(false);
const uploadPct = ref(0);
const activeStage = ref(0);
const errorBox = ref<{ message: string; fields: string[] } | null>(null);
const lastResult = ref<{ chapter: any; summary: any } | null>(null);
const publishingNow = ref(false);

watch(
  () => [props.boards, props.publishers],
  () => {
    if (!selectedBoardId.value && props.boards[0]) {
      selectedBoardId.value = String(props.boards[0].id);
    }
    if (!selectedPublisherId.value && props.publishers[0]) {
      selectedPublisherId.value = String(props.publishers[0].id);
    }
  },
  { immediate: true }
);

const matchingTextbook = computed(() => {
  if (!selectedBoardId.value || !selectedPublisherId.value) return null;
  return (
    props.textbooks.find(
      (tb) =>
        String(tb.board_id) === selectedBoardId.value &&
        String(tb.publisher_id) === selectedPublisherId.value &&
        tb.grade_level.toLowerCase() === selectedGrade.value.toLowerCase() &&
        tb.subject.toLowerCase() === selectedSubject.value.toLowerCase()
    ) || null
  );
});

const selectedBoardName = computed(
  () => props.boards.find((b) => String(b.id) === selectedBoardId.value)?.name || '—'
);
const selectedPublisherName = computed(
  () => props.publishers.find((p) => String(p.id) === selectedPublisherId.value)?.name || '—'
);

const acceptAttr = computed(() => {
  if (sourceMode.value === 'pdf') return '.pdf,application/pdf';
  if (sourceMode.value === 'image') return '.jpg,.jpeg,.jfif,.png,.webp,.gif,.bmp,image/*';
  if (sourceMode.value === 'text') return '.txt,.md,.csv,.rtf,text/plain';
  return '.pdf,.jpg,.jpeg,.jfif,.png,.webp,.gif,.bmp,.txt,.md,.csv,.rtf,application/pdf,image/*,text/plain';
});

const classifyKind = (file: File): 'pdf' | 'image' | 'text' => {
  const n = file.name.toLowerCase();
  if (file.type.startsWith('image/') || /\.(jpg|jpeg|jfif|png|webp|gif|bmp|avif)$/i.test(n)) {
    return 'image';
  }
  if (file.type === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  return 'text';
};

const addFiles = (files: FileList | File[]) => {
  errorBox.value = null;
  const list = Array.from(files).slice(0, 10);
  const mapped: QueuedFile[] = list.map((file) => {
    const kind = classifyKind(file);
    return {
      file,
      kind,
      previewUrl: kind === 'image' ? URL.createObjectURL(file) : null,
    };
  });
  queuedFiles.value = [...queuedFiles.value, ...mapped].slice(0, 10);
  if (!chapterTitle.value.trim() && list[0]) {
    chapterTitle.value = list[0].name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
  }
};

const onFileChange = (e: Event) => {
  const input = e.target as HTMLInputElement;
  if (input.files?.length) {
    addFiles(input.files);
    input.value = '';
  }
};

const onDrop = (e: DragEvent) => {
  isDragging.value = false;
  if (e.dataTransfer?.files?.length) {
    addFiles(e.dataTransfer.files);
  }
};

const removeFile = (idx: number) => {
  const target = queuedFiles.value[idx];
  if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
  queuedFiles.value.splice(idx, 1);
};

const clearFiles = () => {
  queuedFiles.value.forEach((q) => {
    if (q.previewUrl) URL.revokeObjectURL(q.previewUrl);
  });
  queuedFiles.value = [];
};

const applySample = (s: (typeof SAMPLE_CHAPTERS)[number]) => {
  selectedGrade.value = s.grade;
  selectedSubject.value = s.subject;
  chapterTitle.value = s.title;
  rawSourceText.value = s.text;
  errorBox.value = null;
};

const loadTextFileIntoBox = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  if (!f) return;
  rawSourceText.value = await f.text();
  if (!chapterTitle.value.trim()) {
    chapterTitle.value = f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
  }
  input.value = '';
};

const stages = [
  'Uploading source files & verifying Syllabus / Publication / Class',
  'Extracting readable paragraphs (PDF / Image / Text)',
  'Generating bespoke AI Chapter Cover Image',
  'Mapping multilingual Word Meanings (EN / AR / ML / HI)',
  'Generating Study Notes, Audio Lesson & Cartoon Video Scenes',
];

const handleSubmit = async () => {
  errorBox.value = null;
  lastResult.value = null;

  // Explicit upfront validation so user immediately sees what is missing!
  const missing: string[] = [];
  if (!selectedBoardId.value) missing.push('Please select a Syllabus / Education Board.');
  if (!selectedPublisherId.value) missing.push('Please select a Publication / Publisher.');
  if (!selectedGrade.value.trim()) missing.push('Please select a Class / Grade Level.');
  if (!chapterTitle.value.trim()) missing.push('Please enter a Chapter Title.');
  if (queuedFiles.value.length === 0 && rawSourceText.value.trim().length < 20) {
    missing.push('Please upload at least one PDF, Image (JPG/PNG/WEBP/GIF), or Text file — OR paste at least 20 characters of chapter text.');
  }
  if (missing.length > 0) {
    errorBox.value = { message: missing[0], fields: missing };
    emit('notify', missing[0], 'err');
    return;
  }

  uploading.value = true;
  uploadPct.value = 10;
  activeStage.value = 0;

  const stageTimer = setInterval(() => {
    if (activeStage.value < stages.length - 1) {
      activeStage.value += 1;
    }
  }, 650);

  try {
    const fd = new FormData();
    if (matchingTextbook.value?.versions?.[0]?.id) {
      fd.append('textbook_version_id', String(matchingTextbook.value.versions[0].id));
    }
    fd.append('board_id', selectedBoardId.value);
    fd.append('publisher_id', selectedPublisherId.value);
    fd.append('grade_level', selectedGrade.value);
    fd.append('subject', selectedSubject.value);
    if (customTextbookTitle.value.trim()) {
      fd.append('textbook_title', customTextbookTitle.value.trim());
    }
    fd.append('chapter_title', chapterTitle.value.trim());
    fd.append('target_language', targetLanguage.value);
    fd.append('provider', provider.value);
    if (rawSourceText.value.trim()) {
      fd.append('raw_source_text', rawSourceText.value.trim());
    }
    queuedFiles.value.forEach((item) => {
      fd.append('source_files[]', item.file);
    });

    const res = await apiUploadWithProgress<{ chapter: any; pipeline_summary: any }>(
      '/admin/ai-jobs',
      fd,
      (pct) => {
        uploadPct.value = Math.max(12, pct);
        if (pct >= 100 && activeStage.value === 0) activeStage.value = 1;
      }
    );

    activeStage.value = stages.length;
    uploadPct.value = 100;
    lastResult.value = {
      chapter: res.chapter,
      summary: res.pipeline_summary,
    };

    clearFiles();
    emit('generated', res.chapter);
    emit(
      'notify',
      `Chapter "${res.chapter.title}" uploaded & AI bundle generated successfully!`,
      'ok'
    );
  } catch (err) {
    if (err instanceof ErpApiError) {
      const fields = Object.values(err.fieldErrors).flat();
      errorBox.value = { message: err.message, fields };
      emit('notify', err.message, 'err');
    } else {
      const msg = err instanceof Error ? err.message : 'Unexpected upload error occurred.';
      errorBox.value = { message: msg, fields: [] };
      emit('notify', msg, 'err');
    }
  } finally {
    clearInterval(stageTimer);
    uploading.value = false;
  }
};

const approveAndPublishNow = async () => {
  if (!lastResult.value?.chapter?.id) return;
  publishingNow.value = true;
  try {
    const res = await apiRequest(`/admin/chapters/${lastResult.value.chapter.id}/review`, {
      method: 'POST',
      body: JSON.stringify({
        decision: 'published',
        notes: 'Approved & published directly from Vue ERP AI Chapter Studio.',
      }),
    });
    lastResult.value.chapter = { ...lastResult.value.chapter, review_status: res.chapter.review_status };
    emit('generated', lastResult.value.chapter);
    emit('notify', `"${lastResult.value.chapter.title}" is now PUBLISHED live for students!`, 'ok');
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : 'Publish failed.', 'err');
  } finally {
    publishingNow.value = false;
  }
};
</script>

<template>
  <div class="space-y-6">
    <!-- Top Header + Quick Sample Presets -->
    <div class="erp-surface rounded-3xl border p-6 shadow-xs">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider"
            style="background: var(--erp-accent-soft); color: var(--erp-accent-text)"
          >
            <Sparkles class="h-3.5 w-3.5" />
            AI Chapter Ingestion &amp; Multimedia Studio
          </span>
          <h2 class="mt-2 text-2xl font-extrabold">Upload Chapter (PDF, Images, or Text)</h2>
          <p class="mt-1 text-xs opacity-70">
            1) Select <strong>Syllabus</strong>, <strong>Publication</strong> &amp; <strong>Class</strong> →
            2) Upload <strong>PDF / JPG / PNG / WEBP / Text</strong> →
            3) Watch live AI generation of Cover Page, Word Meanings, Notes, Audio &amp; Cartoon Video.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="s in SAMPLE_CHAPTERS"
            :key="s.label"
            type="button"
            class="rounded-xl border px-3 py-2 text-xs font-extrabold transition hover:opacity-85"
            style="background: var(--erp-accent-soft); color: var(--erp-accent-text); border-color: var(--erp-border)"
            @click="applySample(s)"
          >
            ✨ Load {{ s.label }}
          </button>
        </div>
      </div>

      <!-- STEP 1: MANDATORY SYLLABUS / PUBLICATION / CLASS / SUBJECT -->
      <form class="mt-6 space-y-6" @submit.prevent="handleSubmit">
        <div class="erp-surface-muted rounded-2xl border p-5">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider" style="color: var(--erp-accent)">
              <span class="flex h-6 w-6 items-center justify-center rounded-full text-white" style="background: var(--erp-accent)">1</span>
              Select Syllabus, Publication, Class &amp; Subject (Required)
            </div>
            <span
              v-if="matchingTextbook"
              class="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-800"
            >
              <CheckCircle2 class="h-3.5 w-3.5" />
              Matched Textbook: {{ matchingTextbook.title }}
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold text-amber-900"
            >
              <BookOpen class="h-3.5 w-3.5" />
              Auto-creates Textbook for {{ selectedBoardName }} • {{ selectedGrade }} • {{ selectedSubject }}
            </span>
          </div>

          <div class="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label class="mb-1 block text-[11px] font-extrabold opacity-75">Syllabus / Education Board *</label>
              <select v-model="selectedBoardId" required class="erp-input w-full rounded-xl px-3 py-2.5 text-xs font-bold">
                <option value="" disabled>-- Choose Syllabus --</option>
                <option v-for="b in boards" :key="b.id" :value="String(b.id)">
                  {{ b.name }} ({{ b.region || b.code }})
                </option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-extrabold opacity-75">Publication / Publisher *</label>
              <select v-model="selectedPublisherId" required class="erp-input w-full rounded-xl px-3 py-2.5 text-xs font-bold">
                <option value="" disabled>-- Choose Publication --</option>
                <option v-for="p in publishers" :key="p.id" :value="String(p.id)">
                  {{ p.name }}
                </option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-extrabold opacity-75">Class / Grade Level *</label>
              <select v-model="selectedGrade" required class="erp-input w-full rounded-xl px-3 py-2.5 text-xs font-bold">
                <option v-for="cls in CLASS_OPTIONS" :key="cls" :value="cls">{{ cls }}</option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-extrabold opacity-75">Subject *</label>
              <select v-model="selectedSubject" required class="erp-input w-full rounded-xl px-3 py-2.5 text-xs font-bold">
                <option v-for="sub in SUBJECT_OPTIONS" :key="sub" :value="sub">{{ sub }}</option>
              </select>
            </div>
          </div>

          <div class="mt-3.5 grid gap-3.5 sm:grid-cols-3">
            <div class="sm:col-span-1">
              <label class="mb-1 block text-[11px] font-extrabold opacity-75">Chapter Title *</label>
              <input
                v-model="chapterTitle"
                type="text"
                required
                placeholder="e.g., Chapter 4: Water Cycle & Desert Life"
                class="erp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-semibold"
              />
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-extrabold opacity-75">Primary Translation Language</label>
              <select v-model="targetLanguage" class="erp-input w-full rounded-xl px-3 py-2.5 text-xs font-bold">
                <option value="ar">Arabic (العربية) + EN/ML/HI</option>
                <option value="ml">Malayalam (മലയാളം) + EN/AR/HI</option>
                <option value="hi">Hindi (हिन्दी) + EN/AR/ML</option>
                <option value="en">English Focus</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-extrabold opacity-75">AI Processing Engine</label>
              <select v-model="provider" class="erp-input w-full rounded-xl px-3 py-2.5 text-xs font-bold">
                <option value="demo">Built-in Structured Engine (Instant Offline)</option>
                <option value="gemini">Live Gemini Vision OCR + LLM API</option>
              </select>
            </div>
          </div>

          <div v-if="!matchingTextbook" class="mt-3">
            <label class="mb-1 block text-[11px] font-extrabold opacity-75">
              Optional Textbook Title (auto-named if left blank)
            </label>
            <input
              v-model="customTextbookTitle"
              type="text"
              :placeholder="`${selectedBoardName} ${selectedSubject} — ${selectedGrade} (${selectedPublisherName})`"
              class="erp-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
          </div>
        </div>

        <!-- STEP 2: UPLOAD PDF / IMAGES / TEXT -->
        <div class="erp-surface-muted rounded-2xl border p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider" style="color: var(--erp-accent)">
              <span class="flex h-6 w-6 items-center justify-center rounded-full text-white" style="background: var(--erp-accent)">2</span>
              Upload Chapter Source (PDF, Images, or Text)
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="m in [
                  { id: 'all', label: 'All Formats' },
                  { id: 'pdf', label: '📄 PDF' },
                  { id: 'image', label: '🖼️ Images (JPG/PNG/WEBP)' },
                  { id: 'text', label: '📝 Text / .TXT' },
                ]"
                :key="m.id"
                type="button"
                class="rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition"
                :style="
                  sourceMode === m.id
                    ? 'background: var(--erp-accent); color: #fff'
                    : 'background: var(--erp-surface); border: 1px solid var(--erp-border)'
                "
                @click="sourceMode = m.id as any"
              >
                {{ m.label }}
              </button>
            </div>
          </div>

          <!-- Drag & Drop Zone -->
          <div
            v-if="sourceMode !== 'text'"
            class="rounded-2xl border-2 border-dashed p-6 transition"
            :style="
              isDragging
                ? 'border-color: var(--erp-accent); background: var(--erp-accent-soft)'
                : 'border-color: var(--erp-border); background: var(--erp-surface)'
            "
            @dragover.prevent="isDragging = true"
            @dragleave="isDragging = false"
            @drop.prevent="onDrop"
          >
            <div class="flex flex-wrap items-center justify-between gap-4">
              <div class="flex items-center gap-3.5">
                <div
                  class="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm"
                  style="background: var(--erp-accent)"
                >
                  <ImageIcon v-if="sourceMode === 'image'" class="h-6 w-6" />
                  <UploadCloud v-else class="h-6 w-6" />
                </div>
                <div>
                  <div class="text-sm font-extrabold">
                    Drag &amp; drop PDF, JPG/PNG/WEBP/GIF page photos, or .TXT files here
                  </div>
                  <div class="text-xs opacity-70">
                    Up to 10 files (20 MB each) • Supports multi-page chapter scans &amp; digital PDFs
                  </div>
                </div>
              </div>
              <label class="erp-btn-primary cursor-pointer rounded-xl px-4 py-2.5 text-xs font-extrabold shadow-sm">
                {{ queuedFiles.length ? '+ Add More Files' : 'Browse Files' }}
                <input type="file" multiple :accept="acceptAttr" class="sr-only" @change="onFileChange" />
              </label>
            </div>

            <!-- Selected File Cards with Live Image Previews -->
            <div v-if="queuedFiles.length > 0" class="mt-4 space-y-2">
              <div class="flex items-center justify-between text-[11px] font-extrabold opacity-75">
                <span>{{ queuedFiles.length }} file(s) attached</span>
                <button type="button" class="text-rose-600 hover:underline" @click="clearFiles">
                  Clear all
                </button>
              </div>
              <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                <div
                  v-for="(item, idx) in queuedFiles"
                  :key="item.file.name + idx"
                  class="erp-surface flex items-center justify-between gap-2.5 rounded-xl border p-2.5 shadow-xs"
                >
                  <div class="flex min-w-0 items-center gap-2.5">
                    <img
                      v-if="item.previewUrl"
                      :src="item.previewUrl"
                      :alt="item.file.name"
                      class="h-11 w-11 shrink-0 rounded-lg border object-cover"
                    />
                    <div
                      v-else
                      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
                      style="background: var(--erp-accent-soft); color: var(--erp-accent-text)"
                    >
                      <FileText class="h-5 w-5" />
                    </div>
                    <div class="min-w-0">
                      <div class="truncate text-xs font-extrabold">{{ item.file.name }}</div>
                      <div class="flex items-center gap-1.5 text-[10px] font-bold opacity-70">
                        <span class="rounded px-1.5 py-0.5 uppercase" style="background: var(--erp-accent-soft); color: var(--erp-accent-text)">
                          {{ item.kind }}
                        </span>
                        <span>{{ Math.max(1, Math.round(item.file.size / 1024)) }} KB</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="rounded-lg p-1 text-rose-500 hover:bg-rose-500/10"
                    @click="removeFile(idx)"
                  >
                    <X class="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Text Paste / .TXT Loader -->
          <div>
            <div class="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold opacity-80">
              <span>
                📝 Chapter Text
                {{ queuedFiles.length ? '(Optional — merge extra notes with uploaded PDF/Images)' : '(Paste chapter paragraphs directly or import .TXT)' }}
              </span>
              <label
                class="cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-extrabold"
                style="background: var(--erp-accent-soft); color: var(--erp-accent-text)"
              >
                Import .TXT / .MD
                <input type="file" accept=".txt,.md,.csv,.rtf,text/plain" class="sr-only" @change="loadTextFileIntoBox" />
              </label>
            </div>
            <textarea
              v-model="rawSourceText"
              rows="4"
              placeholder="Paste textbook chapter paragraphs here (blank line separates paragraphs)..."
              class="erp-input w-full rounded-2xl p-3.5 text-sm"
            />
          </div>
        </div>

        <!-- LIVE UPLOAD & AI PIPELINE PROGRESS TRACKER -->
        <div
          v-if="uploading"
          class="rounded-2xl border-2 p-5 shadow-sm"
          style="border-color: var(--erp-accent); background: var(--erp-accent-soft)"
        >
          <div class="flex items-center justify-between text-xs font-extrabold" style="color: var(--erp-accent-text)">
            <span class="inline-flex items-center gap-2">
              <Loader2 class="h-4 w-4 animate-spin" />
              Uploading &amp; Running AI Generation Pipeline...
            </span>
            <span>{{ uploadPct }}%</span>
          </div>
          <div class="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/80">
            <div
              class="h-full rounded-full transition-all duration-300"
              :style="{ width: `${uploadPct}%`, backgroundColor: 'var(--erp-accent)' }"
            />
          </div>
          <div class="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <div
              v-for="(label, idx) in stages"
              :key="label"
              class="flex items-center gap-2 rounded-xl bg-white/85 px-3 py-2 text-[11px] font-bold text-slate-800"
            >
              <CheckCircle2 v-if="idx < activeStage" class="h-4 w-4 shrink-0 text-emerald-600" />
              <Loader2 v-else-if="idx === activeStage" class="h-4 w-4 shrink-0 animate-spin text-indigo-600" />
              <span v-else class="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-slate-300" />
              <span class="truncate">{{ label }}</span>
            </div>
          </div>
        </div>

        <!-- PROMINENT INLINE ERROR BOX (NEVER SILENT!) -->
        <div
          v-if="errorBox"
          class="flex items-start gap-3 rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-rose-900"
        >
          <AlertCircle class="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div class="space-y-1 text-xs">
            <div class="font-extrabold">Upload / Generation Could Not Complete</div>
            <div class="font-semibold">{{ errorBox.message }}</div>
            <ul v-if="errorBox.fields.length > 1" class="list-disc pl-4 text-[11px]">
              <li v-for="(f, i) in errorBox.fields" :key="i">{{ f }}</li>
            </ul>
          </div>
        </div>

        <!-- SUBMIT BUTTON -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs opacity-70">
            Target:
            <strong>{{ selectedBoardName }}</strong> •
            <strong>{{ selectedPublisherName }}</strong> •
            <strong>{{ selectedGrade }}</strong> ({{ selectedSubject }})
          </div>
          <button
            type="submit"
            :disabled="uploading"
            class="erp-btn-primary inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-extrabold shadow-lg disabled:opacity-60"
          >
            <Loader2 v-if="uploading" class="h-4 w-4 animate-spin" />
            <Sparkles v-else class="h-4 w-4" />
            {{ uploading ? 'Processing Chapter Bundle...' : 'Upload & Generate AI Chapter Bundle' }}
          </button>
        </div>
      </form>
    </div>

    <!-- INLINE GENERATED CHAPTER CONFIRMATION & PREVIEW CARD -->
    <div
      v-if="lastResult"
      class="erp-surface overflow-hidden rounded-3xl border-2 border-emerald-400 shadow-lg"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 bg-emerald-600 px-6 py-3.5 text-white">
        <div class="flex items-center gap-2 text-sm font-extrabold">
          <CheckCircle2 class="h-5 w-5" />
          Chapter Generated Successfully &amp; Queued for Review!
        </div>
        <span class="rounded-full bg-white/20 px-3 py-0.5 text-xs font-extrabold uppercase">
          Status: {{ lastResult.chapter.review_status }}
        </span>
      </div>

      <div class="grid gap-6 p-6 lg:grid-cols-12">
        <div class="lg:col-span-4">
          <img
            v-if="lastResult.chapter.cover_image_url"
            :src="assetUrl(lastResult.chapter.cover_image_url)"
            :alt="lastResult.chapter.title"
            class="h-48 w-full rounded-2xl border object-cover shadow-sm"
          />
        </div>
        <div class="space-y-4 lg:col-span-8">
          <div>
            <div class="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
              <span class="rounded-lg bg-indigo-100 px-2.5 py-1 text-indigo-800">
                {{ lastResult.summary?.board_name || selectedBoardName }}
              </span>
              <span class="rounded-lg bg-purple-100 px-2.5 py-1 text-purple-800">
                {{ lastResult.summary?.publisher_name || selectedPublisherName }}
              </span>
              <span class="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-800">
                {{ lastResult.summary?.grade_level || selectedGrade }} • {{ lastResult.summary?.subject || selectedSubject }}
              </span>
            </div>
            <h3 class="mt-2 text-xl font-extrabold">{{ lastResult.chapter.title }}</h3>
            <p class="mt-1 text-xs opacity-75">{{ lastResult.chapter.summary }}</p>
          </div>

          <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div class="erp-surface-muted rounded-xl border p-3 text-center">
              <div class="text-lg font-extrabold">{{ lastResult.summary?.paragraphs_count ?? lastResult.chapter.paragraphs?.length ?? 0 }}</div>
              <div class="text-[10px] font-bold opacity-70">Paragraphs</div>
            </div>
            <div class="erp-surface-muted rounded-xl border p-3 text-center">
              <div class="text-lg font-extrabold text-indigo-600">{{ lastResult.summary?.words_mapped ?? 0 }}</div>
              <div class="text-[10px] font-bold opacity-70">Word Meanings</div>
            </div>
            <div class="erp-surface-muted rounded-xl border p-3 text-center">
              <div class="text-lg font-extrabold text-rose-600">{{ lastResult.summary?.cartoon_scenes_count ?? 0 }}</div>
              <div class="text-[10px] font-bold opacity-70 flex items-center justify-center gap-1"><Film class="h-3 w-3" /> Cartoon Scenes</div>
            </div>
            <div class="erp-surface-muted rounded-xl border p-3 text-center">
              <div class="text-lg font-extrabold text-sky-600">{{ lastResult.summary?.audio_tracks_count ?? 0 }}</div>
              <div class="text-[10px] font-bold opacity-70 flex items-center justify-center gap-1"><Headphones class="h-3 w-3" /> Audio Tracks</div>
            </div>
            <div class="erp-surface-muted rounded-xl border p-3 text-center">
              <div class="text-lg font-extrabold text-emerald-600">{{ lastResult.summary?.questions_count ?? 0 }}</div>
              <div class="text-[10px] font-bold opacity-70">Quiz Items</div>
            </div>
          </div>

          <div class="flex flex-wrap gap-2.5">
            <button
              type="button"
              class="erp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
              @click="emit('previewChapter', lastResult.chapter)"
            >
              <Eye class="h-4 w-4" />
              Preview Cover, Cartoon Video &amp; Notes
            </button>
            <button
              v-if="lastResult.chapter.review_status !== 'published'"
              type="button"
              :disabled="publishingNow"
              class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60"
              @click="approveAndPublishNow"
            >
              <Rocket class="h-4 w-4" />
              {{ publishingNow ? 'Publishing...' : 'Approve & Publish Live Now' }}
            </button>
            <button
              type="button"
              class="erp-surface-muted inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-extrabold"
              @click="emit('openReview')"
            >
              Open Full Review Queue
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
