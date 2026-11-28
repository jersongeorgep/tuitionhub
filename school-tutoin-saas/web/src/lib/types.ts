export interface Entitlement {
  has_paid_access: boolean;
  source: 'school_license' | 'individual_subscription' | 'staff_role' | 'free' | 'guest';
  plan_name: string;
  school_id?: number | null;
  school_name?: string | null;
  includes_erp?: boolean;
  expires_at?: string | null;
}

export interface SchoolSummary {
  id: number;
  name: string;
  slug: string;
  code: string;
  city?: string;
  state?: string;
  status: string;
  academic_year: string;
}

export interface SchoolMembership {
  school_id: number;
  role: string;
  member_code?: string;
  school: SchoolSummary;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'platform_admin' | 'school_admin' | 'teacher' | 'parent' | 'student';
  phone?: string | null;
  grade_level?: string | null;
  preferred_language: 'en' | 'ml' | 'hi';
  avatar_color?: string;
  entitlement: Entitlement;
  memberships: SchoolMembership[];
}

export interface WordSpan {
  id: number;
  start_offset: number;
  end_offset: number;
  surface_word: string;
  lemma: string;
  part_of_speech: string;
  ipa_phonetic: string | null;
  meaning_en: string;
  translations: Record<string, string>;
  simple_example: string | null;
  difficulty_level: string;
  is_saved?: boolean;
}

export interface Paragraph {
  id: number;
  order_index: number;
  page_number: number;
  heading: string | null;
  body_text: string;
  simple_explanation: string | null;
  illustration_caption: string | null;
  word_spans: WordSpan[];
}

export interface Question {
  id: number;
  question_type: 'mcq' | 'one_word' | 'fill_blank' | 'true_false' | 'short_answer';
  difficulty: string;
  prompt: string;
  options: string[] | null;
  source_page: number | null;
  order_index: number;
}

export interface ChapterDetail {
  id: number;
  chapter_number: number;
  title: string;
  summary: string | null;
  learning_objectives: string[];
  key_concepts: string[];
  slide_outline: Array<{ slide: number; title: string; bullets: string[] }>;
  worksheet_items: Array<{ type: string; instruction: string; words?: string[] }>;
  flashcards: Array<{ front: string; back: string }>;
  estimated_minutes: number;
  is_free_preview: boolean;
  review_status: string;
  source_reference: string | null;
  version_hash: string;
  textbook?: {
    id: number;
    title: string;
    grade_level: string;
    grade_band: string;
    subject: string;
    board?: { name: string };
  };
  paragraphs: Paragraph[];
  questions: Question[];
}

export interface Plan {
  id: number;
  code: string;
  name: string;
  audience: 'individual' | 'school';
  billing_cycle: 'monthly' | 'annual';
  price_inr: number;
  per_student_annual_inr: number | null;
  features: string[];
  includes_erp: boolean;
}
