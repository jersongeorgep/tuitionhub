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

export interface RevisionNotes {
  quick_summary: string;
  key_points: Array<{ point_number: number; heading: string; note: string; page: number }>;
  definitions_and_formulas: Array<{
    term: string;
    ipa?: string;
    definition: string;
    arabic?: string;
    malayalam?: string;
  }>;
  concept_map?: Array<{ node: string; relation: string; detail: string }>;
  exam_tips: string[];
}

export interface AudioLessonTrack {
  id: string;
  title: string;
  speaker: string;
  duration_sec: number;
  script: string;
  simple_recap?: string | null;
}

export interface AudioLesson {
  total_duration_sec: number;
  language: string;
  tracks: AudioLessonTrack[];
}

export interface CartoonVideoScene {
  scene_number: number;
  title: string;
  backdrop: string;
  character_name: string;
  character_type: string;
  dialogue_bubble: string;
  narration: string;
  key_word?: string | null;
  key_word_meaning?: string | null;
  duration_sec: number;
}

export interface NumberMemoryFact {
  id: number;
  paragraph_id: number | null;
  page_number: number;
  value: string;
  kind: 'year' | 'percentage' | 'fraction' | 'currency' | 'measurement' | 'number' | 'count';
  context_sentence: string;
  masked_sentence: string;
  memory_tip: string;
  options: string[];
}

export interface PageWordHotspot {
  id: string;
  word_span_id: number;
  paragraph_id?: number | null;
  surface_word: string;
  x_pct: number;
  y_pct: number;
  w_pct: number;
  h_pct: number;
}

export interface SourceTextbookPage {
  page_number: number;
  file_url: string;
  file_type: 'image' | 'pdf';
  pdf_page_index?: number;
  original_name?: string;
  hotspots: PageWordHotspot[];
}

export interface ChapterDetail {
  id: number;
  chapter_number: number;
  title: string;
  summary: string | null;
  learning_objectives: string[];
  key_concepts: string[];
  revision_notes?: RevisionNotes | null;
  number_facts?: NumberMemoryFact[];
  slide_outline: Array<{ slide: number; title: string; bullets: string[] }>;
  worksheet_items: Array<{ type: string; instruction: string; words?: string[] }>;
  flashcards: Array<{ front: string; back: string }>;
  audio_lesson?: AudioLesson | null;
  cartoon_video_scenes?: CartoonVideoScene[];
  estimated_minutes: number;
  is_free_preview: boolean;
  review_status: string;
  source_reference: string | null;
  source_pdf_path?: string | null;
  source_pages?: SourceTextbookPage[];
  cover_image_url?: string | null;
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
