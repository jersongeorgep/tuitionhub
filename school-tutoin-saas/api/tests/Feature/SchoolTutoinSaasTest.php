<?php

namespace Tests\Feature;

use App\Models\Chapter;
use App\Models\School;
use App\Models\TextbookVersion;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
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

    public function test_unified_entitlement_grants_school_seat_student_paid_access_and_blocks_duplicate_billing(): void
    {
        $aarav = User::where('email', 'aarav.student@example.com')->firstOrFail();
        Sanctum::actingAs($aarav);

        // Aarav gets full paid access via St. Mary's School License
        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.entitlement.has_paid_access', true)
            ->assertJsonPath('user.entitlement.source', 'school_license');

        // Aarav can open a paid chapter (Chapter 2)
        $paidChapter = Chapter::where('slug', 'a-visit-to-the-town-bank')->firstOrFail();
        $this->getJson("/api/v1/chapters/{$paidChapter->id}")
            ->assertOk()
            ->assertJsonPath('chapter.title', 'A Visit to the Town Bank');

        // Duplicate individual billing is prevented
        $this->postJson('/api/v1/billing/checkout', [
            'plan_code' => 'student_plus',
            'demo_instant_pay' => true,
        ])->assertStatus(409)
            ->assertJsonPath('already_entitled_via_school', true);
    }

    public function test_free_student_can_read_preview_chapter_but_is_blocked_from_paid_and_unpublished_chapters(): void
    {
        $rohan = User::where('email', 'rohan.free@example.com')->firstOrFail();
        Sanctum::actingAs($rohan);

        $freeChapter = Chapter::where('slug', 'the-little-bird-and-the-garden')->firstOrFail();
        $paidChapter = Chapter::where('slug', 'a-visit-to-the-town-bank')->firstOrFail();
        $draftChapter = Chapter::where('slug', 'fractions-in-everyday-life')->firstOrFail();

        $this->getJson("/api/v1/chapters/{$freeChapter->id}")
            ->assertOk()
            ->assertJsonPath('chapter.paragraphs.0.word_spans.0.surface_word', 'beautiful')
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
        $stMarys = School::where('slug', 'st-marys-public-kochi')->firstOrFail();
        $greenValleyPrincipal = User::where('email', 'principal@greenvalley.edu.in')->firstOrFail();

        Sanctum::actingAs($greenValleyPrincipal);

        // Principal of School #2 MUST be blocked from School #1 ERP endpoints
        $this->getJson("/api/v1/schools/{$stMarys->id}/dashboard")->assertStatus(403);
        $this->getJson("/api/v1/schools/{$stMarys->id}/students")->assertStatus(403);
        $this->getJson("/api/v1/schools/{$stMarys->id}/fees")->assertStatus(403);

        // School #1 Principal succeeds on their own school
        $stMarysPrincipal = User::where('email', 'principal@stmarys.edu.in')->firstOrFail();
        Sanctum::actingAs($stMarysPrincipal);
        $this->getJson("/api/v1/schools/{$stMarys->id}/dashboard")
            ->assertOk()
            ->assertJsonPath('school.code', 'SMPS-KOC-01');
    }

    public function test_human_reviewed_ai_pipeline_generates_contextual_word_spans_and_gates_until_published(): void
    {
        $admin = User::where('email', 'admin@schooltutoin.app')->firstOrFail();
        $version = TextbookVersion::firstOrFail();

        Sanctum::actingAs($admin);

        $res = $this->postJson('/api/v1/admin/ai-jobs', [
            'textbook_version_id' => $version->id,
            'chapter_title' => 'Rivers and Energy of Kerala',
            'raw_source_text' => "A curious child walked along the grassy river bank in the bright morning sunlight.\n\nGreen trees near the water protect nature and release fresh oxygen.",
            'target_language' => 'ml',
            'provider' => 'demo',
        ])->assertCreated();

        $chapterId = $res->json('chapter.id');
        $this->assertEquals('in_review', $res->json('chapter.review_status'));

        // Verify contextual disambiguation: "bank" in river context gets river bank meaning!
        $spans = collect($res->json('chapter.paragraphs.0.word_spans'));
        $bankSpan = $spans->firstWhere('lemma', 'bank');
        $this->assertNotNull($bankSpan);
        $this->assertStringContainsString('river', strtolower($bankSpan['meaning_en']));
        $this->assertEquals('നദീതീരം', $bankSpan['translations']['ml']);

        // Student cannot view chapter before teacher publishes
        $aarav = User::where('email', 'aarav.student@example.com')->firstOrFail();
        Sanctum::actingAs($aarav);
        $this->getJson("/api/v1/chapters/{$chapterId}")->assertStatus(403);

        // Teacher/Admin approves & publishes chapter
        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/admin/chapters/{$chapterId}/review", [
            'decision' => 'published',
            'notes' => 'Checked Malayalam meanings and quiz questions.',
        ])->assertOk()->assertJsonPath('chapter.review_status', 'published');

        // Now Aarav can read the published chapter!
        Sanctum::actingAs($aarav);
        $this->getJson("/api/v1/chapters/{$chapterId}")->assertOk();
    }

    public function test_student_quiz_submission_and_parent_multi_child_dashboard(): void
    {
        $aarav = User::where('email', 'aarav.student@example.com')->firstOrFail();
        $chapter = Chapter::with('questions')->where('slug', 'the-little-bird-and-the-garden')->firstOrFail();

        Sanctum::actingAs($aarav);
        $answers = [];
        foreach ($chapter->questions as $q) {
            $answers[(string) $q->id] = $q->correct_answer;
        }

        $this->postJson("/api/v1/chapters/{$chapter->id}/quiz", ['answers' => $answers])
            ->assertOk()
            ->assertJsonPath('score_pct', 100);

        $parent = User::where('email', 'meera.parent@example.com')->firstOrFail();
        Sanctum::actingAs($parent);

        $this->getJson('/api/v1/parent/dashboard')
            ->assertOk()
            ->assertJsonCount(2, 'children')
            ->assertJsonPath('children.0.learning_summary.avg_quiz_score_pct', 100)
            ->assertJsonStructure(['children' => [['learning_summary' => ['weak_topics', 'recent_vocabulary', 'effort_badges']]]]);
    }

    public function test_personal_ai_learning_companion_answers_from_approved_chapter_and_blocks_unauthorized(): void
    {
        $aarav = User::where('email', 'aarav.student@example.com')->firstOrFail();
        $chapter = Chapter::where('slug', 'the-little-bird-and-the-garden')->firstOrFail();
        $draftChapter = Chapter::where('slug', 'fractions-in-everyday-life')->firstOrFail();

        Sanctum::actingAs($aarav);

        $this->postJson("/api/v1/chapters/{$chapter->id}/tutor", [
            'question' => 'Explain beautiful in simple words',
            'language' => 'ml',
        ])
            ->assertOk()
            ->assertJsonPath('grade_adapted_for', 'Class 4')
            ->assertJsonFragment(['grounded_source' => 'Paragraph 1 (Page 8)']);

        // Unpublished chapter tutor access must be blocked for students
        $this->postJson("/api/v1/chapters/{$draftChapter->id}/tutor", [
            'question' => 'Explain this paragraph',
        ])->assertStatus(403);
    }

    public function test_saas_admin_panel_manages_tenants_users_plans_catalog_and_blocks_non_superadmins(): void
    {
        // Non-platform-admin (even a school principal) MUST be blocked from SaaS Control Plane
        $principal = User::where('email', 'principal@stmarys.edu.in')->firstOrFail();
        Sanctum::actingAs($principal);
        $this->getJson('/api/v1/admin/saas/dashboard')->assertStatus(403);

        // Platform Admin succeeds across tenant, user, plan & catalog operations
        $admin = User::where('email', 'admin@schooltutoin.app')->firstOrFail();
        Sanctum::actingAs($admin);

        $this->getJson('/api/v1/admin/saas/dashboard')
            ->assertOk()
            ->assertJsonStructure([
                'metrics' => ['mrr_inr', 'arr_inr', 'schools_total', 'users_total'],
                'schools',
                'users',
                'plans',
                'payments',
                'boards',
                'publishers',
                'textbooks',
                'audit_logs',
            ]);

        $school = School::where('slug', 'green-valley-bengaluru')->firstOrFail();
        $this->patchJson("/api/v1/admin/saas/schools/{$school->id}/status", ['status' => 'active'])
            ->assertOk()
            ->assertJsonPath('school.status', 'active');

        $this->patchJson("/api/v1/admin/saas/schools/{$school->id}/license", [
            'plan_code' => 'school_erp_complete',
            'seat_quota' => 300,
            'status' => 'active',
        ])->assertOk()->assertJsonPath('license.seat_quota', 300);

        $boardRes = $this->postJson('/api/v1/admin/saas/boards', [
            'name' => 'ICSE',
            'code' => 'ICSE_CISCE',
            'region' => 'All India',
        ])->assertCreated()->assertJsonPath('board.code', 'ICSE_CISCE');

        $boardId = $boardRes->json('board.id');
        $this->patchJson("/api/v1/admin/saas/boards/{$boardId}", [
            'name' => 'CISCE ICSE',
            'code' => 'ICSE_CISCE',
            'region' => 'India',
        ])->assertOk()->assertJsonPath('board.name', 'CISCE ICSE');
        $this->deleteJson("/api/v1/admin/saas/boards/{$boardId}")->assertOk();

        // Full School View, Edit, Delete
        $this->getJson("/api/v1/admin/saas/schools/{$school->id}")->assertOk()->assertJsonPath('school.id', $school->id);
        $this->patchJson("/api/v1/admin/saas/schools/{$school->id}", [
            'name' => 'Green Valley International Academy',
            'code' => $school->code,
            'city' => 'Bengaluru',
            'status' => 'active',
        ])->assertOk()->assertJsonPath('school.name', 'Green Valley International Academy');
        $this->deleteJson("/api/v1/admin/saas/schools/{$school->id}")->assertOk();

        // Full User Add, View, Edit, Delete + Self-Delete Guard
        $this->deleteJson("/api/v1/admin/saas/users/{$admin->id}")->assertStatus(422);
        $uRes = $this->postJson('/api/v1/admin/saas/users', [
            'name' => 'Temp Reviewer',
            'email' => 'temp.reviewer@schooltutoin.app',
            'password' => 'Password123!',
            'role' => 'teacher',
        ])->assertCreated();
        $uid = $uRes->json('user.id');
        $this->getJson("/api/v1/admin/saas/users/{$uid}")->assertOk()->assertJsonPath('user.email', 'temp.reviewer@schooltutoin.app');
        $this->patchJson("/api/v1/admin/saas/users/{$uid}", ['name' => 'Senior Reviewer'])->assertOk()->assertJsonPath('user.name', 'Senior Reviewer');
        $this->deleteJson("/api/v1/admin/saas/users/{$uid}")->assertOk();

        // Plan Add, Edit, Delete
        $pRes = $this->postJson('/api/v1/admin/saas/plans', [
            'code' => 'test_quarterly',
            'name' => 'Quarterly Test',
            'audience' => 'individual',
            'billing_cycle' => 'monthly',
            'price_inr' => 299,
        ])->assertCreated();
        $pid = $pRes->json('plan.id');
        $this->patchJson("/api/v1/admin/saas/plans/{$pid}", ['name' => 'Quarterly Pro', 'price_inr' => 349])->assertOk()->assertJsonPath('plan.price_inr', 349);
        $this->deleteJson("/api/v1/admin/saas/plans/{$pid}")->assertOk();
    }
}
