'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  CreditCard,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Library,
  Plus,
  Receipt,
  Rocket,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { apiAssetUrl, apiFetch, ApiError, apiUpload, speakText } from '@/lib/api';
import { ProgressRing } from '@/components/ProgressRing';
import { SoundWave } from '@/components/SoundWave';
import { AdminModal } from '@/components/AdminModal';
import { CartoonVideoPlayer } from '@/components/CartoonVideoPlayer';
import type { AudioLesson, CartoonVideoScene, RevisionNotes, WordSpan } from '@/lib/types';

type AdminSection =
  | 'overview'
  | 'schools'
  | 'users'
  | 'plans'
  | 'billing'
  | 'catalog'
  | 'ai_studio'
  | 'audit';

interface SchoolRow {
  id: number;
  name: string;
  code: string;
  board_default?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city: string;
  state?: string;
  academic_year?: string;
  status: string;
  is_verified: boolean;
  memberships_count: number;
  classrooms_count?: number;
  licenses: Array<{
    id: number;
    seat_quota: number;
    seats_used: number;
    status: string;
    ends_at: string;
    contract_amount_inr: number;
    plan?: { code: string; name: string };
  }>;
}

interface UserRow {
  id: number;
  name: string;
  email: string;
  role: string;
  phone?: string | null;
  grade_level: string | null;
  preferred_language: string;
  is_active: boolean;
  created_at: string;
  schools?: Array<{ id: number; name: string; code: string }>;
}

interface PlanRow {
  id: number;
  code: string;
  name: string;
  audience: 'individual' | 'school';
  billing_cycle: 'monthly' | 'annual';
  price_inr: number;
  per_student_annual_inr: number | null;
  includes_erp: boolean;
  is_active: boolean;
  features?: string[];
}

interface BoardRow {
  id: number;
  name: string;
  code: string;
  region: string;
  description?: string | null;
  textbooks_count: number;
}

interface PublisherRow {
  id: number;
  name: string;
  code: string;
  license_type: string;
  textbooks_count: number;
}

interface TextbookRow {
  id: number;
  board_id: number;
  publisher_id: number;
  title: string;
  grade_level: string;
  grade_band: string;
  subject: string;
  language?: string;
  is_free_sample?: boolean;
  board?: { id?: number; name: string };
  publisher?: { id?: number; name: string; license_type: string };
  versions: Array<{ id: number; version_number: string; status: string }>;
}

interface SaasDashboard {
  metrics: {
    mrr_inr: number;
    arr_inr: number;
    individual_mrr_inr: number;
    school_mrr_inr: number;
    schools_total: number;
    schools_active: number;
    users_total: number;
    students_total: number;
    teachers_total: number;
    parents_total: number;
    active_individual_subs: number;
    active_school_seats: number;
    total_seat_quota: number;
    chapters_published: number;
    chapters_pending_review: number;
    payments_collected_inr: number;
  };
  schools: SchoolRow[];
  users: UserRow[];
  plans: PlanRow[];
  subscriptions: Array<{
    id: number;
    status: string;
    starts_at: string;
    ends_at: string;
    plan?: { name: string; price_inr: number; billing_cycle: string };
    student?: { name: string; grade_level: string | null };
    payer?: { name: string; email: string };
  }>;
  payments: Array<{
    id: number;
    receipt_no: string;
    amount_inr: number;
    status: string;
    razorpay_order_id: string | null;
    paid_at: string | null;
    created_at: string;
    user?: { name: string; email: string };
    school?: { name: string } | null;
  }>;
  boards: BoardRow[];
  publishers: PublisherRow[];
  textbooks: TextbookRow[];
  audit_logs: Array<{
    id: number;
    action: string;
    subject_type: string | null;
    subject_id: number | null;
    metadata: Record<string, unknown> | null;
    created_at: string;
    actor?: { name: string; email: string; role: string } | null;
  }>;
}

interface ReviewChapter {
  id: number;
  chapter_number?: number;
  title: string;
  summary?: string | null;
  estimated_minutes?: number;
  is_free_preview?: boolean;
  review_status: string;
  source_reference: string | null;
  source_pdf_path?: string | null;
  cover_image_url?: string | null;
  revision_notes?: RevisionNotes | null;
  audio_lesson?: AudioLesson | null;
  cartoon_video_scenes?: CartoonVideoScene[];
  textbook_version?: { textbook?: { title: string; grade_level: string } };
  paragraphs: Array<{ id: number; body_text: string; word_spans: WordSpan[] }>;
  questions: Array<{ id: number; prompt: string; correct_answer: string }>;
}

const SAMPLE_PRESETS = [
  {
    label: 'Class 4 English • River Bank',
    title: 'Morning Walk Along the River Bank',
    text: `A curious girl walked along the quiet river bank every morning to observe blooming lotus flowers and dragonflies.\n\nWarm sunlight gave the green plants energy to grow healthy leaves and release fresh oxygen into the peaceful garden.`,
  },
  {
    label: 'Class 4 English • Town Bank',
    title: 'Saving Coins at the Town Bank',
    text: `Every Friday afternoon, Ravi walked with his sister to the town bank to save coins from his school allowance.\n\nThe kind clerk explained how keeping money in a bank helps families protect their savings for a bright future.`,
  },
  {
    label: 'Class 8 Science • Gravity',
    title: 'Gravity, Sunlight & Living Habitats',
    text: `Invisible gravity keeps the Earth in orbit around the sun while sunlight warms every forest and ocean habitat.\n\nScientists discover how chlorophyll uses water and solar energy during photosynthesis to sustain nature.`,
  },
];

const PLAN_RATES: Record<string, number> = {
  school_starter: 25,
  school_learning_plus: 85,
  school_erp_complete: 160,
};

