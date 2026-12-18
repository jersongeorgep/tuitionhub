<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Board;
use App\Models\Chapter;
use App\Models\ConceptRevisionSchedule;
use App\Models\DiaryEntry;
use App\Models\Publisher;
use App\Models\Question;
use App\Models\QuizAttempt;
use App\Models\SchoolTextbook;
use App\Models\StructuredTestAttempt;
use App\Models\StudentChapterProgress;
use App\Models\Textbook;
use App\Models\VocabularyNotebook;
use App\Models\WordSpan;
use App\Services\EntitlementService;
use App\Services\NumberMemoryExtractorService;
use App\Services\SpacedRevisionService;
use App\Services\TutorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CurriculumController extends Controller
{
    public function __construct(
        private readonly EntitlementService $entitlements,
        private readonly TutorService $tutor,
        private readonly NumberMemoryExtractorService $numberMemory,
        private readonly SpacedRevisionService $spacedRevision,
    ) {}

    public function catalog(Request $request): JsonResponse
    {
        $user = $request->user();
        $entitlement = $user ? $this->entitlements->resolveForStudent($user) : ['has_paid_access' => false, 'source' => 'guest', 'plan_name' => 'Guest Preview'];

        $boards = Board::query()->orderBy('name')->get(['id', 'name', 'code', 'region', 'description']);
        $publishers = Publisher::query()->orderBy('name')->get(['id', 'name', 'code', 'license_type']);
        $subjects = Textbook::query()->distinct()->orderBy('subject')->pluck('subject')->values();

        $textbooksQuery = Textbook::query()
            ->with([
                'board:id,name,code',
                'publisher:id,name,license_type',
                'versions' => fn ($q) => $q->where('status', 'published')->latest('published_at'),
                'versions.chapters' => fn ($q) => $q->where('review_status', 'published')->orderBy('chapter_number'),
            ]);

        if ($request->filled('board_id')) {
            $textbooksQuery->where('board_id', $request->integer('board_id'));
        }
        if ($request->filled('publisher_id')) {
            $textbooksQuery->where('publisher_id', $request->integer('publisher_id'));
        }
        if ($request->filled('grade_level')) {
            $textbooksQuery->where('grade_level', $request->string('grade_level'));
        }
        if ($request->filled('subject')) {
            $textbooksQuery->where('subject', $request->string('subject'));
        }
        if ($request->filled('language')) {
            $textbooksQuery->where('language', $request->string('language'));
        }

        $progressByChapter = $user
            ? StudentChapterProgress::where('student_user_id', $user->id)->get()->keyBy('chapter_id')
            : collect();

        $textbooks = $textbooksQuery->get()->map(function (Textbook $book) use ($entitlement, $progressByChapter) {
            $version = $book->versions->first();
            $chapters = $version ? $version->chapters->map(function (Chapter $ch) use ($entitlement, $progressByChapter) {
                $prog = $progressByChapter->get($ch->id);

                return [
                    'id' => $ch->id,
                    'chapter_number' => $ch->chapter_number,
                    'title' => $ch->title,
                    'slug' => $ch->slug,
                    'summary' => $ch->summary,
                    'estimated_minutes' => $ch->estimated_minutes,
                    'is_free_preview' => $ch->is_free_preview,
                    'is_accessible' => $ch->is_free_preview || $entitlement['has_paid_access'],
                    'cover_image_url' => $ch->cover_image_url,
                    'has_cartoon_video' => ! empty($ch->cartoon_video_scenes),
                    'has_audio_lesson' => ! empty($ch->audio_lesson),
                    'version_hash' => $ch->version_hash,
                    'progress' => $prog ? [
                        'paragraphs_read_count' => $prog->paragraphs_read_count,
                        'words_tapped_count' => $prog->words_tapped_count,
                        'best_quiz_score_pct' => $prog->best_quiz_score_pct,
                        'completed_at' => $prog->completed_at?->toIso8601String(),
                    ] : null,
                ];
            })->values() : [];

            return [
                'id' => $book->id,
                'title' => $book->title,
                'syllabus_name' => $book->syllabus_name,
                'grade_level' => $book->grade_level,
                'grade_band' => $book->grade_band,
                'subject' => $book->subject,
                'language' => $book->language,
                'cover_theme' => $book->cover_theme,
                'board' => $book->board,
                'publisher' => $book->publisher,
                'version_number' => $version?->version_number,
                'chapters' => $chapters,
            ];
        })->filter(fn ($book) => count($book['chapters']) > 0)->values();

        return response()->json([
            'boards' => $boards,
            'publishers' => $publishers,
            'subjects' => $subjects,
            'entitlement' => $entitlement,
            'textbooks' => $textbooks,
        ]);
    }

    public function showChapter(Request $request, Chapter $chapter): JsonResponse
    {
        $user = $request->user();

        if (! $this->entitlements->canAccessChapter($user, $chapter)) {
            $reason = $chapter->review_status !== 'published'
                ? 'This chapter is currently pending teacher review and has not been published yet.'
                : 'This chapter requires an active Student Plan or School License.';

            return response()->json([
                'message' => $reason,
                'requires_upgrade' => $chapter->review_status === 'published',
                'review_status' => $chapter->review_status,
            ], 403);
        }

        $chapter->load([
            'textbookVersion.textbook.board',
            'textbookVersion.textbook.publisher',
            'paragraphs.wordSpans',
            'questions',
        ]);

        $savedWordIds = VocabularyNotebook::where('student_user_id', $user->id)
            ->where('chapter_id', $chapter->id)
            ->pluck('word_span_id')
            ->all();

        $progress = StudentChapterProgress::firstOrCreate(
            ['student_user_id' => $user->id, 'chapter_id' => $chapter->id],
            ['last_accessed_at' => now()]
        );
        $progress->update(['last_accessed_at' => now()]);

        // Automatically schedule 4 consecutive daily short-concept revisions for what was learned today!
        $this->spacedRevision->scheduleFourDayLoop($user, $chapter);
        $numberFacts = $this->numberMemory->extractForChapter($chapter);

        return response()->json([
            'chapter' => [
                'id' => $chapter->id,
                'chapter_number' => $chapter->chapter_number,
                'title' => $chapter->title,
                'summary' => $chapter->summary,
                'learning_objectives' => $chapter->learning_objectives ?? [],
                'key_concepts' => $chapter->key_concepts ?? [],
                'revision_notes' => $chapter->revision_notes,
                'number_facts' => $numberFacts,
                'slide_outline' => $chapter->slide_outline ?? [],
                'worksheet_items' => $chapter->worksheet_items ?? [],
                'flashcards' => $chapter->flashcards ?? [],
                'audio_lesson' => $chapter->audio_lesson,
                'cartoon_video_scenes' => $chapter->cartoon_video_scenes ?? [],
                'estimated_minutes' => $chapter->estimated_minutes,
                'is_free_preview' => $chapter->is_free_preview,
                'review_status' => $chapter->review_status,
                'source_reference' => $chapter->source_reference,
                'source_pdf_path' => $chapter->source_pdf_path,
                'source_pages' => $chapter->source_pages ?? [],
                'cover_image_url' => $chapter->cover_image_url,
                'version_hash' => $chapter->version_hash,
                'textbook' => $chapter->textbookVersion?->textbook,
                'paragraphs' => $chapter->paragraphs->map(fn ($p) => [
                    'id' => $p->id,
                    'order_index' => $p->order_index,
                    'page_number' => $p->page_number,
                    'heading' => $p->heading,
                    'body_text' => $p->body_text,
                    'simple_explanation' => $p->simple_explanation,
                    'illustration_caption' => $p->illustration_caption,
                    'word_spans' => $p->wordSpans->map(fn ($w) => [
                        'id' => $w->id,
                        'start_offset' => $w->start_offset,
                        'end_offset' => $w->end_offset,
                        'surface_word' => $w->surface_word,
                        'lemma' => $w->lemma,
                        'part_of_speech' => $w->part_of_speech,
                        'ipa_phonetic' => $w->ipa_phonetic,
                        'meaning_en' => $w->meaning_en,
                        'translations' => $w->translations ?? [],
                        'simple_example' => $w->simple_example,
                        'difficulty_level' => $w->difficulty_level,
                        'is_saved' => in_array($w->id, $savedWordIds, true),
                    ])->values(),
                ])->values(),
                'questions' => $chapter->questions->map(fn ($q) => [
                    'id' => $q->id,
                    'question_type' => $q->question_type,
                    'difficulty' => $q->difficulty,
                    'prompt' => $q->prompt,
                    'options' => $q->options,
                    'source_page' => $q->source_page,
                    'order_index' => $q->order_index,
                ])->values(),
            ],
            'progress' => $progress,
        ]);
    }

    public function recordProgress(Request $request, Chapter $chapter): JsonResponse
    {
        $user = $request->user();
        if (! $this->entitlements->canAccessChapter($user, $chapter)) {
            return response()->json(['message' => 'Access denied to this chapter.'], 403);
        }

        $validated = $request->validate([
            'paragraphs_read_count' => ['nullable', 'integer', 'min:0'],
            'increment_word_taps' => ['nullable', 'integer', 'min:0', 'max:20'],
            'mark_completed' => ['nullable', 'boolean'],
        ]);

        $progress = StudentChapterProgress::firstOrCreate(
            ['student_user_id' => $user->id, 'chapter_id' => $chapter->id],
            ['last_accessed_at' => now()]
        );

        if (isset($validated['paragraphs_read_count'])) {
            $progress->paragraphs_read_count = max($progress->paragraphs_read_count, $validated['paragraphs_read_count']);
        }
        if (! empty($validated['increment_word_taps'])) {
            $progress->words_tapped_count += $validated['increment_word_taps'];
        }
        if (! empty($validated['mark_completed']) && ! $progress->completed_at) {
            $progress->completed_at = now();
        }
        $progress->last_accessed_at = now();
        $progress->save();

        return response()->json(['progress' => $progress]);
    }

    public function submitQuiz(Request $request, Chapter $chapter): JsonResponse
    {
        $user = $request->user();
        if (! $this->entitlements->canAccessChapter($user, $chapter)) {
            return response()->json(['message' => 'Access denied to this chapter.'], 403);
        }

        $validated = $request->validate([
            'answers' => ['required', 'array'],
        ]);

        $questions = $chapter->questions()->orderBy('order_index')->get();
        $total = $questions->count();
        if ($total === 0) {
            return response()->json(['message' => 'No quiz questions available for this chapter.'], 422);
        }

        $correct = 0;
        $graded = [];
        $weakTopics = [];

        foreach ($questions as $q) {
            $submitted = trim((string) ($validated['answers'][(string) $q->id] ?? $validated['answers'][$q->id] ?? ''));
            $isCorrect = mb_strtolower($submitted) === mb_strtolower(trim($q->correct_answer));
            if ($isCorrect) {
                $correct++;
            } else {
                $weakTopics[] = mb_substr($q->prompt, 0, 70);
            }

            $graded[] = [
                'question_id' => $q->id,
                'prompt' => $q->prompt,
                'submitted_answer' => $submitted,
                'correct_answer' => $q->correct_answer,
                'is_correct' => $isCorrect,
                'explanation' => $q->explanation,
            ];
        }

        $scorePct = (int) round(($correct / $total) * 100);

        $attempt = QuizAttempt::create([
            'student_user_id' => $user->id,
            'chapter_id' => $chapter->id,
            'total_questions' => $total,
            'correct_answers' => $correct,
            'score_pct' => $scorePct,
            'answers' => $graded,
            'completed_at' => now(),
        ]);

        $progress = StudentChapterProgress::firstOrCreate(
            ['student_user_id' => $user->id, 'chapter_id' => $chapter->id],
            ['last_accessed_at' => now()]
        );
        $progress->quiz_attempts_count += 1;
        $progress->best_quiz_score_pct = max($progress->best_quiz_score_pct, $scorePct);
        $progress->weak_topics = $weakTopics;
        if ($scorePct >= 60 && ! $progress->completed_at) {
            $progress->completed_at = now();
        }
        $progress->last_accessed_at = now();
        $progress->save();

        return response()->json([
            'attempt' => $attempt,
            'score_pct' => $scorePct,
            'correct_answers' => $correct,
            'total_questions' => $total,
            'results' => $graded,
            'progress' => $progress,
        ]);
    }

    public function studentDashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        $entitlement = $this->entitlements->resolveForStudent($user);

        $progress = StudentChapterProgress::query()
            ->with(['chapter.textbookVersion.textbook'])
            ->where('student_user_id', $user->id)
            ->latest('last_accessed_at')
            ->get();

        $vocabCount = VocabularyNotebook::where('student_user_id', $user->id)->count();

        $classroomIds = $user->classroomEnrollments()->where('status', 'active')->pluck('classroom_id');
        $homeworkDue = DiaryEntry::query()
            ->with(['classroom:id,name', 'teacher:id,name', 'chapter:id,title'])
            ->whereIn('classroom_id', $classroomIds)
            ->orderBy('due_date')
            ->limit(6)
            ->get();

        $continueItem = $progress->first(fn ($p) => $p->completed_at === null) ?? $progress->first();

        return response()->json([
            'student' => [
                'id' => $user->id,
                'name' => $user->name,
                'grade_level' => $user->grade_level,
                'preferred_language' => $user->preferred_language,
            ],
            'entitlement' => $entitlement,
            'stats' => [
                'chapters_started' => $progress->count(),
                'chapters_completed' => $progress->whereNotNull('completed_at')->count(),
                'words_saved' => $vocabCount,
                'words_tapped_total' => (int) $progress->sum('words_tapped_count'),
                'avg_quiz_score_pct' => $progress->where('quiz_attempts_count', '>', 0)->avg('best_quiz_score_pct')
                    ? (int) round($progress->where('quiz_attempts_count', '>', 0)->avg('best_quiz_score_pct'))
                    : 0,
            ],
            'continue_learning' => $continueItem ? [
                'chapter_id' => $continueItem->chapter_id,
                'title' => $continueItem->chapter?->title,
                'paragraphs_read_count' => $continueItem->paragraphs_read_count,
                'best_quiz_score_pct' => $continueItem->best_quiz_score_pct,
                'last_accessed_at' => $continueItem->last_accessed_at?->toIso8601String(),
            ] : null,
            'recent_progress' => $progress->take(5)->values(),
            'homework_due' => $homeworkDue,
        ]);
    }

    public function adaptiveQuiz(Request $request): JsonResponse
    {
        $user = $request->user();
        $progress = StudentChapterProgress::with('chapter:id,title')
            ->where('student_user_id', $user->id)
            ->orderBy('best_quiz_score_pct')
            ->get();

        $weakTopics = $progress->flatMap(fn ($p) => $p->weak_topics ?? [])->unique()->values()->all();
        $priorityChapterIds = $progress->pluck('chapter_id')->all();

        $questions = Question::with('chapter:id,title')
            ->whereHas('chapter', fn ($q) => $q->where('review_status', 'published'))
            ->when($priorityChapterIds !== [], fn ($q) => $q->whereIn('chapter_id', $priorityChapterIds))
            ->limit(6)
            ->get();

        if ($questions->count() < 3) {
            $questions = Question::with('chapter:id,title')
                ->whereHas('chapter', fn ($q) => $q->where('review_status', 'published'))
                ->limit(6)
                ->get();
        }

        return response()->json([
            'weak_topics' => $weakTopics,
            'questions' => $questions->map(fn ($q) => [
                'id' => $q->id,
                'chapter_id' => $q->chapter_id,
                'chapter_title' => $q->chapter?->title,
                'question_type' => $q->question_type,
                'prompt' => $q->prompt,
                'options' => $q->options ?? [],
                'correct_answer' => $q->correct_answer,
                'explanation' => $q->explanation,
                'difficulty' => $q->difficulty,
            ])->values(),
        ]);
    }

    public function listVocabulary(Request $request): JsonResponse
    {
        $entries = VocabularyNotebook::query()
            ->with(['wordSpan', 'chapter:id,title'])
            ->where('student_user_id', $request->user()->id)
            ->latest('saved_at')
            ->get();

        return response()->json(['entries' => $entries]);
    }

    public function saveVocabulary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'word_span_id' => ['required', 'exists:word_spans,id'],
            'notes' => ['nullable', 'string', 'max:240'],
        ]);

        $wordSpan = WordSpan::with('paragraph')->findOrFail($validated['word_span_id']);

        $entry = VocabularyNotebook::updateOrCreate(
            [
                'student_user_id' => $request->user()->id,
                'word_span_id' => $wordSpan->id,
            ],
            [
                'chapter_id' => $wordSpan->paragraph->chapter_id,
                'notes' => $validated['notes'] ?? null,
                'saved_at' => now(),
            ]
        );

        return response()->json(['entry' => $entry->load(['wordSpan', 'chapter:id,title'])], 201);
    }

    public function updateVocabulary(Request $request, VocabularyNotebook $entry): JsonResponse
    {
        abort_unless($entry->student_user_id === $request->user()->id, 403);

        $validated = $request->validate([
            'mastery_status' => ['required', 'in:learning,familiar,mastered'],
            'notes' => ['nullable', 'string', 'max:240'],
        ]);

        $entry->update($validated);

        return response()->json(['entry' => $entry->load(['wordSpan', 'chapter:id,title'])]);
    }

    public function deleteVocabulary(Request $request, VocabularyNotebook $entry): JsonResponse
    {
        abort_unless($entry->student_user_id === $request->user()->id, 403);
        $entry->delete();

        return response()->json(['message' => 'Word removed from vocabulary notebook.']);
    }

    public function askTutor(Request $request, Chapter $chapter): JsonResponse
    {
        $user = $request->user();
        if (! $this->entitlements->canAccessChapter($user, $chapter)) {
            return response()->json(['message' => 'Access denied to this chapter.'], 403);
        }

        $validated = $request->validate([
            'question' => ['required', 'string', 'min:2', 'max:400'],
            'paragraph_id' => ['nullable', 'integer'],
            'language' => ['nullable', 'in:en,ar,ml,hi,ta'],
        ]);

        $response = $this->tutor->answer(
            $user,
            $chapter,
            $validated['question'],
            $validated['paragraph_id'] ?? null,
            $validated['language'] ?? 'en'
        );

        return response()->json($response);
    }

    // ==================== 4-DAY SPACED REVISION & STRUCTURED EXAM LADDER ====================

    public function dailyRevisions(Request $request): JsonResponse
    {
        $user = $request->user();
        $items = ConceptRevisionSchedule::with('chapter:id,title,chapter_number')
            ->where('student_user_id', $user->id)
            ->orderBy('due_date')
            ->orderBy('day_number')
            ->limit(32)
            ->get();

        $todayStr = now()->toDateString();
        $dueToday = $items->filter(fn ($i) => $i->completed_at === null && $i->due_date->toDateString() <= $todayStr)->values();
        $upcoming = $items->filter(fn ($i) => $i->completed_at === null && $i->due_date->toDateString() > $todayStr)->values();
        $completed = $items->filter(fn ($i) => $i->completed_at !== null)->values();

        $testHistory = StructuredTestAttempt::where('student_user_id', $user->id)
            ->latest('completed_at')
            ->limit(10)
            ->get();

        return response()->json([
            'due_today' => $dueToday,
            'upcoming_4day' => $upcoming,
            'completed_count' => $completed->count(),
            'test_history' => $testHistory,
        ]);
    }

    public function completeRevision(Request $request, ConceptRevisionSchedule $revision): JsonResponse
    {
        abort_unless($revision->student_user_id === $request->user()->id, 403);
        $revision->update(['completed_at' => now()]);

        return response()->json(['revision' => $revision->fresh('chapter:id,title')]);
    }

    public function generateStructuredTest(Request $request, string $testType): JsonResponse
    {
        abort_unless(
            in_array($testType, ['weekly_speed_revision', 'weekly_class_test', 'half_yearly', 'semester'], true),
            422,
            'Invalid structured test type.'
        );

        return response()->json($this->spacedRevision->buildStructuredTest($request->user(), $testType));
    }

    public function submitStructuredTest(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'test_type' => ['required', 'in:weekly_speed_revision,weekly_class_test,half_yearly,semester'],
            'title' => ['required', 'string', 'max:160'],
            'answers' => ['required', 'array'],
            'duration_seconds' => ['nullable', 'integer', 'min:0'],
        ]);

        $res = $this->spacedRevision->gradeAndRecordTest(
            $request->user(),
            $validated['test_type'],
            $validated['title'],
            $validated['answers'],
            (int) ($validated['duration_seconds'] ?? 0)
        );

        return response()->json($res, 201);
    }
}
