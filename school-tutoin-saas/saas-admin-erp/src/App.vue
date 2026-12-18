<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  Headphones,
  Library,
  LogOut,
  Menu,
  Palette,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-vue-next';
import { apiRequest, assetUrl, getToken, setToken, speakText, stopSpeaking } from './lib/api';
import ErpModal from './components/ErpModal.vue';
import CartoonPlayer from './components/CartoonPlayer.vue';
import ChapterStudio from './components/ChapterStudio.vue';
import ReviewQueue from './components/ReviewQueue.vue';
import PageHotspotEditor from './components/PageHotspotEditor.vue';

type SectionId =
  | 'overview'
  | 'ai_studio'
  | 'review_queue'
  | 'schools'
  | 'users'
  | 'plans'
  | 'curriculum'
  | 'billing';

type ThemeId = 'default' | 'doha-emerald' | 'qatar-maroon' | 'dark-obsidian';

const THEMES: Array<{ id: ThemeId; name: string; dot: string }> = [
  { id: 'default', name: 'Midnight Indigo', dot: '#4f46e5' },
  { id: 'doha-emerald', name: 'Doha Emerald', dot: '#059669' },
  { id: 'qatar-maroon', name: 'Qatar Maroon', dot: '#8a1538' },
  { id: 'dark-obsidian', name: 'Dark Obsidian', dot: '#6366f1' },
];

const CURRENCIES: Record<string, { symbol: string; rateFromQar: number }> = {
  QAR: { symbol: 'QAR', rateFromQar: 1 },
  USD: { symbol: '$', rateFromQar: 0.2747 },
  AED: { symbol: 'AED', rateFromQar: 1.0089 },
  SAR: { symbol: 'SAR', rateFromQar: 1.0302 },
  GBP: { symbol: '£', rateFromQar: 0.2165 },
  INR: { symbol: '₹', rateFromQar: 23.15 },
};

// App shell state
const studentAppUrl = import.meta.env.VITE_WEB_APP_URL || 'http://localhost:3000';
const theme = ref<ThemeId>((localStorage.getItem('erp_theme') as ThemeId) || 'default');
const currency = ref<string>(localStorage.getItem('erp_currency') || 'QAR');
const sidebarCollapsed = ref(false);
const section = ref<SectionId>('ai_studio');
const loading = ref(false);

// Auth state
const user = ref<any | null>(null);
const authChecked = ref(false);
const loginForm = ref({ email: 'admin@schooltutoin.qa', password: 'Password123!' });
const loginError = ref('');
const loggingIn = ref(false);

// ERP Data
const dashboard = ref<any | null>(null);
const chapters = ref<any[]>([]);

// Toasts (always visible, fixed bottom-right)
const toasts = ref<Array<{ id: number; type: 'ok' | 'err'; text: string }>>([]);
let toastSeq = 1;
const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
  const id = toastSeq++;
  toasts.value.push({ id, type, text });
  setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, 5500);
};

const applyTheme = (t: ThemeId) => {
  theme.value = t;
  localStorage.setItem('erp_theme', t);
  if (t === 'default') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', t);
  }
};

const changeCurrency = (code: string) => {
  currency.value = code;
  localStorage.setItem('erp_currency', code);
};

const formatMoney = (qarAmount: number | undefined | null) => {
  const base = Number(qarAmount || 0);
  const meta = CURRENCIES[currency.value] || CURRENCIES.QAR;
  const converted = Math.round(base * meta.rateFromQar);
  return `${meta.symbol} ${converted.toLocaleString()}`;
};

// Filters
const schoolSearch = ref('');
const userSearch = ref('');
const userRoleFilter = ref('all');

// Modals
const previewChapter = ref<any | null>(null);
const editChapter = ref<any | null>(null);
const viewSchool = ref<any | null>(null);
const editSchool = ref<any | null>(null);
const editUser = ref<any | null>(null);
const editPlan = ref<any | null>(null);
const editBoard = ref<any | null>(null);
const editPublisher = ref<any | null>(null);
const confirmDelete = ref<{ label: string; description: string; run: () => Promise<void> } | null>(null);
const deleting = ref(false);

// Quick Create Forms
const newSchool = ref({ name: '', city: 'Doha', plan_code: 'school_learning_plus', seat_quota: 250 });
const newUser = ref({ name: '', email: '', password: 'Password123!', role: 'teacher', grade_level: '' });
const newPlan = ref({
  code: '',
  name: '',
  audience: 'individual',
  billing_cycle: 'monthly',
  price_inr: 69,
  per_student_annual_inr: 0,
  includes_erp: false,
});
const newBoard = ref({ name: '', code: '', region: 'Qatar & GCC' });
const newPublisher = ref({ name: '', code: '', license_type: 'publisher_licensed' });
const newTextbook = ref({
  board_id: '',
  publisher_id: '',
  title: '',
  grade_level: 'Year 4',
  grade_band: 'primary',
  subject: 'English',
});

const loadErpData = async () => {
  loading.value = true;
  try {
    const [saas, rq] = await Promise.all([
      apiRequest('/admin/saas/dashboard'),
      apiRequest('/admin/review-queue'),
    ]);
    dashboard.value = saas;
    chapters.value = rq.chapters || [];
    if (!newTextbook.value.board_id && saas.boards?.[0]) {
      newTextbook.value.board_id = String(saas.boards[0].id);
    }
    if (!newTextbook.value.publisher_id && saas.publishers?.[0]) {
      newTextbook.value.publisher_id = String(saas.publishers[0].id);
    }
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Unable to load ERP data.', 'err');
  } finally {
    loading.value = false;
  }
};

const checkAuth = async () => {
  if (!getToken()) {
    authChecked.value = true;
    return;
  }
  try {
    const me = await apiRequest('/auth/me');
    if (me.user?.role === 'platform_admin') {
      user.value = me.user;
      await loadErpData();
    } else {
      setToken(null);
    }
  } catch {
    setToken(null);
  } finally {
    authChecked.value = true;
  }
};

const handleLogin = async () => {
  loginError.value = '';
  loggingIn.value = true;
  try {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(loginForm.value),
    });
    if (res.user?.role !== 'platform_admin') {
      loginError.value = 'This ERP portal requires a Super-Admin (platform_admin) account.';
      return;
    }
    setToken(res.token);
    user.value = res.user;
    notify(`Welcome back, ${res.user.name}!`, 'ok');
    await loadErpData();
  } catch (err) {
    loginError.value = err instanceof Error ? err.message : 'Login failed.';
  } finally {
    loggingIn.value = false;
  }
};

const handleDemoSuperAdminLogin = async () => {
  loginError.value = '';
  loggingIn.value = true;
  try {
    const res = await apiRequest('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@schooltutoin.qa' }),
    });
    setToken(res.token);
    user.value = res.user;
    notify(`Signed in to Qatar SaaS Admin ERP as ${res.user.name}`, 'ok');
    await loadErpData();
  } catch (err) {
    loginError.value = err instanceof Error ? err.message : 'Demo login failed.';
  } finally {
    loggingIn.value = false;
  }
};

