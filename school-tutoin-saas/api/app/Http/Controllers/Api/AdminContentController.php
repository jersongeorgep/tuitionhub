<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiGenerationJob;
use App\Models\AuditLog;
use App\Models\Board;
use App\Models\Chapter;
use App\Models\ContentReview;
use App\Models\Plan;
use App\Models\Publisher;
use App\Models\School;
use App\Models\SchoolLicense;
use App\Models\Subscription;
use App\Models\Textbook;
use App\Models\TextbookVersion;
use App\Models\User;
use App\Models\WordSpan;
use App\Services\AiContentPipelineService;
use App\Services\ChapterMediaGeneratorService;
use App\Services\PdfTextExtractorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AdminContentController extends Controller
{
    public function __construct(
        private readonly AiContentPipelineService $pipeline,
        private readonly PdfTextExtractorService $pdfExtractor,
        private readonly ChapterMediaGeneratorService $mediaGenerator,
    ) {}

    private function authorizeReviewer(Request $request): void
    {
        abort_unless(
            in_array($request->user()->role, ['platform_admin', 'teacher', 'school_admin'], true),
            403,
            'Reviewer or Platform Admin access required.'
        );
    }

    private function authorizePlatformAdmin(Request $request): void
    {
        abort_unless(
            $request->user()->role === 'platform_admin',
            403,
            'Platform Admin access required.'
        );
    }

    public function overview(Request $request): JsonResponse
    {
        $this->authorizeReviewer($request);

        $activeIndividualSubs = Subscription::with('plan')
            ->whereIn('status', ['active', 'trialing'])
            ->where('ends_at', '>', now())
            ->get();

        $activeSchoolLicenses = SchoolLicense::whereIn('status', ['pilot', 'active'])
            ->where('ends_at', '>', now())
            ->get();

        $individualMrr = $activeIndividualSubs->sum(fn ($s) => $s->plan?->billing_cycle === 'annual'
            ? (int) round(($s->plan?->price_inr ?? 0) / 12)
            : ($s->plan?->price_inr ?? 0));
        $schoolMrr = (int) round($activeSchoolLicenses->sum('contract_amount_inr') / 12);

        return response()->json([
            'kpis' => [
                'schools_count' => School::count(),
                'students_count' => User::where('role', 'student')->count(),
                'active_individual_subs' => $activeIndividualSubs->count(),
                'active_school_seats' => (int) $activeSchoolLicenses->sum('seats_used'),
                'estimated_mrr_inr' => $individualMrr + $schoolMrr,
                'chapters_published' => Chapter::where('review_status', 'published')->count(),
                'chapters_in_review' => Chapter::whereIn('review_status', ['draft', 'in_review'])->count(),
            ],
            'textbook_versions' => TextbookVersion::with('textbook.board')->get()->map(fn ($v) => [
                'id' => $v->id,
                'version_number' => $v->version_number,
                'status' => $v->status,
                'label' => ($v->textbook?->title ?? 'Textbook').' ('.($v->textbook?->board?->name ?? '').' • v'.$v->version_number.')',
            ]),
            'schools' => School::with(['licenses.plan'])->latest()->get(),
            'recent_audit_logs' => AuditLog::with('actor:id,name,role')->latest('created_at')->limit(10)->get(),
        ]);
    }

    public function createSchool(Request $request): JsonResponse
    {
        $this->authorizePlatformAdmin($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'city' => ['required', 'string', 'max:64'],
            'state' => ['nullable', 'string', 'max:64'],
            'board_default' => ['nullable', 'string', 'max:64'],
            'plan_code' => ['required', 'exists:plans,code'],
            'seat_quota' => ['required', 'integer', 'min:10', 'max:10000'],
        ]);

        $school = School::create([
            'name' => $validated['name'],
            'slug' => Str::slug($validated['name']).'-'.Str::lower(Str::random(4)),
            'code' => strtoupper(Str::substr(preg_replace('/[^A-Za-z]/', '', $validated['name']) ?: 'SCH', 0, 4)).'-'.rand(100, 999),
            'city' => $validated['city'],
            'state' => $validated['state'] ?? 'Kerala',
            'board_default' => $validated['board_default'] ?? 'Kerala State Board',
            'status' => 'active',
        ]);

        $plan = Plan::where('code', $validated['plan_code'])->firstOrFail();
        $license = SchoolLicense::create([
            'school_id' => $school->id,
            'plan_id' => $plan->id,
            'seat_quota' => $validated['seat_quota'],
            'seats_used' => 0,
            'includes_erp' => $plan->includes_erp,
            'status' => 'active',
            'starts_at' => now(),
            'ends_at' => now()->addYear(),
            'contract_amount_inr' => ($plan->per_student_annual_inr ?? 200) * $validated['seat_quota'],
        ]);

        AuditLog::record('admin.school_created', $request->user()->id, $school->id, School::class, $school->id);

        return response()->json(['school' => $school->load('licenses.plan'), 'license' => $license], 201);
    }

    public function reviewQueue(Request $request): JsonResponse
    {
        $this->authorizeReviewer($request);

        $chapters = Chapter::query()
            ->with([
                'textbookVersion.textbook.board',
                'paragraphs.wordSpans',
                'questions',
                'reviewer:id,name',
                'reviews.reviewer:id,name',
            ])
            ->orderByRaw("CASE review_status WHEN 'in_review' THEN 1 WHEN 'draft' THEN 2 WHEN 'approved' THEN 3 WHEN 'published' THEN 4 ELSE 5 END")
            ->latest('updated_at')
            ->get();

        return response()->json(['chapters' => $chapters]);
    }

    public function listAiJobs(Request $request): JsonResponse
    {
        $this->authorizeReviewer($request);

        $jobs = AiGenerationJob::query()
            ->with(['textbookVersion.textbook', 'chapter:id,title,review_status', 'submittedBy:id,name'])
            ->latest()
            ->limit(25)
            ->get();

        return response()->json(['jobs' => $jobs]);
    }

    public function submitAiJob(Request $request): JsonResponse
    {
        $this->authorizeReviewer($request);

        $allowedMimes = 'pdf,txt,md,csv,rtf,jpg,jpeg,jfif,png,webp,gif,bmp,svg';

        $validated = $request->validate([
            'textbook_version_id' => ['nullable', 'exists:textbook_versions,id'],
            'board_id' => ['required_without:textbook_version_id', 'nullable', 'exists:boards,id'],
            'publisher_id' => ['required_without:textbook_version_id', 'nullable', 'exists:publishers,id'],
            'grade_level' => ['required_without:textbook_version_id', 'nullable', 'string', 'max:48'],
            'subject' => ['nullable', 'string', 'max:64'],
            'textbook_title' => ['nullable', 'string', 'max:180'],
            'chapter_title' => ['required', 'string', 'max:180'],
            'pdf_file' => ['nullable', 'file', "mimes:{$allowedMimes}", 'max:20480'],
            'source_file' => ['nullable', 'file', "mimes:{$allowedMimes}", 'max:20480'],
            'source_files' => ['nullable', 'array', 'max:10'],
            'source_files.*' => ['file', "mimes:{$allowedMimes}", 'max:20480'],
            'raw_source_text' => ['nullable', 'string'],
            'source_filename' => ['nullable', 'string', 'max:160'],
            'target_language' => ['nullable', 'in:ar,ml,hi,en'],
            'provider' => ['nullable', 'in:demo,gemini,openai'],
        ]);

        // Resolve TextbookVersion: use explicit ID or find/auto-create from Syllabus (Board) + Publication + Class + Subject
        if (! empty($validated['textbook_version_id'])) {
            $version = TextbookVersion::with(['textbook.board', 'textbook.publisher'])
                ->findOrFail($validated['textbook_version_id']);
        } else {
            $board = Board::findOrFail($validated['board_id']);
            $publisher = Publisher::findOrFail($validated['publisher_id']);
            $gradeLevel = trim((string) $validated['grade_level']);
            $subject = trim((string) ($validated['subject'] ?? 'English')) ?: 'English';

            $textbook = Textbook::where('board_id', $board->id)
                ->where('publisher_id', $publisher->id)
                ->where('grade_level', $gradeLevel)
                ->where('subject', $subject)
                ->first();

            if (! $textbook) {
                $num = (int) preg_replace('/[^0-9]/', '', $gradeLevel);
                $gradeBand = $num >= 9 ? 'secondary' : ($num >= 6 ? 'middle' : 'primary');
                $title = trim((string) ($validated['textbook_title'] ?? ''))
                    ?: "{$board->name} {$subject} — {$gradeLevel}";

                $textbook = Textbook::create([
                    'board_id' => $board->id,
                    'publisher_id' => $publisher->id,
                    'title' => $title,
                    'syllabus_name' => $board->name,
                    'grade_level' => $gradeLevel,
                    'grade_band' => $gradeBand,
                    'subject' => $subject,
                    'language' => 'English',
                    'cover_theme' => 'indigo',
                    'is_free_sample' => false,
                ]);
            }

            $version = $textbook->versions()->latest('version_number')->first();
            if (! $version) {
                $version = TextbookVersion::create([
                    'textbook_id' => $textbook->id,
                    'version_number' => 1,
                    'version_hash' => hash('sha256', $textbook->id.'|v1|'.now()->timestamp),
                    'status' => 'draft',
                ]);
            }
            $version->load(['textbook.board', 'textbook.publisher']);
        }

        $provider = $validated['provider'] ?? 'demo';
        $pastedText = trim((string) ($validated['raw_source_text'] ?? ''));
        $sourceFilename = $validated['source_filename'] ?? 'chapter-text-input.txt';
        $sourcePdfPath = null;
        $sourceType = 'text';

        // Collect all uploaded files (supports single pdf_file, source_file, or multi-file source_files[])
        $uploadedFiles = [];
        if ($request->hasFile('pdf_file')) {
            $uploadedFiles[] = $request->file('pdf_file');
        }
        if ($request->hasFile('source_file')) {
            $uploadedFiles[] = $request->file('source_file');
        }
        if ($request->hasFile('source_files')) {
            foreach ((array) $request->file('source_files') as $file) {
                if ($file) {
                    $uploadedFiles[] = $file;
                }
            }
        }

        $extractedChunks = [];
        $storedNames = [];
        $uploadedSourcesMeta = [];
        $totalPages = 0;

        foreach ($uploadedFiles as $file) {
            $res = $this->pdfExtractor->storeAndExtract($file, $provider);
            $uploadedSourcesMeta[] = $res;
            if ($sourcePdfPath === null) {
                $sourcePdfPath = $res['stored_path'];
                $sourceType = $res['source_type'];
            }
            $storedNames[] = $res['original_name'];
            $totalPages += $res['page_count'];

            if ($res['extracted_text'] !== '') {
                $extractedChunks[] = $res['extracted_text'];
            }
        }

        if ($storedNames !== []) {
            $sourceFilename = count($storedNames) === 1
                ? $storedNames[0]
                : $storedNames[0].' (+'.(count($storedNames) - 1).' more)';
        }

        $combinedExtracted = trim(implode("\n\n", $extractedChunks));
        if ($combinedExtracted !== '' && $pastedText !== '') {
            $rawText = $combinedExtracted."\n\n".$pastedText;
        } elseif ($combinedExtracted !== '') {
            $rawText = $combinedExtracted;
        } elseif ($pastedText !== '') {
            $rawText = $pastedText;
        } elseif ($uploadedFiles !== []) {
            $kindLabel = $sourceType === 'image'
                ? 'textbook page image(s)'
                : 'scanned textbook PDF';
            $rawText = "Chapter: {$validated['chapter_title']}.\n\nThis chapter was imported from uploaded {$kindLabel} ({$sourceFilename}, {$totalPages} page(s)) for {$version->textbook?->grade_level} ({$version->textbook?->board?->name} / {$version->textbook?->publisher?->name}). Students can explore key concepts, contextual meanings, structured revision notes, audio narration, and cartoon explainer scenes while teachers refine exact wording in the Review Queue before publishing.";
        } else {
            $rawText = '';
        }

        if (mb_strlen($rawText) < 20) {
            return response()->json([
                'message' => 'Please upload a PDF, image (JPG/PNG/WEBP/GIF), or text file — or paste at least 20 characters of chapter text.',
            ], 422);
        }

        $job = AiGenerationJob::create([
            'textbook_version_id' => $version->id,
            'submitted_by_user_id' => $request->user()->id,
            'chapter_title' => $validated['chapter_title'],
            'source_filename' => $sourceFilename,
            'source_pdf_path' => $sourcePdfPath,
            'source_type' => $sourceType,
            'raw_source_text' => $rawText,
            'target_language' => $validated['target_language'] ?? 'ar',
            'provider' => $provider,
            'model_name' => $provider === 'gemini' ? env('GEMINI_MODEL', 'gemini-2.0-flash') : 'school-tutoin-structured-v1',
            'status' => 'queued',
            'progress_pct' => 5,
        ]);

        $chapter = $this->pipeline->runJob($job);
        $chapter->load(['textbookVersion.textbook.board', 'textbookVersion.textbook.publisher', 'paragraphs.wordSpans', 'questions']);

        // Preserve every uploaded scanned PDF/Image page AS IT IS + build interactive word hotspots
        $sourcePages = $this->mediaGenerator->buildInteractiveSourcePages($chapter, $uploadedSourcesMeta);
        $chapter->update(['source_pages' => $sourcePages]);
        $chapter->refresh()->load(['textbookVersion.textbook.board', 'textbookVersion.textbook.publisher', 'paragraphs.wordSpans', 'questions']);

        $wordsMapped = $chapter->paragraphs->sum(fn ($p) => $p->wordSpans->count());

        return response()->json([
            'job' => $job->fresh(),
            'chapter' => $chapter,
            'pipeline_summary' => [
                'board_name' => $version->textbook?->board?->name,
                'publisher_name' => $version->textbook?->publisher?->name,
                'grade_level' => $version->textbook?->grade_level,
                'subject' => $version->textbook?->subject,
                'textbook_title' => $version->textbook?->title,
                'source_type' => $sourceType,
                'files_processed' => count($uploadedFiles),
                'extracted_characters' => mb_strlen($rawText),
                'paragraphs_count' => $chapter->paragraphs->count(),
                'words_mapped' => $wordsMapped,
                'questions_count' => $chapter->questions->count(),
                'cartoon_scenes_count' => count($chapter->cartoon_video_scenes ?? []),
                'audio_tracks_count' => count($chapter->audio_lesson['tracks'] ?? []),
                'cover_image_url' => $chapter->cover_image_url,
                'source_pdf_path' => $chapter->source_pdf_path,
            ],
        ], 201);
    }

    public function updateWordSpan(Request $request, WordSpan $wordSpan): JsonResponse
    {
        $this->authorizeReviewer($request);

        $validated = $request->validate([
            'ipa_phonetic' => ['nullable', 'string', 'max:120'],
            'meaning_en' => ['required', 'string', 'max:500'],
            'translations' => ['nullable', 'array'],
            'simple_example' => ['nullable', 'string', 'max:500'],
        ]);

        $wordSpan->update($validated);

        AuditLog::record('content.word_span_edited', $request->user()->id, null, WordSpan::class, $wordSpan->id);

        return response()->json(['word_span' => $wordSpan->fresh()]);
    }

    /**
     * Allows SaaS Admins / Teachers to visually calibrate or pin exact clickable
     * word hotspots directly on uploaded scanned PDF or Image textbook pages.
     */
    public function updatePageHotspots(Request $request, Chapter $chapter): JsonResponse
    {
        $this->authorizeReviewer($request);

        $validated = $request->validate([
            'source_pages' => ['required', 'array', 'min:1'],
            'source_pages.*.page_number' => ['required', 'integer', 'min:1'],
            'source_pages.*.file_url' => ['required', 'string', 'max:500'],
            'source_pages.*.file_type' => ['required', 'in:image,pdf'],
            'source_pages.*.pdf_page_index' => ['nullable', 'integer', 'min:1'],
            'source_pages.*.original_name' => ['nullable', 'string', 'max:200'],
            'source_pages.*.hotspots' => ['present', 'array'],
            'source_pages.*.hotspots.*.id' => ['required', 'string', 'max:80'],
            'source_pages.*.hotspots.*.word_span_id' => ['required', 'integer'],
            'source_pages.*.hotspots.*.surface_word' => ['required', 'string', 'max:120'],
            'source_pages.*.hotspots.*.x_pct' => ['required', 'numeric', 'min:0', 'max:100'],
            'source_pages.*.hotspots.*.y_pct' => ['required', 'numeric', 'min:0', 'max:100'],
            'source_pages.*.hotspots.*.w_pct' => ['required', 'numeric', 'min:1', 'max:100'],
            'source_pages.*.hotspots.*.h_pct' => ['required', 'numeric', 'min:1', 'max:100'],
        ]);

        $chapter->update(['source_pages' => $validated['source_pages']]);
        AuditLog::record('content.page_hotspots_calibrated', $request->user()->id, null, Chapter::class, $chapter->id);

        return response()->json(['chapter' => $chapter->fresh(['paragraphs.wordSpans'])]);
    }

    public function reviewChapter(Request $request, Chapter $chapter): JsonResponse
    {
        $this->authorizeReviewer($request);

        $validated = $request->validate([
            'decision' => ['required', 'in:approved,changes_requested,published,rejected'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'is_free_preview' => ['nullable', 'boolean'],
        ]);

        $newStatus = match ($validated['decision']) {
            'published' => 'published',
            'approved' => 'approved',
            'changes_requested' => 'draft',
            'rejected' => 'rejected',
        };

        $chapter->update([
            'review_status' => $newStatus,
            'reviewed_by_user_id' => $request->user()->id,
            'reviewed_at' => now(),
            'review_notes' => $validated['notes'] ?? null,
            'is_free_preview' => $validated['is_free_preview'] ?? $chapter->is_free_preview,
        ]);

        // Also publish parent textbook version if publishing a chapter
        if ($newStatus === 'published' && $chapter->textbookVersion && $chapter->textbookVersion->status !== 'published') {
            $chapter->textbookVersion->update([
                'status' => 'published',
                'published_at' => now(),
            ]);
        }

        ContentReview::create([
            'chapter_id' => $chapter->id,
            'reviewer_user_id' => $request->user()->id,
            'decision' => $validated['decision'],
            'notes' => $validated['notes'] ?? null,
            'created_at' => now(),
        ]);

        AuditLog::record('content.chapter_reviewed', $request->user()->id, null, Chapter::class, $chapter->id, ['decision' => $validated['decision']]);

        return response()->json(['chapter' => $chapter->fresh(['reviewer:id,name', 'reviews.reviewer:id,name'])]);
    }
}
