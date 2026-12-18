<?php

namespace Tests\Feature;

use App\Models\Chapter;
use App\Models\School;
use App\Models\TextbookVersion;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SchoolTutoinSaasTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_multicurrency_endpoint_returns_qar_default_and_gcc_international_currencies(): void
    {
        $this->getJson('/api/v1/currencies')
            ->assertOk()
            ->assertJsonPath('default', 'QAR')
            ->assertJsonCount(6, 'currencies');
    }

    public function test_unified_entitlement_grants_school_seat_student_paid_access_and_blocks_duplicate_billing(): void
    {
        $yusuf = User::where('email', 'yusuf.student@example.qa')->firstOrFail();
        Sanctum::actingAs($yusuf);

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.entitlement.has_paid_access', true)
            ->assertJsonPath('user.entitlement.source', 'school_license');

        $paidChapter = Chapter::where('slug', 'a-visit-to-doha-savings-bank')->firstOrFail();
        $this->getJson("/api/v1/chapters/{$paidChapter->id}")
            ->assertOk()
            ->assertJsonPath('chapter.title', 'A Visit to Doha Savings Bank');

        $this->postJson('/api/v1/billing/checkout', [
            'plan_code' => 'student_plus',
            'demo_instant_pay' => true,
        ])->assertStatus(409)
            ->assertJsonPath('already_entitled_via_school', true);
    }

    public function test_free_student_can_read_preview_chapter_with_arabic_and_is_blocked_from_paid_and_unpublished_chapters(): void
    {
        $omar = User::where('email', 'omar.free@example.qa')->firstOrFail();
        Sanctum::actingAs($omar);

        $freeChapter = Chapter::where('slug', 'the-little-bird-over-doha-pearl-garden')->firstOrFail();
        $paidChapter = Chapter::where('slug', 'a-visit-to-doha-savings-bank')->firstOrFail();
        $draftChapter = Chapter::where('slug', 'fractions-and-qatari-riyal-sharing')->firstOrFail();

        $this->getJson("/api/v1/chapters/{$freeChapter->id}")
            ->assertOk()
            ->assertJsonPath('chapter.paragraphs.0.word_spans.0.surface_word', 'beautiful')
            ->assertJsonPath('chapter.paragraphs.0.word_spans.0.translations.ar', 'جميل')
            ->assertJsonPath('chapter.paragraphs.0.word_spans.0.translations.ml', 'മനോഹരമായ');

        $this->getJson("/api/v1/chapters/{$paidChapter->id}")
            ->assertStatus(403)
            ->assertJsonPath('requires_upgrade', true);

        $this->getJson("/api/v1/chapters/{$draftChapter->id}")
            ->assertStatus(403)
            ->assertJsonPath('review_status', 'in_review');
    }

    public function test_strict_multi_tenant_school_isolation(): void
    {
        $dohaIntl = School::where('slug', 'doha-international-academy')->firstOrFail();
        $alWakrahPrincipal = User::where('email', 'principal@alwakrahbritish.edu.qa')->firstOrFail();

        Sanctum::actingAs($alWakrahPrincipal);

        $this->getJson("/api/v1/schools/{$dohaIntl->id}/dashboard")->assertStatus(403);
        $this->getJson("/api/v1/schools/{$dohaIntl->id}/students")->assertStatus(403);
        $this->getJson("/api/v1/schools/{$dohaIntl->id}/fees")->assertStatus(403);

        $dohaPrincipal = User::where('email', 'principal@dohaintl.edu.qa')->firstOrFail();
        Sanctum::actingAs($dohaPrincipal);
        $this->getJson("/api/v1/schools/{$dohaIntl->id}/dashboard")
            ->assertOk()
            ->assertJsonPath('school.code', 'DIA-DOH-01');
    }

    public function test_human_reviewed_ai_pipeline_generates_arabic_and_contextual_word_spans(): void
    {
        $admin = User::where('email', 'admin@schooltutoin.qa')->firstOrFail();
        $version = TextbookVersion::firstOrFail();

        Sanctum::actingAs($admin);

        $res = $this->postJson('/api/v1/admin/ai-jobs', [
            'textbook_version_id' => $version->id,
            'chapter_title' => 'Oasis Water & Solar Energy',
            'raw_source_text' => "A curious child walked along the grassy river bank in the bright morning sunlight.\n\nGreen trees near the water protect nature and release fresh oxygen.",
            'target_language' => 'ar',
            'provider' => 'demo',
        ])->assertCreated();

        $chapterId = $res->json('chapter.id');
        $this->assertEquals('in_review', $res->json('chapter.review_status'));
        $this->assertNotEmpty($res->json('chapter.cover_image_url'));
        $this->assertNotEmpty($res->json('chapter.revision_notes.key_points'));
        $this->assertNotEmpty($res->json('chapter.audio_lesson.tracks'));
        $this->assertNotEmpty($res->json('chapter.cartoon_video_scenes'));

        $spans = collect($res->json('chapter.paragraphs.0.word_spans'));
        $bankSpan = $spans->firstWhere('lemma', 'bank');
        $this->assertNotNull($bankSpan);
        $this->assertEquals('ضفة النهر', $bankSpan['translations']['ar']);

        $yusuf = User::where('email', 'yusuf.student@example.qa')->firstOrFail();
        Sanctum::actingAs($yusuf);
        $this->getJson("/api/v1/chapters/{$chapterId}")->assertStatus(403);

        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/admin/chapters/{$chapterId}/review", [
            'decision' => 'published',
            'notes' => 'Checked Arabic & English meanings.',
        ])->assertOk()->assertJsonPath('chapter.review_status', 'published');

        Sanctum::actingAs($yusuf);
        $this->getJson("/api/v1/chapters/{$chapterId}")->assertOk();
    }

    public function test_student_quiz_submission_and_parent_multi_child_dashboard(): void
    {
        $yusuf = User::where('email', 'yusuf.student@example.qa')->firstOrFail();
        $chapter = Chapter::with('questions')->where('slug', 'the-little-bird-over-doha-pearl-garden')->firstOrFail();

        Sanctum::actingAs($yusuf);
        $answers = [];
        foreach ($chapter->questions as $q) {
            $answers[(string) $q->id] = $q->correct_answer;
        }

        $this->postJson("/api/v1/chapters/{$chapter->id}/quiz", ['answers' => $answers])
            ->assertOk()
            ->assertJsonPath('score_pct', 100);

        $parent = User::where('email', 'khalid.parent@example.qa')->firstOrFail();
        Sanctum::actingAs($parent);

        $this->getJson('/api/v1/parent/dashboard')
            ->assertOk()
            ->assertJsonCount(2, 'children')
            ->assertJsonPath('children.0.learning_summary.avg_quiz_score_pct', 100)
            ->assertJsonStructure(['children' => [['learning_summary' => ['weak_topics', 'recent_vocabulary', 'effort_badges']]]]);
    }

    public function test_personal_ai_learning_companion_answers_in_arabic_and_blocks_unauthorized(): void
    {
        $yusuf = User::where('email', 'yusuf.student@example.qa')->firstOrFail();
        $chapter = Chapter::where('slug', 'the-little-bird-over-doha-pearl-garden')->firstOrFail();
        $draftChapter = Chapter::where('slug', 'fractions-and-qatari-riyal-sharing')->firstOrFail();

        Sanctum::actingAs($yusuf);

        $this->postJson("/api/v1/chapters/{$chapter->id}/tutor", [
            'question' => 'Explain beautiful in Arabic',
            'language' => 'ar',
        ])
            ->assertOk()
            ->assertJsonPath('grade_adapted_for', 'Year 4')
            ->assertJsonFragment(['grounded_source' => 'Paragraph 1 (Page 8)']);

        $this->postJson("/api/v1/chapters/{$draftChapter->id}/tutor", [
            'question' => 'Explain this paragraph',
        ])->assertStatus(403);
    }

    public function test_saas_admin_panel_full_crud_for_qatar_tenants_users_plans_and_boards(): void
    {
        $principal = User::where('email', 'principal@dohaintl.edu.qa')->firstOrFail();
        Sanctum::actingAs($principal);
        $this->getJson('/api/v1/admin/saas/dashboard')->assertStatus(403);

        $admin = User::where('email', 'admin@schooltutoin.qa')->firstOrFail();
        Sanctum::actingAs($admin);

        $this->getJson('/api/v1/admin/saas/dashboard')->assertOk();

        $school = School::where('slug', 'al-wakrah-british-school')->firstOrFail();
        $this->getJson("/api/v1/admin/saas/schools/{$school->id}")->assertOk();
        $this->patchJson("/api/v1/admin/saas/schools/{$school->id}", [
            'name' => 'Al Wakrah British International School',
            'code' => $school->code,
            'city' => 'Al Wakrah',
            'status' => 'active',
        ])->assertOk()->assertJsonPath('school.name', 'Al Wakrah British International School');
        $this->deleteJson("/api/v1/admin/saas/schools/{$school->id}")->assertOk();

        $this->deleteJson("/api/v1/admin/saas/users/{$admin->id}")->assertStatus(422);
        $uRes = $this->postJson('/api/v1/admin/saas/users', [
            'name' => 'Doha Reviewer',
            'email' => 'reviewer@schooltutoin.qa',
            'password' => 'Password123!',
            'role' => 'teacher',
        ])->assertCreated();
        $uid = $uRes->json('user.id');
        $this->getJson("/api/v1/admin/saas/users/{$uid}")->assertOk();
        $this->patchJson("/api/v1/admin/saas/users/{$uid}", ['name' => 'Lead Doha Reviewer'])->assertOk();
        $this->deleteJson("/api/v1/admin/saas/users/{$uid}")->assertOk();

        $pRes = $this->postJson('/api/v1/admin/saas/plans', [
            'code' => 'gcc_quarterly',
            'name' => 'GCC Quarterly',
            'audience' => 'individual',
            'billing_cycle' => 'monthly',
            'price_inr' => 79,
        ])->assertCreated();
        $pid = $pRes->json('plan.id');
        $this->patchJson("/api/v1/admin/saas/plans/{$pid}", ['price_inr' => 89])->assertOk();
        $this->deleteJson("/api/v1/admin/saas/plans/{$pid}")->assertOk();
    }

    public function test_chapterwise_pdf_file_upload_generates_cover_notes_audio_and_cartoon_video(): void
    {
        $admin = User::where('email', 'admin@schooltutoin.qa')->firstOrFail();
        $version = TextbookVersion::firstOrFail();

        Sanctum::actingAs($admin);

        $sampleText = "Sunlight gives green leaves energy to make food during photosynthesis.\n\nRoots absorb fresh water from the soil and release clean oxygen into the air.";
        $fakeFile = UploadedFile::fake()->createWithContent('chapter-photosynthesis.txt', $sampleText);

        $res = $this->post('/api/v1/admin/ai-jobs', [
            'textbook_version_id' => $version->id,
            'chapter_title' => 'Desert Plants & Photosynthesis',
            'target_language' => 'ar',
            'provider' => 'demo',
            'pdf_file' => $fakeFile,
        ], ['Accept' => 'application/json'])->assertCreated();

        $res->assertJsonPath('chapter.review_status', 'in_review')
            ->assertJsonStructure([
                'chapter' => [
                    'id',
                    'source_pdf_path',
                    'cover_image_url',
                    'revision_notes' => ['quick_summary', 'key_points', 'definitions_and_formulas', 'concept_map', 'exam_tips'],
                    'audio_lesson' => ['total_duration_sec', 'language', 'tracks'],
                    'cartoon_video_scenes',
                    'paragraphs',
                ],
            ]);

        $coverPath = public_path(ltrim((string) $res->json('chapter.cover_image_url'), '/'));
        $this->assertFileExists($coverPath);
        $this->assertGreaterThanOrEqual(2, count($res->json('chapter.cartoon_video_scenes')));
    }

    public function test_ai_studio_accepts_textbook_page_images_jpg_and_png(): void
    {
        $admin = User::where('email', 'admin@schooltutoin.qa')->firstOrFail();
        $version = TextbookVersion::firstOrFail();

        Sanctum::actingAs($admin);

        // Minimal valid 1x1 PNG binary so GD extension is not even required in tests
        $pngBinary = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $img1 = UploadedFile::fake()->createWithContent('page-1.png', $pngBinary);
        $img2 = UploadedFile::fake()->createWithContent('page-2.jpg', "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xFF\xD9");

        $res = $this->post('/api/v1/admin/ai-jobs', [
            'textbook_version_id' => $version->id,
            'chapter_title' => 'Qatar Mangroves Visual Scan',
            'target_language' => 'ar',
            'provider' => 'demo',
            'source_files' => [$img1, $img2],
            'raw_source_text' => 'Mangroves protect coastlines and create a natural habitat for flamingos.',
        ], ['Accept' => 'application/json'])->assertCreated();

        $res->assertJsonPath('job.source_type', 'image')
            ->assertJsonPath('chapter.review_status', 'in_review');
        $this->assertNotEmpty($res->json('chapter.source_pdf_path'));
        $this->assertCount(2, $res->json('chapter.source_pages'));
        $this->assertNotEmpty($res->json('chapter.cover_image_url'));
        $this->assertNotEmpty($res->json('chapter.cartoon_video_scenes'));

        // Verify admin can visually calibrate clickable word hotspots on the scanned page
        $chapterId = $res->json('chapter.id');
        $pages = $res->json('chapter.source_pages');
        $firstSpanId = $res->json('chapter.paragraphs.0.word_spans.0.id');
        if ($firstSpanId) {
            $pages[0]['hotspots'] = [[
                'id' => 'hs-calibrated-1',
                'word_span_id' => $firstSpanId,
                'surface_word' => $res->json('chapter.paragraphs.0.word_spans.0.surface_word'),
                'x_pct' => 24.5,
                'y_pct' => 38.2,
                'w_pct' => 14.0,
                'h_pct' => 4.2,
            ]];
            $this->patchJson("/api/v1/admin/chapters/{$chapterId}/page-hotspots", [
                'source_pages' => $pages,
            ])->assertOk()->assertJsonPath('chapter.source_pages.0.hotspots.0.x_pct', 24.5);
        }
    }

    public function test_ai_studio_auto_resolves_textbook_from_syllabus_publication_and_class(): void
    {
        $admin = User::where('email', 'admin@schooltutoin.qa')->firstOrFail();
        $board = \App\Models\Board::firstOrFail();
        $publisher = \App\Models\Publisher::firstOrFail();

        Sanctum::actingAs($admin);

        $res = $this->post('/api/v1/admin/ai-jobs', [
            'board_id' => $board->id,
            'publisher_id' => $publisher->id,
            'grade_level' => 'Grade 7',
            'subject' => 'Geography',
            'chapter_title' => 'Arabian Gulf Coastal Ecosystems',
            'target_language' => 'ar',
            'provider' => 'demo',
            'raw_source_text' => 'The Arabian Gulf has rich marine habitats that protect coral reefs and coastal mangrove forests around Qatar.',
        ], ['Accept' => 'application/json'])->assertCreated();

        $res->assertJsonPath('pipeline_summary.board_name', $board->name)
            ->assertJsonPath('pipeline_summary.publisher_name', $publisher->name)
            ->assertJsonPath('pipeline_summary.grade_level', 'Grade 7')
            ->assertJsonPath('pipeline_summary.subject', 'Geography')
            ->assertJsonPath('chapter.review_status', 'in_review');
    }

    public function test_web_v1_school_timetable_exams_report_card_parent_ack_notifications_and_trial(): void
    {
        $dohaIntl = School::where('slug', 'doha-international-academy')->firstOrFail();
        $principal = User::where('email', 'principal@dohaintl.edu.qa')->firstOrFail();
        $yusuf = User::where('email', 'yusuf.student@example.qa')->firstOrFail();
        $parent = User::where('email', 'khalid.parent@example.qa')->firstOrFail();
        $omar = User::where('email', 'omar.free@example.qa')->firstOrFail();

        Sanctum::actingAs($principal);

        // 1. Timetable listing & slot creation
        $this->getJson("/api/v1/schools/{$dohaIntl->id}/timetable")
            ->assertOk()
            ->assertJsonStructure(['slots']);

        $classroomId = \App\Models\Classroom::where('school_id', $dohaIntl->id)->firstOrFail()->id;
        $slotRes = $this->postJson("/api/v1/schools/{$dohaIntl->id}/timetable", [
            'classroom_id' => $classroomId,
            'day_of_week' => 'Sunday',
            'period_time' => '11:15 - 12:00',
            'subject' => 'Computer Science',
            'room' => 'ICT Lab',
        ])->assertCreated();
        $this->deleteJson("/api/v1/schools/{$dohaIntl->id}/timetable/{$slotRes->json('slot.id')}")->assertOk();

        // 2. Exam creation, marks entry, automatic notification, & report card
        $examRes = $this->postJson("/api/v1/schools/{$dohaIntl->id}/exams", [
            'classroom_id' => $classroomId,
            'title' => 'Midterm Science Quiz',
            'term' => 'Term 2',
            'subject' => 'Science',
            'exam_date' => now()->toDateString(),
            'max_marks' => 100,
            'passing_marks' => 40,
        ])->assertCreated();

        $examId = $examRes->json('exam.id');
        $this->postJson("/api/v1/schools/{$dohaIntl->id}/exams/{$examId}/marks", [
            'entries' => [
                ['student_user_id' => $yusuf->id, 'marks_obtained' => 94, 'remarks' => 'Outstanding'],
            ],
        ])->assertCreated();

        $this->getJson("/api/v1/schools/{$dohaIntl->id}/exams/report-card/{$yusuf->id}")
            ->assertOk()
            ->assertJsonStructure(['overall_pct', 'overall_grade', 'marks']);

        // 3. Parent notifications, diary acknowledgement & online fee payment
        Sanctum::actingAs($parent);
        $this->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('unread_count', fn ($v) => $v >= 1);
        $this->postJson('/api/v1/notifications/read-all')->assertOk();

        $diary = \App\Models\DiaryEntry::firstOrFail();
        $this->postJson("/api/v1/parent/diary/{$diary->id}/acknowledge", [
            'student_user_id' => $yusuf->id,
            'note' => 'Reviewed with Yusuf',
        ])->assertCreated();

        $invoice = \App\Models\FeeInvoice::where('student_user_id', $yusuf->id)->firstOrFail();
        $this->postJson("/api/v1/parent/fees/{$invoice->id}/pay")
            ->assertOk()
            ->assertJsonPath('invoice.status', 'paid');

        // 4. Student Adaptive Quiz & Free Trial
        Sanctum::actingAs($omar);
        $this->getJson('/api/v1/student/adaptive-quiz')
            ->assertOk()
            ->assertJsonStructure(['weak_topics', 'questions']);

        $trialRes = $this->postJson('/api/v1/billing/start-trial', ['plan_code' => 'student_plus'])
            ->assertCreated()
            ->assertJsonPath('subscription.status', 'trialing');

        $this->postJson("/api/v1/billing/subscriptions/{$trialRes->json('subscription.id')}/cancel")
            ->assertOk()
            ->assertJsonPath('subscription.status', 'cancelled');
    }

    public function test_tuition_center_textbooks_child_subscription_4day_revision_structured_tests_and_number_memory(): void
    {
        $tuitionCenter = School::where('slug', 'doha-smart-tuition-center')->firstOrFail();
        $tuitionAdmin = User::where('email', 'tuition@dohasmart.qa')->firstOrFail();
        $yusuf = User::where('email', 'yusuf.student@example.qa')->firstOrFail();

        Sanctum::actingAs($tuitionAdmin);

        // 1. Multi-publisher textbook selection per subscription
        $tbList = $this->getJson("/api/v1/schools/{$tuitionCenter->id}/textbooks")
            ->assertOk()
            ->assertJsonPath('organization_type', 'tuition_center')
            ->assertJsonPath('max_textbooks', 6);

        $firstTbId = $tbList->json('textbooks.0.id');
        $this->postJson("/api/v1/schools/{$tuitionCenter->id}/textbooks/toggle", [
            'textbook_id' => $firstTbId,
            'selected' => true,
        ])->assertOk();

        // 2. Child subscription through Tuition Center
        $batchId = \App\Models\Classroom::where('school_id', $tuitionCenter->id)->firstOrFail()->id;
        $subRes = $this->postJson("/api/v1/schools/{$tuitionCenter->id}/tuition/subscribe-child", [
            'child_name' => 'Rayan Al-Mansoor',
            'child_email' => 'rayan.tuition@example.qa',
            'parent_name' => 'Nasser Al-Mansoor',
            'parent_email' => 'nasser.parent@example.qa',
            'classroom_id' => $batchId,
            'subscription_fee_qar' => 180,
        ])->assertCreated();

        $subRes->assertJsonPath('seat_allocated', true)
            ->assertJsonPath('entitlement.has_paid_access', true)
            ->assertJsonPath('invoice.status', 'paid');

        // 3. Number & Year memory facts + 4-Day Spaced Concept Revision + 4-Tier Structured Tests
        Sanctum::actingAs($yusuf);
        $sciChapter = Chapter::where('slug', 'photosynthesis-solar-energy-desert-plants')->firstOrFail();
        $chRes = $this->getJson("/api/v1/chapters/{$sciChapter->id}")->assertOk();
        $this->assertNotEmpty($chRes->json('chapter.number_facts'));

        $revRes = $this->getJson('/api/v1/student/revisions')
            ->assertOk()
            ->assertJsonStructure(['due_today', 'upcoming_4day', 'test_history']);
        $firstRevId = $revRes->json('due_today.0.id');
        $this->assertNotNull($firstRevId);
        $this->postJson("/api/v1/student/revisions/{$firstRevId}/complete")->assertOk();

        // 4. Weekly Speed Revision -> Weekly Class Test -> Half-Yearly -> Semester
        foreach (['weekly_speed_revision', 'weekly_class_test', 'half_yearly', 'semester'] as $type) {
            $tRes = $this->getJson("/api/v1/student/structured-tests/{$type}")
                ->assertOk()
                ->assertJsonPath('test_type', $type);
            $answers = [];
            foreach ($tRes->json('questions') as $q) {
                $answers[(string) $q['id']] = $q['correct_answer'];
            }
            $this->postJson('/api/v1/student/structured-tests/submit', [
                'test_type' => $type,
                'title' => $tRes->json('title'),
                'answers' => $answers,
                'duration_seconds' => 45,
            ])->assertCreated()->assertJsonPath('score_pct', 100);
        }
    }
}