const handleLogout = async () => {
  try {
    await apiRequest('/auth/logout', { method: 'POST' });
  } catch {
    // ignore
  }
  setToken(null);
  user.value = null;
  dashboard.value = null;
  chapters.value = [];
};

// CRUD Actions
const runDelete = async () => {
  if (!confirmDelete.value) return;
  deleting.value = true;
  try {
    await confirmDelete.value.run();
    confirmDelete.value = null;
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Delete failed.', 'err');
  } finally {
    deleting.value = false;
  }
};

const createSchool = async () => {
  try {
    await apiRequest('/admin/schools', {
      method: 'POST',
      body: JSON.stringify({ ...newSchool.value, seat_quota: Number(newSchool.value.seat_quota) }),
    });
    newSchool.value.name = '';
    notify('Tenant school provisioned with license.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Failed to create school.', 'err');
  }
};

const openViewSchool = async (id: number) => {
  try {
    const res = await apiRequest(`/admin/saas/schools/${id}`);
    viewSchool.value = res.school;
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Could not load school.', 'err');
  }
};

const saveEditSchool = async () => {
  if (!editSchool.value) return;
  try {
    await apiRequest(`/admin/saas/schools/${editSchool.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editSchool.value.name,
        code: editSchool.value.code,
        city: editSchool.value.city,
        state: editSchool.value.state || 'Doha',
        board_default: editSchool.value.board_default || 'Cambridge International',
        status: editSchool.value.status,
      }),
    });
    editSchool.value = null;
    notify('School details updated.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Update failed.', 'err');
  }
};

const createUser = async () => {
  try {
    await apiRequest('/admin/saas/users', { method: 'POST', body: JSON.stringify(newUser.value) });
    newUser.value = { name: '', email: '', password: 'Password123!', role: 'teacher', grade_level: '' };
    notify('User account created.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Failed to create user.', 'err');
  }
};

const saveEditUser = async () => {
  if (!editUser.value) return;
  try {
    await apiRequest(`/admin/saas/users/${editUser.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editUser.value.name,
        email: editUser.value.email,
        role: editUser.value.role,
        grade_level: editUser.value.grade_level,
        is_active: Boolean(editUser.value.is_active),
      }),
    });
    editUser.value = null;
    notify('User updated.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Update failed.', 'err');
  }
};

const createPlan = async () => {
  try {
    await apiRequest('/admin/saas/plans', {
      method: 'POST',
      body: JSON.stringify({
        ...newPlan.value,
        price_inr: Number(newPlan.value.price_inr),
        per_student_annual_inr: Number(newPlan.value.per_student_annual_inr || 0),
      }),
    });
    newPlan.value.code = '';
    newPlan.value.name = '';
    notify('Pricing plan created.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Failed to create plan.', 'err');
  }
};

const saveEditPlan = async () => {
  if (!editPlan.value) return;
  try {
    await apiRequest(`/admin/saas/plans/${editPlan.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editPlan.value.name,
        price_inr: Number(editPlan.value.price_inr),
        per_student_annual_inr: Number(editPlan.value.per_student_annual_inr || 0),
        includes_erp: Boolean(editPlan.value.includes_erp),
        is_active: Boolean(editPlan.value.is_active),
      }),
    });
    editPlan.value = null;
    notify('Plan updated.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Plan update failed.', 'err');
  }
};

const createBoard = async () => {
  try {
    await apiRequest('/admin/saas/boards', { method: 'POST', body: JSON.stringify(newBoard.value) });
    newBoard.value = { name: '', code: '', region: 'Qatar & GCC' };
    notify('Syllabus / Board added.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Failed to add board.', 'err');
  }
};

const saveEditBoard = async () => {
  if (!editBoard.value) return;
  try {
    await apiRequest(`/admin/saas/boards/${editBoard.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editBoard.value.name,
        code: editBoard.value.code,
        region: editBoard.value.region,
      }),
    });
    editBoard.value = null;
    notify('Syllabus / Board updated.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Update failed.', 'err');
  }
};

const createPublisher = async () => {
  try {
    await apiRequest('/admin/saas/publishers', {
      method: 'POST',
      body: JSON.stringify(newPublisher.value),
    });
    newPublisher.value = { name: '', code: '', license_type: 'publisher_licensed' };
    notify('Publication / Publisher added.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Failed to add publisher.', 'err');
  }
};

const saveEditPublisher = async () => {
  if (!editPublisher.value) return;
  try {
    await apiRequest(`/admin/saas/publishers/${editPublisher.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editPublisher.value.name,
        code: editPublisher.value.code,
        license_type: editPublisher.value.license_type,
      }),
    });
    editPublisher.value = null;
    notify('Publisher updated.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Update failed.', 'err');
  }
};

const createTextbook = async () => {
  try {
    await apiRequest('/admin/saas/textbooks', {
      method: 'POST',
      body: JSON.stringify({
        ...newTextbook.value,
        board_id: Number(newTextbook.value.board_id),
        publisher_id: Number(newTextbook.value.publisher_id),
      }),
    });
    newTextbook.value.title = '';
    notify('Textbook created with v1.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Failed to create textbook.', 'err');
  }
};

const saveEditChapter = async () => {
  if (!editChapter.value) return;
  try {
    await apiRequest(`/admin/saas/chapters/${editChapter.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: editChapter.value.title,
        summary: editChapter.value.summary,
        chapter_number: Number(editChapter.value.chapter_number || 1),
        estimated_minutes: Number(editChapter.value.estimated_minutes || 15),
        is_free_preview: Boolean(editChapter.value.is_free_preview),
        review_status: editChapter.value.review_status,
      }),
    });
    editChapter.value = null;
    notify('Chapter metadata updated.', 'ok');
    await loadErpData();
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Update failed.', 'err');
  }
};

const askDeleteChapter = (ch: any) => {
  confirmDelete.value = {
    label: ch.title,
    description: 'Deletes this chapter, its paragraphs, word spans, quiz items, and generated assets.',
    run: async () => {
      await apiRequest(`/admin/saas/chapters/${ch.id}`, { method: 'DELETE' });
      notify(`Deleted chapter "${ch.title}".`, 'ok');
    },
  };
};

// Computed lists
const pendingCount = computed(() => chapters.value.filter((c) => c.review_status !== 'published').length);
const filteredSchools = computed(() =>
  (dashboard.value?.schools || []).filter((s: any) => {
    const q = schoolSearch.value.toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.city.toLowerCase().includes(q);
  })
);
const filteredUsers = computed(() =>
  (dashboard.value?.users || []).filter((u: any) => {
    const q = userSearch.value.toLowerCase();
    const matchQ = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    const matchRole = userRoleFilter.value === 'all' || u.role === userRoleFilter.value;
    return matchQ && matchRole;
  })
);

