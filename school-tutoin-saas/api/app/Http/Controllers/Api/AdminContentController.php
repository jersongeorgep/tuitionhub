<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiGenerationJob;
use App\Models\AuditLog;
use App\Models\Chapter;
use App\Models\ContentReview;
use App\Models\Plan;
use App\Models\School;
use App\Models\SchoolLicense;
use App\Models\Subscription;
use App\Models\TextbookVersion;
use App\Models\User;
use App\Models\WordSpan;
use App\Services\AiContentPipelineService;
use App\Services\PdfTextExtractorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AdminContentController extends Controller
{
    public function __construct(
        private readonly AiContentPipelineService $pipeline,
        private readonly PdfTextExtractorService $pdfExtractor,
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

        $validated = $request->validate([
            'textbook_version_id' => ['required', 'exists:textbook_versions,id'],
            'chapter_title' => ['required', 'string', 'max:180'],
            'pdf_file' => ['nullable', 'file', 'mimes:pdf,txt', 'max:20480'],
            'raw_source_text' => ['nullable', 'string'],
            'source_filename' => ['nullable', 'string', 'max:160'],
            'target_language' => ['nullable', 'in:ar,ml,hi,en'],
            'provider' => ['nullable', 'in:demo,gemini,openai'],
        ]);

        $rawText = trim((string) ($validated['raw_source_text'] ?? ''));
        $sourceFilename = $validated['source_filename'] ?? 'chapter-upload.pdf';
        $sourcePdfPath = null;
        $sourceType = 'text';

        if ($request->hasFile('pdf_file')) {
            $pdfResult = $this->pdfExtractor->storeAndExtract($request->file('pdf_file'));
            $sourcePdfPath = $pdfResult['stored_path'];
            $sourceFilename = $pdfResult['original_name'];
            $sourceType = 'pdf';

            if ($pdfResult['extracted_text'] !== '') {
                $rawText = $pdfResult['extracted_text'];
            } elseif ($rawText === '') {
                // Scanned/image-only PDF fallback so admin can still generate & refine in Teacher Review
                $rawText = "Chapter: {$validated['chapter_title']}.\n\nThis uploaded textbook PDF ({$sourceFilename}, {$pdfResult['page_count']} page(s)) contains scanned imagery. Review and refine the extracted learning text, key vocabulary, revision notes, audio narration, and cartoon storyboard before publishing.";
            }
        }

        if (mb_strlen($rawText) < 20) {
            return response()->json([
                'message' => 'Please upload a readable chapter PDF/TXT file or paste at least 20 characters of chapter text.',
            ], 422);
        }

        $job = AiGenerationJob::create([
            'textbook_version_id' => $validated['textbook_version_id'],
            'submitted_by_user_id' => $request->user()->id,
            'chapter_title' => $validated['chapter_title'],
            'source_filename' => $sourceFilename,
            'source_pdf_path' => $sourcePdfPath,
            'source_type' => $sourceType,
            'raw_source_text' => $rawText,
            'target_language' => $validated['target_language'] ?? 'ar',
            'provider' => $validated['provider'] ?? 'demo',
            'model_name' => ($validated['provider'] ?? 'demo') === 'gemini' ? env('GEMINI_MODEL', 'gemini-2.0-flash') : 'school-tutoin-structured-v1',
            'status' => 'queued',
            'progress_pct' => 5,
        ]);

        $chapter = $this->pipeline->runJob($job);

        return response()->json([
            'job' => $job->fresh(),
            'chapter' => $chapter,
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