export default function SaasAdminPanelPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const { formatMoney, currency } = useCurrency();
  const [section, setSection] = useState<AdminSection>('overview');
  const [data, setData] = useState<SaasDashboard | null>(null);
  const [chapters, setChapters] = useState<ReviewChapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolStatusFilter, setSchoolStatusFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [auditFilter, setAuditFilter] = useState('');

  // Unified Delete Confirmation Modal state
  const [confirmDelete, setConfirmDelete] = useState<{
    label: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // View Detail Modals
  const [viewSchoolDetail, setViewSchoolDetail] = useState<Record<string, unknown> | null>(null);
  const [viewUserDetail, setViewUserDetail] = useState<Record<string, unknown> | null>(null);
  const [viewPlan, setViewPlan] = useState<PlanRow | null>(null);
  const [viewChapter, setViewChapter] = useState<ReviewChapter | null>(null);
  const [viewTextbook, setViewTextbook] = useState<TextbookRow | null>(null);

  // Edit Modals
  const [editSchool, setEditSchool] = useState<SchoolRow | null>(null);
  const [editUser, setEditUser] = useState<(UserRow & { password?: string }) | null>(null);
  const [editPlan, setEditPlan] = useState<(PlanRow & { featuresText: string }) | null>(null);
  const [editBoard, setEditBoard] = useState<BoardRow | null>(null);
  const [editPublisher, setEditPublisher] = useState<PublisherRow | null>(null);
  const [editTextbook, setEditTextbook] = useState<TextbookRow | null>(null);
  const [editChapter, setEditChapter] = useState<ReviewChapter | null>(null);

  // Add Forms
  const [newSchool, setNewSchool] = useState({
    name: '',
    city: 'Doha',
    plan_code: 'school_learning_plus',
    seat_quota: 200,
  });
  const [editingLicenseSchoolId, setEditingLicenseSchoolId] = useState<number | null>(null);
  const [licenseForm, setLicenseForm] = useState({
    plan_code: 'school_learning_plus',
    seat_quota: 250,
    status: 'active',
    extend_months: 12,
  });

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: 'Password123!',
    role: 'teacher',
    phone: '',
    grade_level: '',
  });

  const [newPlan, setNewPlan] = useState({
    code: '',
    name: '',
    audience: 'individual' as 'individual' | 'school',
    billing_cycle: 'monthly' as 'monthly' | 'annual',
    price_inr: 149,
    per_student_annual_inr: 0,
    includes_erp: false,
  });

  const [newBoard, setNewBoard] = useState({ name: '', code: '', region: 'India' });
  const [newPublisher, setNewPublisher] = useState({
    name: '',
    code: '',
    license_type: 'open_licensed',
  });
  const [newTextbook, setNewTextbook] = useState({
    board_id: '',
    publisher_id: '',
    title: '',
    grade_level: 'Class 5',
    grade_band: 'primary',
    subject: 'English',
  });

  // AI Studio & Review Queue
  const [aiTab, setAiTab] = useState<'generate' | 'review'>('generate');
  const [aiSourceMode, setAiSourceMode] = useState<'all' | 'pdf' | 'image' | 'text'>('all');
  const [uploadFiles, setUploadFiles] = useState<
    Array<{ file: File; previewUrl: string | null; kind: 'pdf' | 'image' | 'text' }>
  >([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [aiForm, setAiForm] = useState({
    textbook_version_id: '',
    chapter_title: SAMPLE_PRESETS[0].title,
    provider: 'demo',
    target_language: 'ar',
    raw_source_text: SAMPLE_PRESETS[0].text,
  });
  const [generating, setGenerating] = useState(false);
  const [editingSpan, setEditingSpan] = useState<WordSpan | null>(null);
  const [spanDraft, setSpanDraft] = useState({
    ipa_phonetic: '',
    meaning_en: '',
    ml: '',
    hi: '',
    simple_example: '',
  });
  const [speakingSpanId, setSpeakingSpanId] = useState<number | null>(null);

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4500);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [saasRes, rqRes] = await Promise.all([
        apiFetch<SaasDashboard>('/admin/saas/dashboard'),
        apiFetch<{ chapters: ReviewChapter[] }>('/admin/review-queue'),
      ]);
      setData(saasRes);
      setChapters(rqRes.chapters);

      if (saasRes.boards[0] && !newTextbook.board_id) {
        setNewTextbook((prev) => ({ ...prev, board_id: String(saasRes.boards[0].id) }));
      }
      if (saasRes.publishers[0] && !newTextbook.publisher_id) {
        setNewTextbook((prev) => ({ ...prev, publisher_id: String(saasRes.publishers[0].id) }));
      }
      const firstVersion = saasRes.textbooks[0]?.versions[0]?.id;
      if (firstVersion && !aiForm.textbook_version_id) {
        setAiForm((prev) => ({ ...prev, textbook_version_id: String(firstVersion) }));
      }
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Unable to load SaaS Admin data.', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user || user.role !== 'platform_admin') {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  if (!authLoading && (!user || user.role !== 'platform_admin')) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl">
          <img
            src="/images/ai-content-studio.jpg"
            alt="SaaS Administration Control Plane"
            className="h-60 w-full object-cover"
          />
          <div className="p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Super-Admin Control Plane
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
              School Tutoin SaaS Administration Panel
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Full Add, View, Edit &amp; Delete administration for multi-tenant schools, users,
              pricing plans, boards, publishers, textbooks, chapters, and AI content review.
            </p>
            <button
              type="button"
              onClick={() => demoLogin('admin@schooltutoin.qa')}
              className="btn-tactile mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-7 py-3.5 text-sm font-extrabold text-white shadow-lg hover:opacity-95"
            >
              <Cpu className="h-4 w-4" />
              Sign in as Qatar SaaS Super-Admin
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await confirmDelete.onConfirm();
      setConfirmDelete(null);
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Delete failed.', 'err');
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  // ==================== SCHOOLS HANDLERS ====================
  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/schools', { method: 'POST', body: JSON.stringify(newSchool) });
      setNewSchool({ name: '', city: 'Thrissur', plan_code: 'school_learning_plus', seat_quota: 200 });
      notify('New school tenant created & licensed.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Failed to create school.', 'err');
    }
  };

  const handleOpenViewSchool = async (schoolId: number) => {
    const res = await apiFetch<{ school: Record<string, unknown> }>(`/admin/saas/schools/${schoolId}`);
    setViewSchoolDetail(res.school);
  };

  const handleSaveEditSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSchool) return;
    try {
      await apiFetch(`/admin/saas/schools/${editSchool.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editSchool.name,
          code: editSchool.code,
          city: editSchool.city,
          state: editSchool.state || 'Kerala',
          board_default: editSchool.board_default || 'Kerala State Board',
          email: editSchool.email || null,
          phone: editSchool.phone || null,
          address: editSchool.address || null,
          academic_year: editSchool.academic_year || '2026-2027',
          status: editSchool.status,
          is_verified: editSchool.is_verified,
        }),
      });
      setEditSchool(null);
      notify('School profile updated successfully.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not update school.', 'err');
    }
  };

  const handleSaveLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLicenseSchoolId) return;
    await apiFetch(`/admin/saas/schools/${editingLicenseSchoolId}/license`, {
      method: 'PATCH',
      body: JSON.stringify(licenseForm),
    });
    setEditingLicenseSchoolId(null);
    notify('School license quota and contract updated.');
    await loadAll();
  };

  // ==================== USERS HANDLERS ====================
  const handleOpenViewUser = async (userId: number) => {
    const res = await apiFetch<{ user: Record<string, unknown> }>(`/admin/saas/users/${userId}`);
    setViewUserDetail(res.user);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/saas/users', { method: 'POST', body: JSON.stringify(newUser) });
      setNewUser({ name: '', email: '', password: 'Password123!', role: 'teacher', phone: '', grade_level: '' });
      notify('New user created.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not create user.', 'err');
    }
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    try {
      await apiFetch(`/admin/saas/users/${editUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editUser.name,
          email: editUser.email,
          phone: editUser.phone || null,
          role: editUser.role,
          grade_level: editUser.grade_level || null,
          preferred_language: editUser.preferred_language,
          is_active: editUser.is_active,
          password: editUser.password ? editUser.password : null,
        }),
      });
      setEditUser(null);
      notify('User updated successfully.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not update user.', 'err');
    }
  };

  // ==================== PLANS HANDLERS ====================
  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/saas/plans', { method: 'POST', body: JSON.stringify(newPlan) });
      setNewPlan({
        code: '',
        name: '',
        audience: 'individual',
        billing_cycle: 'monthly',
        price_inr: 149,
        per_student_annual_inr: 0,
        includes_erp: false,
      });
      notify('New pricing plan created.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Failed to create plan.', 'err');
    }
  };

  const handleSaveEditPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPlan) return;
    try {
      const featuresArr = editPlan.featuresText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      await apiFetch(`/admin/saas/plans/${editPlan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          code: editPlan.code,
          name: editPlan.name,
          audience: editPlan.audience,
          billing_cycle: editPlan.billing_cycle,
          price_inr: editPlan.price_inr,
          per_student_annual_inr: editPlan.per_student_annual_inr,
          includes_erp: editPlan.includes_erp,
          is_active: editPlan.is_active,
          features: featuresArr,
        }),
      });
      setEditPlan(null);
      notify('Pricing plan updated.');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Failed to update plan.', 'err');
    }
  };

  // ==================== CATALOG HANDLERS ====================
  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/saas/boards', { method: 'POST', body: JSON.stringify(newBoard) });
    setNewBoard({ name: '', code: '', region: 'India' });
    notify('Education board created.');
    await loadAll();
  };

  const handleSaveEditBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editBoard) return;
    await apiFetch(`/admin/saas/boards/${editBoard.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editBoard.name,
        code: editBoard.code,
        region: editBoard.region,
        description: editBoard.description || null,
      }),
    });
    setEditBoard(null);
    notify('Board updated.');
    await loadAll();
  };

  const handleCreatePublisher = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/saas/publishers', { method: 'POST', body: JSON.stringify(newPublisher) });
    setNewPublisher({ name: '', code: '', license_type: 'open_licensed' });
    notify('Publisher created.');
    await loadAll();
  };

  const handleSaveEditPublisher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPublisher) return;
    await apiFetch(`/admin/saas/publishers/${editPublisher.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editPublisher.name,
        code: editPublisher.code,
        license_type: editPublisher.license_type,
      }),
    });
    setEditPublisher(null);
    notify('Publisher updated.');
    await loadAll();
  };

  const handleCreateTextbook = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/saas/textbooks', {
      method: 'POST',
      body: JSON.stringify({
        ...newTextbook,
        board_id: Number(newTextbook.board_id),
        publisher_id: Number(newTextbook.publisher_id),
      }),
    });
    setNewTextbook((prev) => ({ ...prev, title: '' }));
    notify('Textbook + v1.0.0 created.');
    await loadAll();
  };

  const handleSaveEditTextbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTextbook) return;
    await apiFetch(`/admin/saas/textbooks/${editTextbook.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        board_id: editTextbook.board_id,
        publisher_id: editTextbook.publisher_id,
        title: editTextbook.title,
        grade_level: editTextbook.grade_level,
        grade_band: editTextbook.grade_band,
        subject: editTextbook.subject,
        language: editTextbook.language || 'English',
        is_free_sample: Boolean(editTextbook.is_free_sample),
      }),
    });
    setEditTextbook(null);
    notify('Textbook updated.');
    await loadAll();
  };

  // ==================== AI & CHAPTER HANDLERS ====================
  const classifyFileKind = (file: File): 'pdf' | 'image' | 'text' => {
    const lower = file.name.toLowerCase();
    if (file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp|avif)$/i.test(lower)) {
      return 'image';
    }
    if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
      return 'pdf';
    }
    return 'text';
  };

  const addChapterFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const prepared = incoming.slice(0, 10).map((file) => {
      const kind = classifyFileKind(file);
      return {
        file,
        kind,
        previewUrl: kind === 'image' ? URL.createObjectURL(file) : null,
      };
    });

    setUploadFiles((prev) => [...prev, ...prepared].slice(0, 10));

    if (!aiForm.chapter_title.trim() && incoming[0]) {
      setAiForm((prev) => ({
        ...prev,
        chapter_title: incoming[0].name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
      }));
    }
  };

  const removeUploadFile = (index: number) => {
    setUploadFiles((prev) => {
      const target = prev[index];
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const clearAllUploadFiles = () => {
    uploadFiles.forEach((u) => {
      if (u.previewUrl) URL.revokeObjectURL(u.previewUrl);
    });
    setUploadFiles([]);
  };

  const handleRunAiJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      let res: { chapter: { title: string } };
      if (uploadFiles.length > 0) {
        const fd = new FormData();
        fd.append('textbook_version_id', String(aiForm.textbook_version_id));
        fd.append('chapter_title', aiForm.chapter_title);
        fd.append('provider', aiForm.provider);
        fd.append('target_language', aiForm.target_language || 'ar');
        uploadFiles.forEach((item) => {
          fd.append('source_files[]', item.file);
        });
        if (aiForm.raw_source_text.trim()) {
          fd.append('raw_source_text', aiForm.raw_source_text);
        }
        res = await apiUpload<{ chapter: { title: string } }>('/admin/ai-jobs', fd);
      } else {
        res = await apiFetch<{ chapter: { title: string } }>('/admin/ai-jobs', {
          method: 'POST',
          body: JSON.stringify({
            ...aiForm,
            textbook_version_id: Number(aiForm.textbook_version_id),
            target_language: aiForm.target_language || 'ar',
          }),
        });
      }
      clearAllUploadFiles();
      notify(
        `AI Pipeline generated "${res.chapter.title}" with Cover Page, Word Meanings, Study Notes, Audio Lesson & Cartoon Video — ready in Teacher Review Queue!`
      );
      setAiTab('review');
      await loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'AI generation failed.', 'err');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveSpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpan) return;
    await apiFetch(`/admin/word-spans/${editingSpan.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ipa_phonetic: spanDraft.ipa_phonetic,
        meaning_en: spanDraft.meaning_en,
        translations: { ...editingSpan.translations, ml: spanDraft.ml, hi: spanDraft.hi },
        simple_example: spanDraft.simple_example,
      }),
    });
    setEditingSpan(null);
    notify(`Saved word correction for "${editingSpan.surface_word}".`);
    await loadAll();
  };

  const handleSaveEditChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editChapter) return;
    await apiFetch(`/admin/saas/chapters/${editChapter.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: editChapter.title,
        summary: editChapter.summary || null,
        chapter_number: editChapter.chapter_number || 1,
        estimated_minutes: editChapter.estimated_minutes || 15,
        is_free_preview: Boolean(editChapter.is_free_preview),
        review_status: editChapter.review_status,
      }),
    });
    setEditChapter(null);
    notify('Chapter metadata updated.');
    await loadAll();
  };

  const handlePublishChapter = async (chapterId: number) => {
    await apiFetch(`/admin/chapters/${chapterId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision: 'published', notes: 'Approved via SaaS Admin Panel.' }),
    });
    notify('Chapter approved & published live!');
    await loadAll();
  };

  const pendingReviewCount = chapters.filter((c) => c.review_status !== 'published').length;

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Executive Overview', icon: BarChart3 },
    { id: 'schools', label: 'Tenant Schools', icon: Building2, badge: data?.metrics.schools_total },
    { id: 'users', label: 'Users & RBAC', icon: Users, badge: data?.metrics.users_total },
    { id: 'plans', label: 'Plans & Pricing', icon: CreditCard, badge: data?.plans.length },
    { id: 'billing', label: 'Billing & Payments', icon: Receipt },
    { id: 'catalog', label: 'Boards & Textbooks', icon: Library, badge: data?.textbooks.length },
    { id: 'ai_studio', label: 'AI Studio & Chapters', icon: Wand2, badge: pendingReviewCount },
    { id: 'audit', label: 'Security & Audits', icon: Activity },
  ];

  const allVersions = (data?.textbooks ?? []).flatMap((tb) =>
    tb.versions.map((v) => ({
      id: v.id,
      label: `${tb.title} (${tb.board?.name ?? ''} • v${v.version_number})`,
    }))
  );

  const filteredSchools = (data?.schools ?? []).filter((s) => {
    const matchText =
      s.name.toLowerCase().includes(schoolSearch.toLowerCase()) ||
      s.code.toLowerCase().includes(schoolSearch.toLowerCase()) ||
      s.city.toLowerCase().includes(schoolSearch.toLowerCase());
    const matchStatus = schoolStatusFilter === 'all' || s.status === schoolStatusFilter;
    return matchText && matchStatus;
  });

  const filteredUsers = (data?.users ?? []).filter((u) => {
    const matchText =
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());
    const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    return matchText && matchRole;
  });

  const filteredAudits = (data?.audit_logs ?? []).filter((a) =>
    a.action.toLowerCase().includes(auditFilter.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* PERSISTENT LEFT SAAS ADMIN SIDEBAR */}
        <aside className="lg:col-span-3">
          <div className="sticky top-20 overflow-hidden rounded-[1.75rem] border border-slate-800 bg-slate-950 text-white shadow-xl">
            <div className="relative h-28 overflow-hidden">
              <img
                src="/images/ai-content-studio.jpg"
                alt="SaaS Control Plane"
                className="h-full w-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Super-Admin CRUD Console
                </div>
                <div className="text-sm font-extrabold">School Tutoin SaaS</div>
              </div>
            </div>

            <nav className="space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs font-extrabold transition ${
                      active
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          active ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {data && (
              <div className="border-t border-white/10 bg-white/5 p-4 text-xs space-y-3">
                <a
                  href={process.env.NEXT_PUBLIC_ERP_URL || 'https://demo.kairaligrandhashala.in'}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm hover:bg-emerald-400"
                >
                  🚀 Open Vue 3 ERP Admin ↗
                </a>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Monthly Recurring Revenue ({currency.code})
                  </div>
                  <div className="mt-0.5 text-xl font-extrabold text-emerald-400">
                    {formatMoney(data.metrics.mrr_inr)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    ARR: {formatMoney(data.metrics.arr_inr)}/yr
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* MAIN SAAS ADMIN WORKSPACE */}
        <div className="space-y-6 lg:col-span-9">
          {banner && (
            <div
              className={`animate-pop-in flex items-center justify-between gap-3 rounded-2xl border-2 px-5 py-3.5 text-sm font-bold ${
                banner.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              <span className="flex items-center gap-2">
                {banner.type === 'ok' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-rose-600" />
                )}
                {banner.text}
              </span>
              <button type="button" onClick={() => setBanner(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading || !data ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-14 text-center text-sm text-slate-500">
              Loading SaaS Administration Control Plane...
            </div>
          ) : (
            <>
              {/* 1. EXECUTIVE OVERVIEW */}
              {section === 'overview' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      {
                        label: `Gross MRR (${currency.code})`,
                        value: formatMoney(data.metrics.mrr_inr),
                        sub: `ARR ${formatMoney(data.metrics.arr_inr)}`,
                        tone: 'from-indigo-600 to-violet-600 text-white',
                      },
                      {
                        label: 'Active School Tenants',
                        value: `${data.metrics.schools_active} / ${data.metrics.schools_total}`,
                        sub: `${data.metrics.active_school_seats} / ${data.metrics.total_seat_quota} seats`,
                        tone: 'from-emerald-600 to-teal-600 text-white',
                      },
                      {
                        label: 'Platform Users',
                        value: String(data.metrics.users_total),
                        sub: `${data.metrics.students_total} students • ${data.metrics.parents_total} parents`,
                        tone: 'from-slate-900 to-slate-800 text-white',
                      },
                      {
                        label: 'Content Pipeline',
                        value: `${data.metrics.chapters_published} Live`,
                        sub: `${data.metrics.chapters_pending_review} awaiting teacher review`,
                        tone: 'from-amber-500 to-orange-500 text-slate-950',
                      },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className={`rounded-3xl bg-gradient-to-br ${card.tone} p-5 shadow-md`}
                      >
                        <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                          {card.label}
                        </div>
                        <div className="mt-2 text-3xl font-extrabold">{card.value}</div>
                        <div className="mt-1 text-xs font-semibold opacity-85">{card.sub}</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
                      <h2 className="text-base font-extrabold text-slate-900">
                        Hybrid Revenue Mix (B2B Schools vs B2C Families)
                      </h2>
                      {(() => {
                        const total = Math.max(1, data.metrics.mrr_inr);
                        const schoolPct = Math.round((data.metrics.school_mrr_inr / total) * 100);
                        const indPct = 100 - schoolPct;
                        return (
                          <div className="mt-5 space-y-4">
                            <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div className="bg-emerald-500" style={{ width: `${schoolPct}%` }} />
                              <div className="bg-indigo-600" style={{ width: `${indPct}%` }} />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                                <div className="text-xs font-extrabold text-emerald-800">
                                  B2B School Licenses ({schoolPct}%)
                                </div>
                                <div className="mt-1 text-2xl font-extrabold text-emerald-950">
                                  {formatMoney(data.metrics.school_mrr_inr)}/mo
                                </div>
                              </div>
                              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
                                <div className="text-xs font-extrabold text-indigo-800">
                                  B2C Individual Plans ({indPct}%)
                                </div>
                                <div className="mt-1 text-2xl font-extrabold text-indigo-950">
                                  {formatMoney(data.metrics.individual_mrr_inr)}/mo
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="flex flex-wrap items-center justify-around gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
                      <ProgressRing
                        value={
                          data.metrics.total_seat_quota > 0
                            ? Math.round(
                                (data.metrics.active_school_seats / data.metrics.total_seat_quota) *
                                  100
                              )
                            : 0
                        }
                        size={104}
                        strokeWidth={9}
                        colorClass="stroke-emerald-500"
                        sublabel="Seat Usage"
                      />
                      <ProgressRing
                        value={
                          data.metrics.chapters_published + data.metrics.chapters_pending_review > 0
                            ? Math.round(
                                (data.metrics.chapters_published /
                                  (data.metrics.chapters_published +
                                    data.metrics.chapters_pending_review)) *
                                  100
                              )
                            : 0
                        }
                        size={104}
                        strokeWidth={9}
                        colorClass="stroke-indigo-600"
                        sublabel="Published"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 2. TENANT SCHOOLS (ADD / VIEW / EDIT / DELETE) */}
              {section === 'schools' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search schools by name, code, or city..."
                        value={schoolSearch}
                        onChange={(e) => setSchoolSearch(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-xs font-semibold"
                      />
                    </div>
                    <div className="flex gap-1.5">
                      {['all', 'active', 'pilot', 'suspended'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setSchoolStatusFilter(st)}
                          className={`rounded-xl px-3.5 py-2 text-xs font-extrabold capitalize ${
                            schoolStatusFilter === st
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {editingLicenseSchoolId && (
                    <form
                      onSubmit={handleSaveLicense}
                      className="animate-pop-in rounded-3xl border-2 border-indigo-400 bg-indigo-50/70 p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-extrabold text-indigo-950">
                          Update School Contract &amp; Seat Quota (School #{editingLicenseSchoolId})
                        </h3>
                        <button
                          type="button"
                          onClick={() => setEditingLicenseSchoolId(null)}
                          className="text-xs font-bold text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-4">
                        <select
                          value={licenseForm.plan_code}
                          onChange={(e) =>
                            setLicenseForm({ ...licenseForm, plan_code: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                        >
                          <option value="school_starter">School Starter</option>
                          <option value="school_learning_plus">School Learning Plus</option>
                          <option value="school_erp_complete">School ERP Complete</option>
                        </select>
                        <input
                          type="number"
                          min={10}
                          value={licenseForm.seat_quota}
                          onChange={(e) =>
                            setLicenseForm({ ...licenseForm, seat_quota: Number(e.target.value) })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                        />
                        <select
                          value={licenseForm.status}
                          onChange={(e) =>
                            setLicenseForm({ ...licenseForm, status: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                        >
                          <option value="active">Active</option>
                          <option value="pilot">Pilot</option>
                          <option value="suspended">Suspended</option>
                          <option value="expired">Expired</option>
                        </select>
                        <button
                          type="submit"
                          className="btn-tactile rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white"
                        >
                          Save License
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-7">
                      {filteredSchools.map((sc) => {
                        const lic = sc.licenses[0];
                        const pct =
                          lic && lic.seat_quota > 0
                            ? Math.min(100, Math.round((lic.seats_used / lic.seat_quota) * 100))
                            : 0;
                        return (
                          <div
                            key={sc.id}
                            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div className="flex items-center gap-4">
                                <ProgressRing
                                  value={pct}
                                  size={68}
                                  strokeWidth={7}
                                  colorClass="stroke-emerald-500"
                                  sublabel="Seats"
                                />
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] font-bold text-indigo-600">
                                      {sc.code}
                                    </span>
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                        sc.status === 'active'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : sc.status === 'pilot'
                                          ? 'bg-amber-100 text-amber-900'
                                          : 'bg-rose-100 text-rose-800'
                                      }`}
                                    >
                                      {sc.status}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-base font-extrabold text-slate-950">
                                    {sc.name}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {sc.city} • {sc.memberships_count} members
                                  </div>
                                </div>
                              </div>

                              {lic && (
                                <div className="text-right">
                                  <div className="text-xs font-extrabold text-indigo-700">
                                    {lic.plan?.name}
                                  </div>
                                  <div className="text-base font-extrabold text-slate-950">
                                    {formatMoney(lic.contract_amount_inr)}/yr
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {lic.seats_used}/{lic.seat_quota} seats
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* VIEW / EDIT / LICENSE / DELETE ACTION BAR */}
                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                              <button
                                type="button"
                                onClick={() => handleOpenViewSchool(sc.id)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditSchool({ ...sc })}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700 hover:bg-indigo-100"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingLicenseSchoolId(sc.id);
                                  setLicenseForm({
                                    plan_code: lic?.plan?.code || 'school_learning_plus',
                                    seat_quota: lic?.seat_quota || 200,
                                    status: lic?.status || 'active',
                                    extend_months: 12,
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                License
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    label: `Delete School "${sc.name}"?`,
                                    description:
                                      'This permanently deletes this school tenant, its classrooms, memberships, attendance, and licenses.',
                                    onConfirm: async () => {
                                      await apiFetch(`/admin/saas/schools/${sc.id}`, {
                                        method: 'DELETE',
                                      });
                                      notify(`School "${sc.name}" deleted.`);
                                    },
                                  })
                                }
                                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form
                      onSubmit={handleCreateSchool}
                      className="h-fit rounded-3xl border-2 border-indigo-100 bg-white p-6 shadow-xs lg:col-span-5 space-y-3.5"
                    >
                      <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                        <Plus className="h-4 w-4 text-emerald-600" />
                        Add New School Tenant
                      </h3>
                      <input
                        type="text"
                        required
                        placeholder="School Full Name"
                        value={newSchool.name}
                        onChange={(e) => setNewSchool({ ...newSchool, name: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        required
                        placeholder="City"
                        value={newSchool.city}
                        onChange={(e) => setNewSchool({ ...newSchool, city: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <select
                          value={newSchool.plan_code}
                          onChange={(e) =>
                            setNewSchool({ ...newSchool, plan_code: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        >
                          <option value="school_starter">Starter (QAR 25/yr)</option>
                          <option value="school_learning_plus">Learning Plus (QAR 85/yr)</option>
                          <option value="school_erp_complete">ERP Complete (QAR 160/yr)</option>
                        </select>
                        <input
                          type="number"
                          min={10}
                          value={newSchool.seat_quota}
                          onChange={(e) =>
                            setNewSchool({ ...newSchool, seat_quota: Number(e.target.value) })
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        />
                      </div>
                      <div className="rounded-2xl bg-indigo-50 px-4 py-3">
                        <div className="text-[11px] font-bold text-indigo-700">
                          Annual Contract Estimate ({currency.code})
                        </div>
                        <div className="text-xl font-extrabold text-indigo-950">
                          {formatMoney(
                            (PLAN_RATES[newSchool.plan_code] ?? 85) * newSchool.seat_quota
                          )}
                          /yr
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="btn-tactile w-full rounded-2xl bg-emerald-600 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
                      >
                        + Add School &amp; Provision License
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* 3. USERS & RBAC (ADD / VIEW / EDIT / DELETE) */}
              {section === 'users' && (
                <div className="grid gap-6 lg:grid-cols-12 animate-pop-in">
                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-8 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search users by name or email..."
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs"
                        />
                      </div>
                      <select
                        value={userRoleFilter}
                        onChange={(e) => setUserRoleFilter(e.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      >
                        <option value="all">All Roles</option>
                        <option value="platform_admin">Platform Admin</option>
                        <option value="school_admin">School Admin</option>
                        <option value="teacher">Teacher</option>
                        <option value="parent">Parent</option>
                        <option value="student">Student</option>
                      </select>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-400">
                          <tr>
                            <th className="py-2">User</th>
                            <th className="py-2">Role</th>
                            <th className="py-2">Status</th>
                            <th className="py-2 text-right">View / Edit / Delete</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredUsers.map((u) => (
                            <tr key={u.id}>
                              <td className="py-3">
                                <div className="font-extrabold text-slate-900">{u.name}</div>
                                <div className="text-slate-500">{u.email}</div>
                              </td>
                              <td className="py-3">
                                <span className="rounded-lg bg-indigo-50 px-2 py-1 font-mono text-[11px] font-bold text-indigo-700">
                                  {u.role}
                                </span>
                              </td>
                              <td className="py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                    u.is_active
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {u.is_active ? 'ACTIVE' : 'SUSPENDED'}
                                </span>
                              </td>
                              <td className="py-3">
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenViewUser(u.id)}
                                    title="View user details"
                                    className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditUser({ ...u, password: '' })}
                                    title="Edit user"
                                    className="rounded-lg border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-700 hover:bg-indigo-100"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={u.id === user?.id}
                                    onClick={() =>
                                      setConfirmDelete({
                                        label: `Delete User "${u.name}"?`,
                                        description: `Permanently removes ${u.email} and their associated records.`,
                                        onConfirm: async () => {
                                          await apiFetch(`/admin/saas/users/${u.id}`, {
                                            method: 'DELETE',
                                          });
                                          notify(`User "${u.email}" deleted.`);
                                        },
                                      })
                                    }
                                    title="Delete user"
                                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:opacity-35"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <form
                    onSubmit={handleCreateUser}
                    className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <UserCheck className="h-5 w-5 text-indigo-600" />
                      <h3 className="text-base font-extrabold text-slate-900">+ Add New User</h3>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={newUser.name}
                      onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Email Address"
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Phone (optional)"
                      value={newUser.phone}
                      onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <select
                      value={newUser.role}
                      onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                    >
                      <option value="teacher">Teacher / Content Reviewer</option>
                      <option value="school_admin">School Admin</option>
                      <option value="platform_admin">Platform Super-Admin</option>
                      <option value="parent">Parent</option>
                      <option value="student">Student</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Password (min 8 chars)"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                    <button
                      type="submit"
                      className="btn-tactile w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700"
                    >
                      + Create Account
                    </button>
                  </form>
                </div>
              )}

              {/* 4. PLANS & PRICING (ADD / VIEW / EDIT / DELETE) */}
              {section === 'plans' && (
                <div className="grid gap-6 lg:grid-cols-12 animate-pop-in">
                  <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
                    {data.plans.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-indigo-700">
                              {p.audience} • {p.billing_cycle}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                p.is_active
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {p.is_active ? 'LIVE' : 'HIDDEN'}
                            </span>
                          </div>
                          <div className="mt-2 text-lg font-extrabold text-slate-950">{p.name}</div>
                          <div className="font-mono text-[11px] text-slate-400">{p.code}</div>
                          <div className="mt-3 text-2xl font-extrabold text-slate-950">
                            {formatMoney(p.price_inr)}
                            <span className="text-xs font-medium text-slate-500">
                              {p.audience === 'school'
                                ? ` (${formatMoney(p.per_student_annual_inr ?? 0)}/student/yr)`
                                : `/${p.billing_cycle}`}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                          <button
                            type="button"
                            onClick={() => setViewPlan(p)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditPlan({
                                ...p,
                                featuresText: (p.features || []).join('\n'),
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-extrabold text-indigo-700 hover:bg-indigo-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                label: `Delete Plan "${p.name}"?`,
                                description:
                                  'Unused plans are deleted permanently. Plans linked to active subscriptions/licenses are protected.',
                                onConfirm: async () => {
                                  await apiFetch(`/admin/saas/plans/${p.id}`, {
                                    method: 'DELETE',
                                  });
                                  notify(`Plan "${p.name}" deleted.`);
                                },
                              })
                            }
                            className="ml-auto inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleCreatePlan}
                    className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4 space-y-3"
                  >
                    <h3 className="text-base font-extrabold text-slate-900">+ Add New SaaS Plan</h3>
                    <input
                      type="text"
                      required
                      placeholder="Plan Code (e.g. student_quarterly)"
                      value={newPlan.code}
                      onChange={(e) => setNewPlan({ ...newPlan, code: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Plan Name"
                      value={newPlan.name}
                      onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newPlan.audience}
                        onChange={(e) =>
                          setNewPlan({
                            ...newPlan,
                            audience: e.target.value as 'individual' | 'school',
                          })
                        }
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      >
                        <option value="individual">Individual</option>
                        <option value="school">School</option>
                      </select>
                      <select
                        value={newPlan.billing_cycle}
                        onChange={(e) =>
                          setNewPlan({
                            ...newPlan,
                            billing_cycle: e.target.value as 'monthly' | 'annual',
                          })
                        }
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      >
                        <option value="monthly">Monthly</option>
                        <option value="annual">Annual</option>
                      </select>
                    </div>
                    <input
                      type="number"
                      min={0}
                      placeholder="Price (INR)"
                      value={newPlan.price_inr}
                      onChange={(e) =>
                        setNewPlan({ ...newPlan, price_inr: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                    />
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={newPlan.includes_erp}
                        onChange={(e) => setNewPlan({ ...newPlan, includes_erp: e.target.checked })}
                      />
                      Includes School ERP Modules
                    </label>
                    <button
                      type="submit"
                      className="btn-tactile w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-extrabold text-white"
                    >
                      + Publish Plan
                    </button>
                  </form>
                </div>
              )}

              {/* 5. BILLING & PAYMENTS LEDGER */}
              {section === 'billing' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="text-base font-extrabold text-slate-900">
                      Individual Subscriptions ({data.subscriptions.length})
                    </h2>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-400">
                          <tr>
                            <th className="py-2">Student</th>
                            <th className="py-2">Payer</th>
                            <th className="py-2">Plan</th>
                            <th className="py-2">Status</th>
                            <th className="py-2">Expires</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.subscriptions.map((s) => (
                            <tr key={s.id}>
                              <td className="py-3 font-bold text-slate-900">
                                {s.student?.name} ({s.student?.grade_level})
                              </td>
                              <td className="py-3 text-slate-600">{s.payer?.email}</td>
                              <td className="py-3 font-bold text-indigo-700">
                                {s.plan?.name} ({formatMoney(s.plan?.price_inr ?? 0)})
                              </td>
                              <td className="py-3">
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-800">
                                  {s.status}
                                </span>
                              </td>
                              <td className="py-3 font-mono text-slate-500">
                                {s.ends_at.slice(0, 10)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-extrabold text-slate-900">Payment Ledger</h2>
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                        Total Collected: {formatMoney(data.metrics.payments_collected_inr)}
                      </span>
                    </div>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-400">
                          <tr>
                            <th className="py-2">Receipt</th>
                            <th className="py-2">Customer</th>
                            <th className="py-2">Razorpay Order</th>
                            <th className="py-2">Amount</th>
                            <th className="py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.payments.map((pay) => (
                            <tr key={pay.id}>
                              <td className="py-3 font-mono font-bold text-slate-800">
                                {pay.receipt_no}
                              </td>
                              <td className="py-3 text-slate-700">{pay.user?.email}</td>
                              <td className="py-3 font-mono text-slate-400">
                                {pay.razorpay_order_id || '—'}
                              </td>
                              <td className="py-3 font-extrabold text-slate-950">
                                {formatMoney(pay.amount_inr)}
                              </td>
                              <td className="py-3">
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-800">
                                  {pay.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 6. BOARDS, PUBLISHERS & TEXTBOOKS (FULL ADD / VIEW / EDIT / DELETE) */}
              {section === 'catalog' && (
                <div className="space-y-6 animate-pop-in">
                  <div className="grid gap-5 md:grid-cols-3">
                    {/* Boards */}
                    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Education Boards ({data.boards.length})
                      </h3>
                      <div className="space-y-2">
                        {data.boards.map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between rounded-xl bg-indigo-50/70 px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="font-extrabold text-indigo-950">{b.name}</div>
                              <div className="font-mono text-[10px] text-indigo-600">
                                {b.code} • {b.textbooks_count} books
                              </div>
                            </div>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => setEditBoard({ ...b })}
                                className="rounded-lg bg-white p-1.5 text-indigo-700 shadow-xs"
                                title="Edit board"
                              >
                                <Edit3 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    label: `Delete Board "${b.name}"?`,
                                    description: 'Deleting a board removes textbooks linked to it.',
                                    onConfirm: async () => {
                                      await apiFetch(`/admin/saas/boards/${b.id}`, {
                                        method: 'DELETE',
                                      });
                                      notify(`Board "${b.name}" deleted.`);
                                    },
                                  })
                                }
                                className="rounded-lg bg-white p-1.5 text-rose-600 shadow-xs"
                                title="Delete board"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleCreateBoard} className="space-y-2 border-t pt-3">
                        <input
                          type="text"
                          required
                          placeholder="Add Board (e.g. ICSE)"
                          value={newBoard.name}
                          onChange={(e) => setNewBoard({ ...newBoard, name: e.target.value })}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Code (e.g. ICSE_CISCE)"
                          value={newBoard.code}
                          onChange={(e) => setNewBoard({ ...newBoard, code: e.target.value })}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                        />
                        <button
                          type="submit"
                          className="btn-tactile w-full rounded-xl bg-slate-900 py-2 text-xs font-extrabold text-white"
                        >
                          + Add Board
                        </button>
                      </form>
                    </div>

                    {/* Publishers */}
                    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Publishers ({data.publishers.length})
                      </h3>
                      <div className="space-y-2">
                        {data.publishers.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="font-extrabold text-emerald-950">{p.name}</div>
                              <div className="text-[10px] text-emerald-700">
                                {p.license_type} • {p.textbooks_count} books
                              </div>
                            </div>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => setEditPublisher({ ...p })}
                                className="rounded-lg bg-white p-1.5 text-emerald-700 shadow-xs"
                                title="Edit publisher"
                              >
                                <Edit3 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    label: `Delete Publisher "${p.name}"?`,
                                    description:
                                      'Deleting a publisher removes textbooks associated with it.',
                                    onConfirm: async () => {
                                      await apiFetch(`/admin/saas/publishers/${p.id}`, {
                                        method: 'DELETE',
                                      });
                                      notify(`Publisher "${p.name}" deleted.`);
                                    },
                                  })
                                }
                                className="rounded-lg bg-white p-1.5 text-rose-600 shadow-xs"
                                title="Delete publisher"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleCreatePublisher} className="space-y-2 border-t pt-3">
                        <input
                          type="text"
                          required
                          placeholder="Add Publisher"
                          value={newPublisher.name}
                          onChange={(e) =>
                            setNewPublisher({ ...newPublisher, name: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            placeholder="Code"
                            value={newPublisher.code}
                            onChange={(e) =>
                              setNewPublisher({ ...newPublisher, code: e.target.value })
                            }
                            className="rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                          />
                          <select
                            value={newPublisher.license_type}
                            onChange={(e) =>
                              setNewPublisher({ ...newPublisher, license_type: e.target.value })
                            }
                            className="rounded-xl border border-slate-300 px-2 py-2 text-xs font-bold"
                          >
                            <option value="open_licensed">Open Licensed</option>
                            <option value="publisher_licensed">Publisher Licensed</option>
                            <option value="original">Original</option>
                            <option value="school_provided">School Provided</option>
                          </select>
                        </div>
                        <button
                          type="submit"
                          className="btn-tactile w-full rounded-xl bg-slate-900 py-2 text-xs font-extrabold text-white"
                        >
                          + Add Publisher
                        </button>
                      </form>
                    </div>

                    {/* Add Textbook */}
                    <form
                      onSubmit={handleCreateTextbook}
                      className="rounded-3xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs space-y-2.5"
                    >
                      <h3 className="text-sm font-extrabold text-indigo-950">
                        + Add New Textbook
                      </h3>
                      <input
                        type="text"
                        required
                        placeholder="Textbook Title"
                        value={newTextbook.title}
                        onChange={(e) => setNewTextbook({ ...newTextbook, title: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={newTextbook.board_id}
                          onChange={(e) =>
                            setNewTextbook({ ...newTextbook, board_id: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold"
                        >
                          {data.boards.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={newTextbook.publisher_id}
                          onChange={(e) =>
                            setNewTextbook({ ...newTextbook, publisher_id: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold"
                        >
                          {data.publishers.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Class (e.g. Class 5)"
                          value={newTextbook.grade_level}
                          onChange={(e) =>
                            setNewTextbook({ ...newTextbook, grade_level: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Subject"
                          value={newTextbook.subject}
                          onChange={(e) =>
                            setNewTextbook({ ...newTextbook, subject: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="btn-tactile w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-extrabold text-white"
                      >
                        + Create Textbook (v1.0.0)
                      </button>
                    </form>
                  </div>

                  {/* Textbooks CRUD Grid */}
                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h3 className="text-base font-extrabold text-slate-900">
                      Curriculum Textbook Catalog ({data.textbooks.length})
                    </h3>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {data.textbooks.map((tb) => (
                        <div
                          key={tb.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                        >
                          <div>
                            <div className="text-[11px] font-extrabold text-indigo-600">
                              {tb.board?.name} • {tb.grade_level} • {tb.subject}
                            </div>
                            <div className="mt-1 text-sm font-extrabold text-slate-950">
                              {tb.title}
                            </div>
                            <div className="mt-1 text-[11px] text-slate-500">
                              Publisher: {tb.publisher?.name} ({tb.publisher?.license_type}) •{' '}
                              {tb.versions.length} version(s)
                            </div>
                          </div>
                          <div className="mt-3 flex items-center gap-2 border-t border-slate-200/70 pt-3">
                            <button
                              type="button"
                              onClick={() => setViewTextbook(tb)}
                              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-slate-700 shadow-xs"
                            >
                              <Eye className="h-3 w-3" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditTextbook({ ...tb })}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-extrabold text-indigo-700"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  label: `Delete Textbook "${tb.title}"?`,
                                  description:
                                    'This deletes all versions, chapters, paragraphs, and questions under this textbook.',
                                  onConfirm: async () => {
                                    await apiFetch(`/admin/saas/textbooks/${tb.id}`, {
                                      method: 'DELETE',
                                    });
                                    notify(`Textbook "${tb.title}" deleted.`);
                                  },
                                })
                              }
                              className="ml-auto inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-700"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 7. AI CONTENT STUDIO & CHAPTERS (ADD / VIEW / EDIT / PUBLISH / DELETE) */}
              {section === 'ai_studio' && (
                <div className="space-y-5 animate-pop-in">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAiTab('generate')}
                      className={`btn-tactile rounded-2xl px-4 py-2.5 text-xs font-extrabold ${
                        aiTab === 'generate'
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      ✨ 1. AI Chapter Generator
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiTab('review')}
                      className={`btn-tactile rounded-2xl px-4 py-2.5 text-xs font-extrabold ${
                        aiTab === 'review'
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      ✅ 2. Chapters &amp; Teacher Review ({pendingReviewCount} pending)
                    </button>
                  </div>

                  {aiTab === 'generate' ? (
                    <form
                      onSubmit={handleRunAiJob}
                      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
                    >
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_PRESETS.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() =>
                              setAiForm((prev) => ({
                                ...prev,
                                chapter_title: p.title,
                                raw_source_text: p.text,
                              }))
                            }
                            className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-800 hover:bg-indigo-100"
                          >
                            ✨ {p.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <select
                          value={aiForm.textbook_version_id}
                          onChange={(e) =>
                            setAiForm({ ...aiForm, textbook_version_id: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        >
                          {allVersions.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          placeholder="Chapter Title"
                          value={aiForm.chapter_title}
                          onChange={(e) => setAiForm({ ...aiForm, chapter_title: e.target.value })}
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold"
                        />
                        <select
                          value={aiForm.target_language}
                          onChange={(e) =>
                            setAiForm({ ...aiForm, target_language: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        >
                          <option value="ar">Primary Translation: Arabic (العربية)</option>
                          <option value="ml">Primary Translation: Malayalam (മലയാളം)</option>
                          <option value="hi">Primary Translation: Hindi (हिन्दी)</option>
                          <option value="en">English Only</option>
                        </select>
                        <select
                          value={aiForm.provider}
                          onChange={(e) => setAiForm({ ...aiForm, provider: e.target.value })}
                          className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-bold"
                        >
                          <option value="demo">Built-in Structured Engine (Instant)</option>
                          <option value="gemini">Live Gemini Vision + LLM API</option>
                        </select>
                      </div>

                      {/* Input Source Type Selector Pills (PDF, Images, Text) */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                          Allowed Input Modes:
                        </span>
                        {(
                          [
                            { id: 'all', label: 'All (PDF + Image + Text)' },
                            { id: 'pdf', label: '📄 PDF Chapter' },
                            { id: 'image', label: '🖼️ Page Images (JPG, PNG, WEBP, GIF)' },
                            { id: 'text', label: '📝 Text / .TXT / .MD' },
                          ] as const
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setAiSourceMode(mode.id)}
                            className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                              aiSourceMode === mode.id
                                ? 'bg-slate-900 text-white shadow-xs'
                                : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>

                      {/* Multi-Format Chapter Upload Dropzone (PDF, Images, Text files) */}
                      {aiSourceMode !== 'text' && (
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingFiles(true);
                          }}
                          onDragLeave={() => setIsDraggingFiles(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setIsDraggingFiles(false);
                            if (e.dataTransfer.files?.length) {
                              addChapterFiles(e.dataTransfer.files);
                            }
                          }}
                          className={`rounded-2xl border-2 border-dashed p-5 transition ${
                            isDraggingFiles
                              ? 'border-indigo-600 bg-indigo-100/70'
                              : 'border-indigo-300 bg-indigo-50/40'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
                                {aiSourceMode === 'image' ? (
                                  <ImageIcon className="h-6 w-6" />
                                ) : (
                                  <UploadCloud className="h-6 w-6" />
                                )}
                              </div>
                              <div>
                                <div className="text-sm font-extrabold text-slate-900">
                                  {aiSourceMode === 'pdf'
                                    ? 'Upload Chapterwise Textbook PDF'
                                    : aiSourceMode === 'image'
                                      ? 'Upload Textbook Page Photos / Scans (JPG, PNG, WEBP, GIF, BMP)'
                                      : 'Drag & Drop PDF, Textbook Page Images (JPG, PNG, WEBP, GIF), or Text (.TXT/.MD)'}
                                </div>
                                <div className="text-xs text-slate-500">
                                  Supports up to 10 files (max 20 MB each) • AI auto-generates Cover
                                  Page Art, Word Meanings (EN/AR/ML/HI), Notes, Audio &amp; Cartoon
                                  Video!
                                </div>
                              </div>
                            </div>
                            <label className="btn-tactile cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800">
                              {uploadFiles.length > 0 ? '+ Add More Files' : 'Choose Files'}
                              <input
                                type="file"
                                multiple
                                accept={
                                  aiSourceMode === 'pdf'
                                    ? '.pdf,application/pdf'
                                    : aiSourceMode === 'image'
                                      ? '.jpg,.jpeg,.png,.webp,.gif,.bmp,image/*'
                                      : '.pdf,.jpg,.jpeg,.png,.webp,.gif,.bmp,.txt,.md,.csv,.rtf,application/pdf,image/*,text/plain'
                                }
                                className="sr-only"
                                onChange={(e) => {
                                  if (e.target.files?.length) {
                                    addChapterFiles(e.target.files);
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>
                          </div>

                          {uploadFiles.length > 0 && (
                            <div className="mt-4 space-y-2">
                              <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                                <span>{uploadFiles.length} file(s) ready for AI Studio</span>
                                <button
                                  type="button"
                                  onClick={clearAllUploadFiles}
                                  className="text-rose-600 hover:underline"
                                >
                                  Clear All
                                </button>
                              </div>
                              <div className="grid gap-2 sm:grid-cols-2">
                                {uploadFiles.map((item, idx) => (
                                  <div
                                    key={`${item.file.name}-${idx}`}
                                    className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-2.5 shadow-xs"
                                  >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      {item.previewUrl ? (
                                        <img
                                          src={item.previewUrl}
                                          alt={item.file.name}
                                          className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 object-cover"
                                        />
                                      ) : (
                                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                                          <FileText className="h-5 w-5" />
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <div className="truncate text-xs font-extrabold text-slate-900">
                                          {item.file.name}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                          <span className="rounded bg-slate-100 px-1.5 py-0.5 uppercase text-indigo-700">
                                            {item.kind}
                                          </span>
                                          <span>
                                            {Math.max(1, Math.round(item.file.size / 1024))} KB
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => removeUploadFile(idx)}
                                      className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                                      aria-label="Remove file"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-600">
                          <span>
                            📝 Chapter Text Input{' '}
                            {uploadFiles.length > 0
                              ? '(Optional — adds extra context or OCR notes alongside uploaded files)'
                              : '(Paste chapter text or upload a .TXT / .MD file)'}
                          </span>
                          {aiSourceMode === 'text' && (
                            <label className="cursor-pointer rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-extrabold text-indigo-700 hover:bg-indigo-100">
                              Load from .TXT / .MD file
                              <input
                                type="file"
                                accept=".txt,.md,.csv,.rtf,text/plain"
                                className="sr-only"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  const text = await f.text();
                                  setAiForm((prev) => ({
                                    ...prev,
                                    chapter_title:
                                      prev.chapter_title ||
                                      f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
                                    raw_source_text: text,
                                  }));
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                        </div>
                        <textarea
                          rows={5}
                          required={uploadFiles.length === 0}
                          placeholder={
                            uploadFiles.length > 0
                              ? 'Optional: paste extra chapter notes or exact paragraphs to merge with your uploaded PDF/images...'
                              : 'Paste textbook chapter text directly here (supports multiple paragraphs)...'
                          }
                          value={aiForm.raw_source_text}
                          onChange={(e) => setAiForm({ ...aiForm, raw_source_text: e.target.value })}
                          className="w-full rounded-2xl border-2 border-slate-200 p-4 text-sm"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={generating}
                        className="btn-tactile inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-md hover:opacity-95 disabled:opacity-60"
                      >
                        <Sparkles className="h-4 w-4" />
                        {generating
                          ? 'Processing PDF/Images/Text & Generating Cover, Meanings, Notes, Audio & Cartoon Video...'
                          : 'Generate Full AI Chapter Bundle'}
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-4">
                      {editingSpan && (
                        <form
                          onSubmit={handleSaveSpan}
                          className="rounded-3xl border-2 border-indigo-400 bg-indigo-50 p-5 space-y-3"
                        >
                          <div className="flex justify-between">
                            <span className="text-sm font-extrabold text-indigo-950">
                              Refining Word &ldquo;{editingSpan.surface_word}&rdquo;
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingSpan(null)}
                              className="text-xs font-bold"
                            >
                              Cancel
                            </button>
                          </div>
                          <div className="grid gap-2.5 sm:grid-cols-4">
                            <input
                              type="text"
                              value={spanDraft.ipa_phonetic}
                              onChange={(e) =>
                                setSpanDraft({ ...spanDraft, ipa_phonetic: e.target.value })
                              }
                              placeholder="IPA"
                              className="rounded-xl border bg-white px-3 py-2 font-mono text-xs"
                            />
                            <input
                              type="text"
                              required
                              value={spanDraft.meaning_en}
                              onChange={(e) =>
                                setSpanDraft({ ...spanDraft, meaning_en: e.target.value })
                              }
                              placeholder="English Meaning"
                              className="rounded-xl border bg-white px-3 py-2 text-xs"
                            />
                            <input
                              type="text"
                              value={spanDraft.ml}
                              onChange={(e) => setSpanDraft({ ...spanDraft, ml: e.target.value })}
                              placeholder="Malayalam"
                              className="rounded-xl border bg-white px-3 py-2 text-xs font-bold"
                            />
                            <input
                              type="text"
                              value={spanDraft.hi}
                              onChange={(e) => setSpanDraft({ ...spanDraft, hi: e.target.value })}
                              placeholder="Hindi"
                              className="rounded-xl border bg-white px-3 py-2 text-xs font-bold"
                            />
                          </div>
                          <button
                            type="submit"
                            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white"
                          >
                            Save Word Correction
                          </button>
                        </form>
                      )}

                      {chapters.map((ch) => (
                        <div
                          key={ch.id}
                          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div className="flex items-center gap-4">
                              {ch.cover_image_url && (
                                <img
                                  src={apiAssetUrl(ch.cover_image_url) || ''}
                                  alt={ch.title}
                                  className="h-16 w-28 rounded-xl border border-slate-200 object-cover shadow-xs"
                                />
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded-full px-3 py-0.5 text-[10px] font-extrabold uppercase ${
                                      ch.review_status === 'published'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-900'
                                    }`}
                                  >
                                    {ch.review_status}
                                  </span>
                                  {ch.cover_image_url && (
                                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                      Cover Art ✓
                                    </span>
                                  )}
                                  {(ch.cartoon_video_scenes?.length ?? 0) > 0 && (
                                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                      🎬 {ch.cartoon_video_scenes?.length} Cartoon Scenes
                                    </span>
                                  )}
                                  {ch.audio_lesson && (
                                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                      🎧 {ch.audio_lesson.tracks.length} Audio Tracks
                                    </span>
                                  )}
                                  {ch.revision_notes && (
                                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                      📝 Study Notes
                                    </span>
                                  )}
                                </div>
                                <h3 className="mt-1 text-lg font-extrabold text-slate-950">
                                  {ch.title}
                                </h3>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setViewChapter(ch)}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-700"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditChapter({ ...ch })}
                                className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              {ch.review_status !== 'published' && (
                                <button
                                  type="button"
                                  onClick={() => handlePublishChapter(ch.id)}
                                  className="btn-tactile inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white"
                                >
                                  <Rocket className="h-3.5 w-3.5" />
                                  Publish
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    label: `Delete Chapter "${ch.title}"?`,
                                    description:
                                      'Permanently deletes this chapter, its paragraphs, word spans, and quiz questions.',
                                    onConfirm: async () => {
                                      await apiFetch(`/admin/saas/chapters/${ch.id}`, {
                                        method: 'DELETE',
                                      });
                                      notify(`Chapter "${ch.title}" deleted.`);
                                    },
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          </div>

                          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {ch.paragraphs.flatMap((p) =>
                              p.word_spans.slice(0, 6).map((ws) => (
                                <div
                                  key={ws.id}
                                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-sm font-extrabold text-slate-950">
                                      {ws.surface_word}
                                    </span>
                                    <div className="flex gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSpeakingSpanId(ws.id);
                                          speakText(ws.surface_word, 0.9);
                                          setTimeout(() => setSpeakingSpanId(null), 900);
                                        }}
                                        className="rounded-lg bg-white p-1.5 text-indigo-600 shadow-xs"
                                      >
                                        {speakingSpanId === ws.id ? (
                                          <SoundWave active color="bg-indigo-600" />
                                        ) : (
                                          <Volume2 className="h-3.5 w-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSpan(ws);
                                          setSpanDraft({
                                            ipa_phonetic: ws.ipa_phonetic || '',
                                            meaning_en: ws.meaning_en,
                                            ml: ws.translations?.ml || '',
                                            hi: ws.translations?.hi || '',
                                            simple_example: ws.simple_example || '',
                                          });
                                        }}
                                        className="rounded-lg bg-white p-1.5 text-slate-600 shadow-xs"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="mt-1 text-xs font-extrabold text-emerald-700">
                                    {ws.translations?.ml}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-slate-600">
                                    {ws.meaning_en}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 8. SECURITY & AUDIT LOGS */}
              {section === 'audit' && (
                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 animate-pop-in">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Security &amp; Governance Audit Trail
                      </h2>
                      <p className="text-xs text-slate-500">
                        Every Add, Edit, Delete, role update, and content approval is recorded here.
                      </p>
                    </div>
                    <input
                      type="text"
                      placeholder="Filter action (e.g. school, user, deleted)..."
                      value={auditFilter}
                      onChange={(e) => setAuditFilter(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
                    />
                  </div>

                  <div className="divide-y divide-slate-100">
                    {filteredAudits.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                      >
                        <div>
                          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono font-bold text-indigo-700">
                            {log.action}
                          </span>
                          <span className="ml-2.5 font-semibold text-slate-800">
                            {log.actor?.name || 'System'}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {new Date(log.created_at).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ==================== MODALS: VIEW / EDIT / DELETE ==================== */}

      {/* DELETE CONFIRMATION MODAL */}
      <AdminModal
        open={!!confirmDelete}
        title={confirmDelete?.label || 'Confirm Delete'}
        subtitle="This action is logged in the SaaS Security Audit Trail."
        onClose={() => setConfirmDelete(null)}
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-slate-600">{confirmDelete?.description}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmDelete(null)}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={executeDelete}
            className="btn-tactile rounded-xl bg-rose-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Confirm Delete'}
          </button>
        </div>
      </AdminModal>

      {/* VIEW SCHOOL MODAL */}
      <AdminModal
        open={!!viewSchoolDetail}
        title={String(viewSchoolDetail?.name ?? 'School Details')}
        subtitle={`Code: ${String(viewSchoolDetail?.code ?? '')} • Status: ${String(viewSchoolDetail?.status ?? '').toUpperCase()}`}
        onClose={() => setViewSchoolDetail(null)}
      >
        {viewSchoolDetail && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-slate-50 p-3.5">
                <div className="text-[10px] font-bold uppercase text-slate-400">Location &amp; Board</div>
                <div className="mt-1 font-bold text-slate-900">
                  {String(viewSchoolDetail.city ?? '—')}, {String(viewSchoolDetail.state ?? '—')}
                </div>
                <div className="text-slate-600">Board: {String(viewSchoolDetail.board_default ?? '—')}</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5">
                <div className="text-[10px] font-bold uppercase text-slate-400">Contact &amp; Year</div>
                <div className="mt-1 font-bold text-slate-900">
                  {String(viewSchoolDetail.email ?? 'No email')} • {String(viewSchoolDetail.phone ?? 'No phone')}
                </div>
                <div className="text-slate-600">Academic Year: {String(viewSchoolDetail.academic_year ?? '—')}</div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <div className="font-extrabold text-slate-900">Classrooms</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {((viewSchoolDetail.classrooms as Array<{ id: number; name: string; enrollments_count: number }>) || []).map((c) => (
                  <span key={c.id} className="rounded-lg bg-indigo-50 px-2.5 py-1 font-bold text-indigo-800">
                    {c.name} ({c.enrollments_count} students)
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </AdminModal>

      {/* EDIT SCHOOL MODAL */}
      <AdminModal
        open={!!editSchool}
        title="Edit School Tenant"
        subtitle="Update school details, verification status, or academic configuration."
        onClose={() => setEditSchool(null)}
      >
        {editSchool && (
          <form onSubmit={handleSaveEditSchool} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-slate-600">School Name</label>
                <input
                  type="text"
                  required
                  value={editSchool.name}
                  onChange={(e) => setEditSchool({ ...editSchool, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">School Code</label>
                <input
                  type="text"
                  required
                  value={editSchool.code}
                  onChange={(e) => setEditSchool({ ...editSchool, code: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">City</label>
                <input
                  type="text"
                  value={editSchool.city}
                  onChange={(e) => setEditSchool({ ...editSchool, city: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Status</label>
                <select
                  value={editSchool.status}
                  onChange={(e) => setEditSchool({ ...editSchool, status: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                >
                  <option value="active">Active</option>
                  <option value="pilot">Pilot</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">Email</label>
                <input
                  type="email"
                  value={editSchool.email || ''}
                  onChange={(e) => setEditSchool({ ...editSchool, email: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Phone</label>
                <input
                  type="text"
                  value={editSchool.phone || ''}
                  onChange={(e) => setEditSchool({ ...editSchool, phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setEditSchool(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-5 py-2 font-extrabold text-white"
              >
                Save School Changes
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      {/* VIEW USER MODAL */}
      <AdminModal
        open={!!viewUserDetail}
        title={String(viewUserDetail?.name ?? 'User Profile')}
        subtitle={`${String(viewUserDetail?.email ?? '')} • Role: ${String(viewUserDetail?.role ?? '')}`}
        onClose={() => setViewUserDetail(null)}
      >
        {viewUserDetail && (
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-3.5">
                <div className="text-[10px] font-bold uppercase text-slate-400">Grade &amp; Lang</div>
                <div className="mt-1 font-extrabold text-slate-900">
                  {String(viewUserDetail.grade_level ?? 'N/A')} • {String(viewUserDetail.preferred_language ?? 'ml')}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5">
                <div className="text-[10px] font-bold uppercase text-slate-400">Chapters Started</div>
                <div className="mt-1 text-lg font-extrabold text-indigo-700">
                  {String(viewUserDetail.chapter_progress_count ?? 0)}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5">
                <div className="text-[10px] font-bold uppercase text-slate-400">Saved Words</div>
                <div className="mt-1 text-lg font-extrabold text-emerald-700">
                  {String(viewUserDetail.vocabulary_entries_count ?? 0)}
                </div>
              </div>
            </div>
          </div>
        )}
      </AdminModal>

      {/* EDIT USER MODAL */}
      <AdminModal
        open={!!editUser}
        title="Edit Platform User"
        subtitle="Update identity, RBAC role, account status, or reset password."
        onClose={() => setEditUser(null)}
      >
        {editUser && (
          <form onSubmit={handleSaveEditUser} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-slate-600">Full Name</label>
                <input
                  type="text"
                  required
                  value={editUser.name}
                  onChange={(e) => setEditUser({ ...editUser, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Email</label>
                <input
                  type="email"
                  required
                  value={editUser.email}
                  onChange={(e) => setEditUser({ ...editUser, email: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Role</label>
                <select
                  value={editUser.role}
                  onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                >
                  <option value="platform_admin">platform_admin</option>
                  <option value="school_admin">school_admin</option>
                  <option value="teacher">teacher</option>
                  <option value="parent">parent</option>
                  <option value="student">student</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">Grade Level</label>
                <input
                  type="text"
                  value={editUser.grade_level || ''}
                  onChange={(e) => setEditUser({ ...editUser, grade_level: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">New Password (leave blank to keep)</label>
                <input
                  type="password"
                  value={editUser.password || ''}
                  onChange={(e) => setEditUser({ ...editUser, password: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex items-center pt-5">
                <label className="flex items-center gap-2 font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={editUser.is_active}
                    onChange={(e) => setEditUser({ ...editUser, is_active: e.target.checked })}
                  />
                  Account Active
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-5 py-2 font-extrabold text-white"
              >
                Save User Changes
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      {/* VIEW PLAN MODAL */}
      <AdminModal
        open={!!viewPlan}
        title={viewPlan?.name || 'Plan Details'}
        subtitle={`${viewPlan?.audience?.toUpperCase()} • ${viewPlan?.billing_cycle?.toUpperCase()} • Code: ${viewPlan?.code}`}
        onClose={() => setViewPlan(null)}
      >
        {viewPlan && (
          <div className="space-y-4 text-xs">
            <div className="text-3xl font-extrabold text-slate-950">
              ₹{viewPlan.price_inr.toLocaleString('en-IN')}{' '}
              <span className="text-xs font-medium text-slate-500">
                ({viewPlan.includes_erp ? 'Includes School ERP' : 'Learning Access'})
              </span>
            </div>
            <ul className="space-y-2">
              {(viewPlan.features || []).map((f, i) => (
                <li key={i} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        )}
      </AdminModal>

      {/* EDIT PLAN MODAL */}
      <AdminModal
        open={!!editPlan}
        title="Edit SaaS Pricing Plan"
        onClose={() => setEditPlan(null)}
      >
        {editPlan && (
          <form onSubmit={handleSaveEditPlan} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="font-bold text-slate-600">Plan Name</label>
                <input
                  type="text"
                  required
                  value={editPlan.name}
                  onChange={(e) => setEditPlan({ ...editPlan, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Price (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={editPlan.price_inr}
                  onChange={(e) => setEditPlan({ ...editPlan, price_inr: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Per-Student Annual INR (School plans)</label>
                <input
                  type="number"
                  min={0}
                  value={editPlan.per_student_annual_inr ?? 0}
                  onChange={(e) =>
                    setEditPlan({ ...editPlan, per_student_annual_inr: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex items-center gap-4 pt-5">
                <label className="flex items-center gap-1.5 font-bold">
                  <input
                    type="checkbox"
                    checked={editPlan.is_active}
                    onChange={(e) => setEditPlan({ ...editPlan, is_active: e.target.checked })}
                  />
                  Active
                </label>
                <label className="flex items-center gap-1.5 font-bold">
                  <input
                    type="checkbox"
                    checked={editPlan.includes_erp}
                    onChange={(e) => setEditPlan({ ...editPlan, includes_erp: e.target.checked })}
                  />
                  Includes ERP
                </label>
              </div>
            </div>
            <div>
              <label className="font-bold text-slate-600">Features (one per line)</label>
              <textarea
                rows={4}
                value={editPlan.featuresText}
                onChange={(e) => setEditPlan({ ...editPlan, featuresText: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditPlan(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-5 py-2 font-extrabold text-white"
              >
                Save Plan
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      {/* EDIT BOARD MODAL */}
      <AdminModal open={!!editBoard} title="Edit Education Board" onClose={() => setEditBoard(null)} maxWidthClass="max-w-md">
        {editBoard && (
          <form onSubmit={handleSaveEditBoard} className="space-y-3 text-xs">
            <input
              type="text"
              required
              value={editBoard.name}
              onChange={(e) => setEditBoard({ ...editBoard, name: e.target.value })}
              placeholder="Board Name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              type="text"
              required
              value={editBoard.code}
              onChange={(e) => setEditBoard({ ...editBoard, code: e.target.value })}
              placeholder="Board Code"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
            <input
              type="text"
              value={editBoard.region}
              onChange={(e) => setEditBoard({ ...editBoard, region: e.target.value })}
              placeholder="Region"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditBoard(null)} className="rounded-xl border px-4 py-2 font-bold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2 font-extrabold text-white">
                Save Board
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      {/* EDIT PUBLISHER MODAL */}
      <AdminModal open={!!editPublisher} title="Edit Publisher" onClose={() => setEditPublisher(null)} maxWidthClass="max-w-md">
        {editPublisher && (
          <form onSubmit={handleSaveEditPublisher} className="space-y-3 text-xs">
            <input
              type="text"
              required
              value={editPublisher.name}
              onChange={(e) => setEditPublisher({ ...editPublisher, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              type="text"
              required
              value={editPublisher.code}
              onChange={(e) => setEditPublisher({ ...editPublisher, code: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
            <select
              value={editPublisher.license_type}
              onChange={(e) => setEditPublisher({ ...editPublisher, license_type: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
            >
              <option value="open_licensed">open_licensed</option>
              <option value="publisher_licensed">publisher_licensed</option>
              <option value="original">original</option>
              <option value="school_provided">school_provided</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditPublisher(null)} className="rounded-xl border px-4 py-2 font-bold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2 font-extrabold text-white">
                Save Publisher
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      {/* VIEW TEXTBOOK MODAL */}
      <AdminModal open={!!viewTextbook} title={viewTextbook?.title || 'Textbook Details'} onClose={() => setViewTextbook(null)}>
        {viewTextbook && (
          <div className="space-y-3 text-xs">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="font-extrabold text-indigo-700">
                {viewTextbook.board?.name} • {viewTextbook.grade_level} ({viewTextbook.grade_band}) • {viewTextbook.subject}
              </div>
              <div className="mt-1 text-slate-600">
                Publisher: {viewTextbook.publisher?.name} ({viewTextbook.publisher?.license_type})
              </div>
            </div>
            <div>
              <div className="font-extrabold text-slate-800">Versions ({viewTextbook.versions.length})</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {viewTextbook.versions.map((v) => (
                  <span key={v.id} className="rounded-lg bg-indigo-50 px-3 py-1 font-mono font-bold text-indigo-800">
                    v{v.version_number} ({v.status})
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </AdminModal>

      {/* EDIT TEXTBOOK MODAL */}
      <AdminModal open={!!editTextbook} title="Edit Textbook" onClose={() => setEditTextbook(null)}>
        {editTextbook && data && (
          <form onSubmit={handleSaveEditTextbook} className="space-y-3 text-xs">
            <input
              type="text"
              required
              value={editTextbook.title}
              onChange={(e) => setEditTextbook({ ...editTextbook, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={editTextbook.board_id}
                onChange={(e) => setEditTextbook({ ...editTextbook, board_id: Number(e.target.value) })}
                className="rounded-xl border border-slate-300 px-3 py-2 font-bold"
              >
                {data.boards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                value={editTextbook.publisher_id}
                onChange={(e) =>
                  setEditTextbook({ ...editTextbook, publisher_id: Number(e.target.value) })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 font-bold"
              >
                {data.publishers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={editTextbook.grade_level}
                onChange={(e) => setEditTextbook({ ...editTextbook, grade_level: e.target.value })}
                placeholder="Class"
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                required
                value={editTextbook.subject}
                onChange={(e) => setEditTextbook({ ...editTextbook, subject: e.target.value })}
                placeholder="Subject"
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditTextbook(null)} className="rounded-xl border px-4 py-2 font-bold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2 font-extrabold text-white">
                Save Textbook
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      {/* VIEW CHAPTER MODAL (WITH AI COVER, CARTOON VIDEO & NOTES PREVIEW) */}
      <AdminModal
        open={!!viewChapter}
        title={viewChapter?.title || 'Chapter Preview'}
        subtitle={`Status: ${viewChapter?.review_status?.toUpperCase()} • ${viewChapter?.paragraphs.length ?? 0} Paragraphs • ${viewChapter?.cartoon_video_scenes?.length ?? 0} Cartoon Scenes`}
        onClose={() => setViewChapter(null)}
        maxWidthClass="max-w-4xl"
      >
        {viewChapter && (
          <div className="space-y-5 text-xs">
            {viewChapter.cover_image_url && (
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <img
                  src={apiAssetUrl(viewChapter.cover_image_url) || ''}
                  alt={viewChapter.title}
                  className="h-48 w-full object-cover"
                />
              </div>
            )}
            {viewChapter.source_pdf_path && (
              <div className="space-y-2">
                {/\.(jpg|jpeg|png|webp|gif|bmp|avif)$/i.test(viewChapter.source_pdf_path) && (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
                    <div className="mb-1.5 text-[11px] font-extrabold text-slate-600">
                      🖼️ Uploaded Textbook Page Source Image
                    </div>
                    <img
                      src={apiAssetUrl(viewChapter.source_pdf_path) || ''}
                      alt="Uploaded textbook page source"
                      className="max-h-56 rounded-xl object-contain"
                    />
                  </div>
                )}
                <a
                  href={apiAssetUrl(viewChapter.source_pdf_path) || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 font-extrabold text-indigo-700 hover:bg-indigo-100"
                >
                  {/\.(jpg|jpeg|png|webp|gif|bmp|avif)$/i.test(viewChapter.source_pdf_path)
                    ? '🖼️ Open Original Source Image'
                    : '📄 Open Uploaded Source PDF / Text'}
                </a>
              </div>
            )}
            {(viewChapter.cartoon_video_scenes?.length ?? 0) > 0 && (
              <CartoonVideoPlayer
                title={viewChapter.title}
                scenes={viewChapter.cartoon_video_scenes ?? []}
              />
            )}
            {viewChapter.revision_notes && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="font-extrabold text-emerald-900">AI Revision Notes Summary</div>
                <p className="mt-1 text-slate-700">{viewChapter.revision_notes.quick_summary}</p>
              </div>
            )}
            <div className="space-y-2">
              {viewChapter.paragraphs.map((p, idx) => (
                <div key={p.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="font-extrabold text-indigo-700">Paragraph {idx + 1}</div>
                  <p className="mt-1 leading-relaxed text-slate-800">{p.body_text}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </AdminModal>

      {/* EDIT CHAPTER MODAL */}
      <AdminModal open={!!editChapter} title="Edit Chapter Metadata" onClose={() => setEditChapter(null)}>
        {editChapter && (
          <form onSubmit={handleSaveEditChapter} className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-slate-600">Chapter Title</label>
              <input
                type="text"
                required
                value={editChapter.title}
                onChange={(e) => setEditChapter({ ...editChapter, title: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-bold text-slate-600">Summary</label>
              <textarea
                rows={3}
                value={editChapter.summary || ''}
                onChange={(e) => setEditChapter({ ...editChapter, summary: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 p-3"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="font-bold text-slate-600">Review Status</label>
                <select
                  value={editChapter.review_status}
                  onChange={(e) => setEditChapter({ ...editChapter, review_status: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                >
                  <option value="draft">draft</option>
                  <option value="in_review">in_review</option>
                  <option value="approved">approved</option>
                  <option value="published">published</option>
                  <option value="rejected">rejected</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">Est. Minutes</label>
                <input
                  type="number"
                  min={1}
                  value={editChapter.estimated_minutes || 15}
                  onChange={(e) =>
                    setEditChapter({ ...editChapter, estimated_minutes: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex items-center pt-5">
                <label className="flex items-center gap-2 font-bold">
                  <input
                    type="checkbox"
                    checked={Boolean(editChapter.is_free_preview)}
                    onChange={(e) =>
                      setEditChapter({ ...editChapter, is_free_preview: e.target.checked })
                    }
                  />
                  Free Preview
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditChapter(null)} className="rounded-xl border px-4 py-2 font-bold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2 font-extrabold text-white">
                Save Chapter
              </button>
            </div>
          </form>
        )}
      </AdminModal>
    </div>
  );
}