const navItems = computed(() => [
  { id: 'overview' as SectionId, label: 'Executive ERP', icon: BarChart3, badge: null },
  { id: 'ai_studio' as SectionId, label: 'Upload Chapter (AI)', icon: Wand2, badge: null },
  { id: 'review_queue' as SectionId, label: 'Review Queue', icon: ClipboardCheck, badge: pendingCount.value },
  { id: 'curriculum' as SectionId, label: 'Syllabi & Publications', icon: Library, badge: dashboard.value?.textbooks?.length ?? null },
  { id: 'schools' as SectionId, label: 'Tenant Schools', icon: Building2, badge: dashboard.value?.metrics?.schools_total ?? null },
  { id: 'users' as SectionId, label: 'Users & RBAC', icon: Users, badge: dashboard.value?.metrics?.users_total ?? null },
  { id: 'plans' as SectionId, label: 'Plans & Pricing', icon: CreditCard, badge: dashboard.value?.plans?.length ?? null },
  { id: 'billing' as SectionId, label: 'Billing & Audits', icon: Receipt, badge: null },
]);

const isImagePath = (path: string | null | undefined) =>
  Boolean(path && /\.(jpg|jpeg|jfif|png|webp|gif|bmp|avif|svg)$/i.test(path));

onMounted(() => {
  applyTheme(theme.value);
  checkAuth();
});
</script>

<template>
  <!-- FLOATING TOAST NOTIFICATIONS (ALWAYS VISIBLE) -->
  <div class="fixed bottom-5 right-5 z-[60] flex max-w-md flex-col gap-2">
    <div
      v-for="t in toasts"
      :key="t.id"
      :class="[
        'flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-extrabold shadow-2xl',
        t.type === 'ok' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white',
      ]"
    >
      <span>{{ t.text }}</span>
      <button type="button" class="opacity-80 hover:opacity-100" @click="toasts = toasts.filter((x) => x.id !== t.id)">
        <X class="h-4 w-4" />
      </button>
    </div>
  </div>

  <!-- AUTH LOADING -->
  <div v-if="!authChecked" class="flex min-h-screen items-center justify-center">
    <div class="text-sm font-bold opacity-70">Connecting to Laravel SaaS ERP...</div>
  </div>

  <!-- DEDICATED SUPER-ADMIN ERP LOGIN SCREEN -->
  <div v-else-if="!user" class="flex min-h-screen items-center justify-center p-4">
    <div class="erp-surface w-full max-w-md overflow-hidden rounded-[2rem] border shadow-2xl">
      <div class="erp-sidebar p-7">
        <div class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold text-amber-300">
          <ShieldCheck class="h-3.5 w-3.5" />
          Laravel 13 + Vue 3 Enterprise ERP
        </div>
        <h1 class="mt-3 text-2xl font-extrabold text-white">School Tutoin SaaS Admin</h1>
        <p class="mt-1 text-xs opacity-75">
          Dedicated Super-Admin Control Plane for Qatar &amp; International Syllabi, Chapter AI Ingestion, Schools, and Subscriptions.
        </p>
      </div>

      <form class="space-y-4 p-7" @submit.prevent="handleLogin">
        <div>
          <label class="mb-1 block text-xs font-extrabold opacity-75">Super-Admin Email</label>
          <input v-model="loginForm.email" type="email" required class="erp-input w-full rounded-xl px-3.5 py-2.5 text-sm" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-extrabold opacity-75">Password</label>
          <input v-model="loginForm.password" type="password" required class="erp-input w-full rounded-xl px-3.5 py-2.5 text-sm" />
        </div>
        <div v-if="loginError" class="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">
          {{ loginError }}
        </div>
        <button
          type="submit"
          :disabled="loggingIn"
          class="erp-btn-primary w-full rounded-2xl py-3 text-sm font-extrabold shadow-md disabled:opacity-60"
        >
          {{ loggingIn ? 'Authenticating...' : 'Sign In to SaaS ERP' }}
        </button>
        <button
          type="button"
          :disabled="loggingIn"
          class="erp-surface-muted w-full rounded-2xl border py-2.5 text-xs font-extrabold hover:opacity-85"
          @click="handleDemoSuperAdminLogin"
        >
          ⚡ Instant Demo Login (admin@schooltutoin.qa)
        </button>
      </form>
    </div>
  </div>

  <!-- MAIN PROFESSIONAL ERP WORKSPACE -->
  <div v-else class="flex min-h-screen">
    <!-- COLLAPSIBLE ERP SIDEBAR -->
    <aside
      :class="[
        'erp-sidebar sticky top-0 flex h-screen shrink-0 flex-col justify-between transition-all duration-200',
        sidebarCollapsed ? 'w-20' : 'w-68',
      ]"
    >
      <div class="overflow-y-auto p-4">
        <div class="flex items-center justify-between gap-2 px-1 pb-5">
          <div v-if="!sidebarCollapsed" class="flex items-center gap-2.5">
            <div class="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-md" style="background: var(--erp-accent)">
              <Sparkles class="h-5 w-5" />
            </div>
            <div>
              <div class="text-sm font-extrabold text-white">School Tutoin</div>
              <div class="text-[10px] font-bold uppercase tracking-wider text-amber-300">SaaS Admin ERP</div>
            </div>
          </div>
          <button
            type="button"
            class="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20"
            @click="sidebarCollapsed = !sidebarCollapsed"
          >
            <Menu class="h-4 w-4" />
          </button>
        </div>

        <nav class="space-y-1">
          <button
            v-for="item in navItems"
            :key="item.id"
            type="button"
            class="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-bold transition"
            :style="
              section === item.id
                ? 'background: var(--erp-accent); color: #fff'
                : 'color: var(--erp-sidebar-text)'
            "
            @click="section = item.id"
          >
            <span class="flex items-center gap-3">
              <component :is="item.icon" class="h-4 w-4 shrink-0" />
              <span v-if="!sidebarCollapsed">{{ item.label }}</span>
            </span>
            <span
              v-if="!sidebarCollapsed && item.badge !== null"
              class="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-extrabold text-white"
            >
              {{ item.badge }}
            </span>
          </button>
        </nav>
      </div>

      <!-- Sidebar Theme Switcher & Account Footer -->
      <div class="border-t border-white/10 p-4 space-y-3">
        <div v-if="!sidebarCollapsed" class="space-y-1.5">
          <div class="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider opacity-60">
            <Palette class="h-3.5 w-3.5" /> ERP Theme
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="t in THEMES"
              :key="t.id"
              type="button"
              class="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] font-bold transition"
              :class="theme === t.id ? 'bg-white/20 text-white' : 'bg-white/5 opacity-75 hover:bg-white/10'"
              @click="applyTheme(t.id)"
            >
              <span class="h-2.5 w-2.5 rounded-full" :style="{ background: t.dot }" />
              <span class="truncate">{{ t.name }}</span>
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2">
          <div v-if="!sidebarCollapsed" class="min-w-0">
            <div class="truncate text-xs font-extrabold text-white">{{ user.name }}</div>
            <div class="truncate text-[10px] opacity-70">{{ user.email }}</div>
          </div>
          <button
            type="button"
            title="Sign Out"
            class="rounded-lg p-1.5 text-rose-300 hover:bg-rose-500/20"
            @click="handleLogout"
          >
            <LogOut class="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>

    <!-- RIGHT WORKSPACE COLUMN -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- TOP ERP COMMAND BAR -->
      <header class="erp-surface sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b px-6 py-3.5 shadow-xs">
        <div>
          <div class="text-[10px] font-extrabold uppercase tracking-wider opacity-60">
            Laravel 13 API + Vue 3 SaaS Control Plane
          </div>
          <h1 class="text-lg font-extrabold">
            {{ navItems.find((n) => n.id === section)?.label }}
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <select
            :value="currency"
            class="erp-input rounded-xl px-3 py-1.5 text-xs font-extrabold"
            @change="changeCurrency(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="(_, code) in CURRENCIES" :key="code" :value="code">
              💱 {{ code }}
            </option>
          </select>

          <button
            type="button"
            class="erp-surface-muted inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold hover:opacity-85"
            @click="loadErpData"
          >
            <RefreshCw :class="['h-3.5 w-3.5', loading && 'animate-spin']" />
            Sync
          </button>

          <a
            :href="studentAppUrl"
            target="_blank"
            class="erp-surface-muted inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold hover:opacity-85"
          >
            Student &amp; School App
            <ExternalLink class="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      <!-- MAIN ERP CONTENT BODY -->
      <main class="flex-1 p-6">
        <!-- 1. EXECUTIVE OVERVIEW -->
        <div v-if="section === 'overview' && dashboard" class="space-y-6">
          <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div class="erp-surface rounded-3xl border p-5 shadow-xs">
              <div class="text-xs font-bold opacity-65">Monthly Recurring Revenue</div>
              <div class="mt-2 text-2xl font-extrabold" style="color: var(--erp-accent)">
                {{ formatMoney(dashboard.metrics.mrr_inr) }}
              </div>
              <div class="mt-1 text-[11px] opacity-65">ARR: {{ formatMoney(dashboard.metrics.arr_inr) }}</div>
            </div>
            <div class="erp-surface rounded-3xl border p-5 shadow-xs">
              <div class="text-xs font-bold opacity-65">Active Tenant Schools</div>
              <div class="mt-2 text-2xl font-extrabold">{{ dashboard.metrics.schools_active }} / {{ dashboard.metrics.schools_total }}</div>
              <div class="mt-1 text-[11px] opacity-65">
                Seats: {{ dashboard.metrics.active_school_seats }} / {{ dashboard.metrics.total_seat_quota }}
              </div>
            </div>
            <div class="erp-surface rounded-3xl border p-5 shadow-xs">
              <div class="text-xs font-bold opacity-65">Total Platform Users</div>
              <div class="mt-2 text-2xl font-extrabold">{{ dashboard.metrics.users_total }}</div>
              <div class="mt-1 text-[11px] opacity-65">
                {{ dashboard.metrics.students_total }} Students • {{ dashboard.metrics.teachers_total }} Teachers • {{ dashboard.metrics.parents_total }} Parents
              </div>
            </div>
            <div class="erp-surface rounded-3xl border p-5 shadow-xs">
              <div class="text-xs font-bold opacity-65">Interactive Chapters</div>
              <div class="mt-2 text-2xl font-extrabold text-emerald-600">{{ dashboard.metrics.chapters_published }} Live</div>
              <div class="mt-1 text-[11px] font-bold text-amber-600">
                {{ dashboard.metrics.chapters_pending_review }} pending teacher review
              </div>
            </div>
          </div>

          <div class="grid gap-5 lg:grid-cols-12">
            <div class="erp-surface rounded-3xl border p-6 shadow-xs lg:col-span-7 space-y-4">
              <div class="flex items-center justify-between">
                <h3 class="text-base font-extrabold">Quick ERP Actions</h3>
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  class="erp-btn-primary flex items-center gap-3 rounded-2xl p-4 text-left shadow-sm"
                  @click="section = 'ai_studio'"
                >
                  <Wand2 class="h-6 w-6 shrink-0" />
                  <div>
                    <div class="text-sm font-extrabold">Upload New Chapter (AI)</div>
                    <div class="text-[11px] opacity-85">Select Syllabus, Publication &amp; Class → PDF/Image/Text</div>
                  </div>
                </button>
                <button
                  type="button"
                  class="erp-surface-muted flex items-center gap-3 rounded-2xl border p-4 text-left hover:opacity-85"
                  @click="section = 'review_queue'"
                >
                  <ClipboardCheck class="h-6 w-6 shrink-0 text-amber-600" />
                  <div>
                    <div class="text-sm font-extrabold">Teacher Review Queue</div>
                    <div class="text-[11px] opacity-70">{{ pendingCount }} chapter(s) awaiting approval</div>
                  </div>
                </button>
                <button
                  type="button"
                  class="erp-surface-muted flex items-center gap-3 rounded-2xl border p-4 text-left hover:opacity-85"
                  @click="section = 'curriculum'"
                >
                  <BookOpen class="h-6 w-6 shrink-0 text-indigo-600" />
                  <div>
                    <div class="text-sm font-extrabold">Manage Syllabi &amp; Publications</div>
                    <div class="text-[11px] opacity-70">{{ dashboard.boards.length }} Syllabi • {{ dashboard.publishers.length }} Publications</div>
                  </div>
                </button>
                <button
                  type="button"
                  class="erp-surface-muted flex items-center gap-3 rounded-2xl border p-4 text-left hover:opacity-85"
                  @click="section = 'schools'"
                >
                  <Building2 class="h-6 w-6 shrink-0 text-emerald-600" />
                  <div>
                    <div class="text-sm font-extrabold">Provision Tenant School</div>
                    <div class="text-[11px] opacity-70">Manage Qatar &amp; GCC school licenses</div>
                  </div>
                </button>
              </div>
            </div>

            <div class="erp-surface rounded-3xl border p-6 shadow-xs lg:col-span-5">
              <h3 class="text-base font-extrabold">Recent Security Audits</h3>
              <div class="mt-3 space-y-2">
                <div
                  v-for="log in (dashboard.audit_logs || []).slice(0, 6)"
                  :key="log.id"
                  class="erp-surface-muted flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                >
                  <span class="font-mono font-bold">{{ log.action }}</span>
                  <span class="opacity-65">{{ log.actor?.name || 'System' }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. AI CHAPTER UPLOAD STUDIO (WITH SYLLABUS + PUBLICATION + CLASS + LIVE PROGRESS) -->
        <ChapterStudio
          v-else-if="section === 'ai_studio'"
          :boards="dashboard?.boards || []"
          :publishers="dashboard?.publishers || []"
          :textbooks="dashboard?.textbooks || []"
          @generated="loadErpData"
          @open-review="section = 'review_queue'"
          @preview-chapter="(ch) => (previewChapter = ch)"
          @notify="notify"
        />

        <!-- 3. TEACHER REVIEW QUEUE -->
        <ReviewQueue
          v-else-if="section === 'review_queue'"
          :chapters="chapters"
          @refresh="loadErpData"
          @preview="(ch) => (previewChapter = ch)"
          @edit-chapter="(ch) => (editChapter = { ...ch })"
          @delete-chapter="askDeleteChapter"
          @notify="notify"
        />

        <!-- 4. SYLLABI, PUBLICATIONS & TEXTBOOKS CRUD -->
        <div v-else-if="section === 'curriculum' && dashboard" class="space-y-6">
          <div class="grid gap-6 lg:grid-cols-2">
            <!-- Boards / Syllabi -->
            <div class="erp-surface rounded-3xl border p-6 shadow-xs space-y-4">
              <h3 class="text-base font-extrabold">Education Boards / Syllabi ({{ dashboard.boards.length }})</h3>
              <form class="grid gap-2 sm:grid-cols-4" @submit.prevent="createBoard">
                <input v-model="newBoard.name" required placeholder="Syllabus Name" class="erp-input rounded-xl px-3 py-2 text-xs sm:col-span-2" />
                <input v-model="newBoard.code" required placeholder="CODE" class="erp-input rounded-xl px-3 py-2 font-mono text-xs" />
                <button type="submit" class="erp-btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-extrabold">
                  <Plus class="h-3.5 w-3.5" /> Add
                </button>
              </form>
              <div class="space-y-2">
                <div
                  v-for="b in dashboard.boards"
                  :key="b.id"
                  class="erp-surface-muted flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span class="font-extrabold">{{ b.name }}</span>
                    <span class="ml-2 font-mono text-[10px] opacity-65">{{ b.code }} • {{ b.region }}</span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button type="button" class="rounded-lg p-1.5 hover:bg-slate-500/10" @click="editBoard = { ...b }">
                      <Edit3 class="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                      @click="
                        confirmDelete = {
                          label: b.name,
                          description: 'Deletes this syllabus board.',
                          run: async () => {
                            await apiRequest(`/admin/saas/boards/${b.id}`, { method: 'DELETE' });
                            notify('Board deleted.', 'ok');
                          },
                        }
                      "
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Publishers / Publications -->
            <div class="erp-surface rounded-3xl border p-6 shadow-xs space-y-4">
              <h3 class="text-base font-extrabold">Publications / Publishers ({{ dashboard.publishers.length }})</h3>
              <form class="grid gap-2 sm:grid-cols-4" @submit.prevent="createPublisher">
                <input v-model="newPublisher.name" required placeholder="Publication Name" class="erp-input rounded-xl px-3 py-2 text-xs sm:col-span-2" />
                <input v-model="newPublisher.code" required placeholder="CODE" class="erp-input rounded-xl px-3 py-2 font-mono text-xs" />
                <button type="submit" class="erp-btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-extrabold">
                  <Plus class="h-3.5 w-3.5" /> Add
                </button>
              </form>
              <div class="space-y-2">
                <div
                  v-for="p in dashboard.publishers"
                  :key="p.id"
                  class="erp-surface-muted flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span class="font-extrabold">{{ p.name }}</span>
                    <span class="ml-2 font-mono text-[10px] opacity-65">{{ p.code }} • {{ p.license_type }}</span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button type="button" class="rounded-lg p-1.5 hover:bg-slate-500/10" @click="editPublisher = { ...p }">
                      <Edit3 class="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                      @click="
                        confirmDelete = {
                          label: p.name,
                          description: 'Deletes this publication/publisher.',
                          run: async () => {
                            await apiRequest(`/admin/saas/publishers/${p.id}`, { method: 'DELETE' });
                            notify('Publisher deleted.', 'ok');
                          },
                        }
                      "
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Textbooks Table -->
          <div class="erp-surface rounded-3xl border p-6 shadow-xs space-y-4">
            <h3 class="text-base font-extrabold">Textbooks Catalog ({{ dashboard.textbooks.length }})</h3>
            <form class="grid gap-2.5 sm:grid-cols-6" @submit.prevent="createTextbook">
              <select v-model="newTextbook.board_id" class="erp-input rounded-xl px-3 py-2 text-xs font-bold">
                <option v-for="b in dashboard.boards" :key="b.id" :value="String(b.id)">{{ b.name }}</option>
              </select>
              <select v-model="newTextbook.publisher_id" class="erp-input rounded-xl px-3 py-2 text-xs font-bold">
                <option v-for="p in dashboard.publishers" :key="p.id" :value="String(p.id)">{{ p.name }}</option>
              </select>
              <input v-model="newTextbook.title" required placeholder="Textbook Title" class="erp-input rounded-xl px-3 py-2 text-xs sm:col-span-2" />
              <input v-model="newTextbook.grade_level" required placeholder="Year 4 / Grade 5" class="erp-input rounded-xl px-3 py-2 text-xs" />
              <button type="submit" class="erp-btn-primary rounded-xl px-3 py-2 text-xs font-extrabold">+ Add Textbook</button>
            </form>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b opacity-65" style="border-color: var(--erp-border)">
                  <tr>
                    <th class="py-2.5 pr-4">Title</th>
                    <th class="py-2.5 pr-4">Syllabus</th>
                    <th class="py-2.5 pr-4">Publication</th>
                    <th class="py-2.5 pr-4">Class / Subject</th>
                    <th class="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y" style="border-color: var(--erp-border)">
                  <tr v-for="tb in dashboard.textbooks" :key="tb.id">
                    <td class="py-3 pr-4 font-extrabold">{{ tb.title }}</td>
                    <td class="py-3 pr-4">{{ tb.board?.name }}</td>
                    <td class="py-3 pr-4">{{ tb.publisher?.name }}</td>
                    <td class="py-3 pr-4">{{ tb.grade_level }} • {{ tb.subject }}</td>
                    <td class="py-3 text-right">
                      <button
                        type="button"
                        class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                        @click="
                          confirmDelete = {
                            label: tb.title,
                            description: 'Deletes this textbook and its versions.',
                            run: async () => {
                              await apiRequest(`/admin/saas/textbooks/${tb.id}`, { method: 'DELETE' });
                              notify('Textbook deleted.', 'ok');
                            },
                          }
                        "
                      >
                        <Trash2 class="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 5. TENANT SCHOOLS ERP -->
        <div v-else-if="section === 'schools' && dashboard" class="space-y-6">
          <form class="erp-surface grid gap-3 rounded-3xl border p-5 shadow-xs sm:grid-cols-5" @submit.prevent="createSchool">
            <input v-model="newSchool.name" required placeholder="School Name" class="erp-input rounded-xl px-3 py-2.5 text-xs sm:col-span-2" />
            <input v-model="newSchool.city" required placeholder="City (e.g. Doha)" class="erp-input rounded-xl px-3 py-2.5 text-xs" />
            <input v-model.number="newSchool.seat_quota" type="number" min="10" required placeholder="Seats" class="erp-input rounded-xl px-3 py-2.5 text-xs" />
            <button type="submit" class="erp-btn-primary rounded-xl px-4 py-2.5 text-xs font-extrabold">+ Provision School</button>
          </form>

          <div class="erp-surface rounded-3xl border p-6 shadow-xs space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="text-base font-extrabold">Tenant Schools ({{ filteredSchools.length }})</h3>
              <input v-model="schoolSearch" placeholder="Search schools..." class="erp-input rounded-xl px-3.5 py-2 text-xs" />
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b opacity-65" style="border-color: var(--erp-border)">
                  <tr>
                    <th class="py-2.5 pr-4">School</th>
                    <th class="py-2.5 pr-4">Code / City</th>
                    <th class="py-2.5 pr-4">Seats</th>
                    <th class="py-2.5 pr-4">Status</th>
                    <th class="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y" style="border-color: var(--erp-border)">
                  <tr v-for="s in filteredSchools" :key="s.id">
                    <td class="py-3 pr-4 font-extrabold">{{ s.name }}</td>
                    <td class="py-3 pr-4">{{ s.code }} • {{ s.city }}</td>
                    <td class="py-3 pr-4">
                      {{ s.licenses?.[0]?.seats_used ?? 0 }} / {{ s.licenses?.[0]?.seat_quota ?? 0 }}
                    </td>
                    <td class="py-3 pr-4">
                      <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-800">
                        {{ s.status }}
                      </span>
                    </td>
                    <td class="py-3 text-right space-x-1">
                      <button type="button" class="rounded-lg p-1.5 hover:bg-slate-500/10" @click="openViewSchool(s.id)">
                        <Eye class="h-3.5 w-3.5" />
                      </button>
                      <button type="button" class="rounded-lg p-1.5 hover:bg-slate-500/10" @click="editSchool = { ...s }">
                        <Edit3 class="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                        @click="
                          confirmDelete = {
                            label: s.name,
                            description: 'Deletes this tenant school and its licenses.',
                            run: async () => {
                              await apiRequest(`/admin/saas/schools/${s.id}`, { method: 'DELETE' });
                              notify('School deleted.', 'ok');
                            },
                          }
                        "
                      >
                        <Trash2 class="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 6. USERS & RBAC -->
        <div v-else-if="section === 'users' && dashboard" class="space-y-6">
          <form class="erp-surface grid gap-3 rounded-3xl border p-5 shadow-xs sm:grid-cols-5" @submit.prevent="createUser">
            <input v-model="newUser.name" required placeholder="Full Name" class="erp-input rounded-xl px-3 py-2.5 text-xs" />
            <input v-model="newUser.email" type="email" required placeholder="Email" class="erp-input rounded-xl px-3 py-2.5 text-xs" />
            <input v-model="newUser.password" required placeholder="Password" class="erp-input rounded-xl px-3 py-2.5 text-xs" />
            <select v-model="newUser.role" class="erp-input rounded-xl px-3 py-2.5 text-xs font-bold">
              <option value="student">student</option>
              <option value="parent">parent</option>
              <option value="teacher">teacher</option>
              <option value="school_admin">school_admin</option>
              <option value="platform_admin">platform_admin</option>
            </select>
            <button type="submit" class="erp-btn-primary rounded-xl px-4 py-2.5 text-xs font-extrabold">+ Add User</button>
          </form>

          <div class="erp-surface rounded-3xl border p-6 shadow-xs space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="text-base font-extrabold">Users ({{ filteredUsers.length }})</h3>
              <div class="flex gap-2">
                <input v-model="userSearch" placeholder="Search users..." class="erp-input rounded-xl px-3 py-1.5 text-xs" />
                <select v-model="userRoleFilter" class="erp-input rounded-xl px-3 py-1.5 text-xs font-bold">
                  <option value="all">All Roles</option>
                  <option value="platform_admin">platform_admin</option>
                  <option value="school_admin">school_admin</option>
                  <option value="teacher">teacher</option>
                  <option value="student">student</option>
                  <option value="parent">parent</option>
                </select>
              </div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b opacity-65" style="border-color: var(--erp-border)">
                  <tr>
                    <th class="py-2.5 pr-4">Name</th>
                    <th class="py-2.5 pr-4">Email</th>
                    <th class="py-2.5 pr-4">Role</th>
                    <th class="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y" style="border-color: var(--erp-border)">
                  <tr v-for="u in filteredUsers" :key="u.id">
                    <td class="py-3 pr-4 font-extrabold">{{ u.name }}</td>
                    <td class="py-3 pr-4">{{ u.email }}</td>
                    <td class="py-3 pr-4">
                      <span class="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase" style="background: var(--erp-accent-soft); color: var(--erp-accent-text)">
                        {{ u.role }}
                      </span>
                    </td>
                    <td class="py-3 text-right space-x-1">
                      <button type="button" class="rounded-lg p-1.5 hover:bg-slate-500/10" @click="editUser = { ...u }">
                        <Edit3 class="h-3.5 w-3.5" />
                      </button>
                      <button
                        v-if="u.id !== user.id"
                        type="button"
                        class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                        @click="
                          confirmDelete = {
                            label: u.name,
                            description: 'Deletes this user account permanently.',
                            run: async () => {
                              await apiRequest(`/admin/saas/users/${u.id}`, { method: 'DELETE' });
                              notify('User deleted.', 'ok');
                            },
                          }
                        "
                      >
                        <Trash2 class="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 7. PLANS & PRICING -->
        <div v-else-if="section === 'plans' && dashboard" class="space-y-6">
          <form class="erp-surface grid gap-3 rounded-3xl border p-5 shadow-xs sm:grid-cols-6" @submit.prevent="createPlan">
            <input v-model="newPlan.code" required placeholder="plan_code" class="erp-input rounded-xl px-3 py-2 text-xs font-mono" />
            <input v-model="newPlan.name" required placeholder="Plan Name" class="erp-input rounded-xl px-3 py-2 text-xs sm:col-span-2" />
            <select v-model="newPlan.audience" class="erp-input rounded-xl px-3 py-2 text-xs font-bold">
              <option value="individual">individual</option>
              <option value="school">school</option>
            </select>
            <input v-model.number="newPlan.price_inr" type="number" required placeholder="Price (QAR)" class="erp-input rounded-xl px-3 py-2 text-xs" />
            <button type="submit" class="erp-btn-primary rounded-xl px-3 py-2 text-xs font-extrabold">+ Add Plan</button>
          </form>

          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div v-for="p in dashboard.plans" :key="p.id" class="erp-surface flex flex-col justify-between rounded-3xl border p-5 shadow-xs">
              <div>
                <div class="flex items-center justify-between text-[10px] font-extrabold uppercase">
                  <span class="rounded-full px-2.5 py-0.5" style="background: var(--erp-accent-soft); color: var(--erp-accent-text)">
                    {{ p.audience }} • {{ p.billing_cycle }}
                  </span>
                  <span class="font-mono opacity-60">{{ p.code }}</span>
                </div>
                <h4 class="mt-2 text-lg font-extrabold">{{ p.name }}</h4>
                <div class="mt-1 text-2xl font-extrabold" style="color: var(--erp-accent)">
                  {{ formatMoney(p.price_inr) }}
                </div>
              </div>
              <div class="mt-4 flex justify-end gap-2 border-t pt-3" style="border-color: var(--erp-border)">
                <button type="button" class="erp-surface-muted rounded-xl border px-3 py-1.5 text-xs font-bold" @click="editPlan = { ...p }">
                  Edit
                </button>
                <button
                  type="button"
                  class="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600"
                  @click="
                    confirmDelete = {
                      label: p.name,
                      description: 'Deletes this pricing plan.',
                      run: async () => {
                        await apiRequest(`/admin/saas/plans/${p.id}`, { method: 'DELETE' });
                        notify('Plan deleted.', 'ok');
                      },
                    }
                  "
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 8. BILLING & AUDIT LOGS -->
        <div v-else-if="section === 'billing' && dashboard" class="grid gap-6 lg:grid-cols-2">
          <div class="erp-surface rounded-3xl border p-6 shadow-xs space-y-3">
            <h3 class="text-base font-extrabold">Recent Payments ({{ dashboard.payments.length }})</h3>
            <div
              v-for="pay in dashboard.payments"
              :key="pay.id"
              class="erp-surface-muted flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs"
            >
              <div>
                <div class="font-extrabold">{{ pay.user?.name || pay.school?.name || 'Customer' }}</div>
                <div class="text-[10px] opacity-65">{{ pay.provider }} • {{ pay.status }}</div>
              </div>
              <div class="font-extrabold text-emerald-600">{{ formatMoney(pay.amount_inr) }}</div>
            </div>
          </div>

          <div class="erp-surface rounded-3xl border p-6 shadow-xs space-y-3">
            <h3 class="flex items-center gap-2 text-base font-extrabold">
              <Activity class="h-4 w-4" /> Security Audit Log
            </h3>
            <div
              v-for="log in dashboard.audit_logs"
              :key="log.id"
              class="erp-surface-muted flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs"
            >
              <span class="font-mono font-bold">{{ log.action }}</span>
              <span class="opacity-65">{{ log.actor?.name || 'System' }}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>

  <!-- MODALS -->
  <!-- Full Chapter Preview Modal (Cover, Uploaded Source, Cartoon Video, Audio Tracks, Study Notes) -->
  <ErpModal
    :open="!!previewChapter"
    :title="previewChapter?.title || 'Chapter Preview'"
    :subtitle="`Status: ${previewChapter?.review_status?.toUpperCase()} • ${previewChapter?.paragraphs?.length || 0} Paragraphs`"
    max-width="max-w-4xl"
    @close="stopSpeaking(); previewChapter = null"
  >
    <div v-if="previewChapter" class="space-y-5 text-xs">
      <img
        v-if="previewChapter.cover_image_url"
        :src="assetUrl(previewChapter.cover_image_url)"
        :alt="previewChapter.title"
        class="h-48 w-full rounded-2xl border object-cover"
      />

      <div v-if="previewChapter.source_pdf_path" class="space-y-2">
        <img
          v-if="isImagePath(previewChapter.source_pdf_path)"
          :src="assetUrl(previewChapter.source_pdf_path)"
          alt="Uploaded source image"
          class="max-h-56 rounded-2xl border object-contain"
        />
        <a
          :href="assetUrl(previewChapter.source_pdf_path)"
          target="_blank"
          class="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-extrabold"
          style="background: var(--erp-accent-soft); color: var(--erp-accent-text)"
        >
          {{ isImagePath(previewChapter.source_pdf_path) ? '🖼️ Open Original Source Image' : '📄 Open Uploaded Source PDF / Text' }}
        </a>
      </div>

      <PageHotspotEditor
        v-if="previewChapter.source_pages?.length"
        :chapter="previewChapter"
        @saved="(updated) => { previewChapter = { ...previewChapter, source_pages: updated.source_pages }; loadErpData(); }"
        @notify="notify"
      />

      <CartoonPlayer
        v-if="previewChapter.cartoon_video_scenes?.length"
        :title="previewChapter.title"
        :scenes="previewChapter.cartoon_video_scenes"
      />

      <div v-if="previewChapter.audio_lesson?.tracks?.length" class="erp-surface-muted rounded-2xl border p-4 space-y-2">
        <div class="flex items-center gap-1.5 font-extrabold">
          <Headphones class="h-4 w-4 text-sky-600" /> AI Audio Lesson Tracks ({{ previewChapter.audio_lesson.tracks.length }})
        </div>
        <div class="grid gap-2 sm:grid-cols-2">
          <button
            v-for="tr in previewChapter.audio_lesson.tracks"
            :key="tr.id"
            type="button"
            class="erp-surface flex items-center justify-between rounded-xl border px-3 py-2 text-left hover:border-indigo-400"
            @click="speakText(tr.script, 0.95)"
          >
            <span class="font-bold">{{ tr.title }}</span>
            <span class="text-[10px] font-extrabold text-indigo-600">▶ Listen</span>
          </button>
        </div>
      </div>

      <div v-if="previewChapter.revision_notes" class="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 space-y-2">
        <div class="font-extrabold">📝 AI Study &amp; Revision Notes</div>
        <p>{{ previewChapter.revision_notes.quick_summary }}</p>
        <ul class="list-disc pl-4 space-y-1">
          <li v-for="kp in previewChapter.revision_notes.key_points" :key="kp.point_number">
            <strong>{{ kp.heading }}:</strong> {{ kp.note }}
          </li>
        </ul>
      </div>
    </div>
  </ErpModal>

  <!-- Edit Chapter Modal -->
  <ErpModal :open="!!editChapter" title="Edit Chapter Metadata" @close="editChapter = null">
    <form v-if="editChapter" class="space-y-3 text-xs" @submit.prevent="saveEditChapter">
      <input v-model="editChapter.title" required placeholder="Chapter Title" class="erp-input w-full rounded-xl px-3 py-2" />
      <textarea v-model="editChapter.summary" rows="3" placeholder="Summary" class="erp-input w-full rounded-xl px-3 py-2" />
      <div class="grid grid-cols-2 gap-3">
        <select v-model="editChapter.review_status" class="erp-input rounded-xl px-3 py-2 font-bold">
          <option value="draft">draft</option>
          <option value="in_review">in_review</option>
          <option value="approved">approved</option>
          <option value="published">published</option>
        </select>
        <label class="flex items-center gap-2 font-bold">
          <input v-model="editChapter.is_free_preview" type="checkbox" /> Free Preview Chapter
        </label>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" class="erp-surface-muted rounded-xl border px-4 py-2 font-bold" @click="editChapter = null">Cancel</button>
        <button type="submit" class="erp-btn-primary rounded-xl px-5 py-2 font-extrabold">Save Chapter</button>
      </div>
    </form>
  </ErpModal>

  <!-- View School Modal -->
  <ErpModal :open="!!viewSchool" :title="viewSchool?.name || 'School'" @close="viewSchool = null">
    <div v-if="viewSchool" class="space-y-3 text-xs">
      <div class="erp-surface-muted rounded-xl border p-4">
        <div class="font-extrabold">{{ viewSchool.code }} • {{ viewSchool.city }}</div>
        <div class="mt-1 opacity-75">Default Board: {{ viewSchool.board_default }} • Status: {{ viewSchool.status }}</div>
      </div>
      <div class="font-extrabold">Classrooms ({{ viewSchool.classrooms?.length || 0 }}) • Members ({{ viewSchool.memberships?.length || 0 }})</div>
    </div>
  </ErpModal>

  <!-- Edit School Modal -->
  <ErpModal :open="!!editSchool" title="Edit Tenant School" @close="editSchool = null">
    <form v-if="editSchool" class="space-y-3 text-xs" @submit.prevent="saveEditSchool">
      <input v-model="editSchool.name" required placeholder="School Name" class="erp-input w-full rounded-xl px-3 py-2" />
      <div class="grid grid-cols-2 gap-3">
        <input v-model="editSchool.code" required placeholder="Code" class="erp-input rounded-xl px-3 py-2 font-mono" />
        <input v-model="editSchool.city" required placeholder="City" class="erp-input rounded-xl px-3 py-2" />
      </div>
      <select v-model="editSchool.status" class="erp-input w-full rounded-xl px-3 py-2 font-bold">
        <option value="active">active</option>
        <option value="pilot">pilot</option>
        <option value="suspended">suspended</option>
      </select>
      <div class="flex justify-end gap-2">
        <button type="button" class="erp-surface-muted rounded-xl border px-4 py-2 font-bold" @click="editSchool = null">Cancel</button>
        <button type="submit" class="erp-btn-primary rounded-xl px-5 py-2 font-extrabold">Save School</button>
      </div>
    </form>
  </ErpModal>

  <!-- Edit User Modal -->
  <ErpModal :open="!!editUser" title="Edit User Account" @close="editUser = null">
    <form v-if="editUser" class="space-y-3 text-xs" @submit.prevent="saveEditUser">
      <input v-model="editUser.name" required placeholder="Name" class="erp-input w-full rounded-xl px-3 py-2" />
      <input v-model="editUser.email" type="email" required placeholder="Email" class="erp-input w-full rounded-xl px-3 py-2" />
      <select v-model="editUser.role" class="erp-input w-full rounded-xl px-3 py-2 font-bold">
        <option value="student">student</option>
        <option value="parent">parent</option>
        <option value="teacher">teacher</option>
        <option value="school_admin">school_admin</option>
        <option value="platform_admin">platform_admin</option>
      </select>
      <div class="flex justify-end gap-2">
        <button type="button" class="erp-surface-muted rounded-xl border px-4 py-2 font-bold" @click="editUser = null">Cancel</button>
        <button type="submit" class="erp-btn-primary rounded-xl px-5 py-2 font-extrabold">Save User</button>
      </div>
    </form>
  </ErpModal>

  <!-- Edit Plan Modal -->
  <ErpModal :open="!!editPlan" title="Edit Pricing Plan" @close="editPlan = null">
    <form v-if="editPlan" class="space-y-3 text-xs" @submit.prevent="saveEditPlan">
      <input v-model="editPlan.name" required class="erp-input w-full rounded-xl px-3 py-2" />
      <input v-model.number="editPlan.price_inr" type="number" required class="erp-input w-full rounded-xl px-3 py-2" />
      <div class="flex justify-end gap-2">
        <button type="button" class="erp-surface-muted rounded-xl border px-4 py-2 font-bold" @click="editPlan = null">Cancel</button>
        <button type="submit" class="erp-btn-primary rounded-xl px-5 py-2 font-extrabold">Save Plan</button>
      </div>
    </form>
  </ErpModal>

  <!-- Edit Board Modal -->
  <ErpModal :open="!!editBoard" title="Edit Syllabus / Board" @close="editBoard = null">
    <form v-if="editBoard" class="space-y-3 text-xs" @submit.prevent="saveEditBoard">
      <input v-model="editBoard.name" required class="erp-input w-full rounded-xl px-3 py-2" />
      <input v-model="editBoard.code" required class="erp-input w-full rounded-xl px-3 py-2 font-mono" />
      <input v-model="editBoard.region" class="erp-input w-full rounded-xl px-3 py-2" />
      <div class="flex justify-end gap-2">
        <button type="button" class="erp-surface-muted rounded-xl border px-4 py-2 font-bold" @click="editBoard = null">Cancel</button>
        <button type="submit" class="erp-btn-primary rounded-xl px-5 py-2 font-extrabold">Save Board</button>
      </div>
    </form>
  </ErpModal>

  <!-- Edit Publisher Modal -->
  <ErpModal :open="!!editPublisher" title="Edit Publication / Publisher" @close="editPublisher = null">
    <form v-if="editPublisher" class="space-y-3 text-xs" @submit.prevent="saveEditPublisher">
      <input v-model="editPublisher.name" required class="erp-input w-full rounded-xl px-3 py-2" />
      <input v-model="editPublisher.code" required class="erp-input w-full rounded-xl px-3 py-2 font-mono" />
      <select v-model="editPublisher.license_type" class="erp-input w-full rounded-xl px-3 py-2 font-bold">
        <option value="publisher_licensed">publisher_licensed</option>
        <option value="open_licensed">open_licensed</option>
        <option value="original">original</option>
        <option value="school_provided">school_provided</option>
      </select>
      <div class="flex justify-end gap-2">
        <button type="button" class="erp-surface-muted rounded-xl border px-4 py-2 font-bold" @click="editPublisher = null">Cancel</button>
        <button type="submit" class="erp-btn-primary rounded-xl px-5 py-2 font-extrabold">Save Publisher</button>
      </div>
    </form>
  </ErpModal>

  <!-- Unified Delete Confirmation Modal -->
  <ErpModal :open="!!confirmDelete" title="Confirm Permanent Deletion" max-width="max-w-md" @close="confirmDelete = null">
    <div v-if="confirmDelete" class="space-y-4 text-xs">
      <p>
        Are you sure you want to permanently delete <strong>{{ confirmDelete.label }}</strong>?
      </p>
      <p class="opacity-75">{{ confirmDelete.description }}</p>
      <div class="flex justify-end gap-2">
        <button type="button" class="erp-surface-muted rounded-xl border px-4 py-2 font-bold" @click="confirmDelete = null">Cancel</button>
        <button
          type="button"
          :disabled="deleting"
          class="rounded-xl bg-rose-600 px-5 py-2 font-extrabold text-white hover:bg-rose-700 disabled:opacity-60"
          @click="runDelete"
        >
          {{ deleting ? 'Deleting...' : 'Delete Permanently' }}
        </button>
      </div>
    </div>
  </ErpModal>
</template>
