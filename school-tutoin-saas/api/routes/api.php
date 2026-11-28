<?php

use App\Http\Controllers\Api\AdminContentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\CurriculumController;
use App\Http\Controllers\Api\ParentController;
use App\Http\Controllers\Api\SaasAdminController;
use App\Http\Controllers\Api\SchoolErpController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public endpoints
    Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'School Tutoin SaaS API', 'version' => '1.0.0']));
    Route::get('/plans', [BillingController::class, 'plans']);
    Route::get('/curriculum/catalog', [CurriculumController::class, 'catalog']);

    // Authentication
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);
    Route::post('/auth/demo-login', [AuthController::class, 'demoLogin']);

    // Authenticated SaaS endpoints
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        // Student Learning Studio & Interactive Chapter Reader
        Route::get('/student/dashboard', [CurriculumController::class, 'studentDashboard']);
        Route::get('/student/catalog', [CurriculumController::class, 'catalog']);
        Route::get('/chapters/{chapter}', [CurriculumController::class, 'showChapter']);
        Route::post('/chapters/{chapter}/progress', [CurriculumController::class, 'recordProgress']);
        Route::post('/chapters/{chapter}/quiz', [CurriculumController::class, 'submitQuiz']);
        Route::post('/chapters/{chapter}/tutor', [CurriculumController::class, 'askTutor']);

        // Personal Vocabulary Notebook
        Route::get('/student/vocabulary', [CurriculumController::class, 'listVocabulary']);
        Route::post('/student/vocabulary', [CurriculumController::class, 'saveVocabulary']);
        Route::patch('/student/vocabulary/{entry}', [CurriculumController::class, 'updateVocabulary']);
        Route::delete('/student/vocabulary/{entry}', [CurriculumController::class, 'deleteVocabulary']);

        // Parent Multi-Child Portal
        Route::get('/parent/dashboard', [ParentController::class, 'dashboard']);
        Route::post('/parent/children', [ParentController::class, 'addChild']);

        // Hybrid Billing & Subscriptions
        Route::get('/billing/status', [BillingController::class, 'status']);
        Route::post('/billing/checkout', [BillingController::class, 'checkout']);
        Route::post('/billing/verify', [BillingController::class, 'verify']);

        // Multi-Tenant School Management Workspace (strictly scoped per {school})
        Route::prefix('/schools/{school}')->group(function () {
            Route::get('/dashboard', [SchoolErpController::class, 'dashboard']);
            Route::post('/classrooms', [SchoolErpController::class, 'createClassroom']);
            Route::get('/students', [SchoolErpController::class, 'listStudents']);
            Route::post('/students', [SchoolErpController::class, 'enrollStudent']);
            Route::post('/students/import-csv', [SchoolErpController::class, 'importStudentsCsv']);
            Route::get('/attendance', [SchoolErpController::class, 'listAttendance']);
            Route::post('/attendance', [SchoolErpController::class, 'markAttendance']);
            Route::post('/diary', [SchoolErpController::class, 'createDiaryEntry']);
            Route::post('/notices', [SchoolErpController::class, 'createNotice']);
            Route::get('/fees', [SchoolErpController::class, 'listFees']);
            Route::post('/fees', [SchoolErpController::class, 'createFeeInvoice']);
            Route::post('/fees/{invoice}/mark-paid', [SchoolErpController::class, 'markFeePaid']);
        });

        // Platform Admin & Human-Reviewed AI Content Studio
        Route::prefix('/admin')->group(function () {
            Route::get('/overview', [AdminContentController::class, 'overview']);
            Route::post('/schools', [AdminContentController::class, 'createSchool']);
            Route::get('/review-queue', [AdminContentController::class, 'reviewQueue']);
            Route::get('/ai-jobs', [AdminContentController::class, 'listAiJobs']);
            Route::post('/ai-jobs', [AdminContentController::class, 'submitAiJob']);
            Route::patch('/word-spans/{wordSpan}', [AdminContentController::class, 'updateWordSpan']);
            Route::post('/chapters/{chapter}/review', [AdminContentController::class, 'reviewChapter']);

            // Super-Admin SaaS Control Plane
            Route::get('/saas/dashboard', [SaasAdminController::class, 'dashboard']);
            Route::patch('/saas/schools/{school}/status', [SaasAdminController::class, 'updateSchoolStatus']);
            Route::patch('/saas/schools/{school}/license', [SaasAdminController::class, 'updateSchoolLicense']);
            Route::post('/saas/users', [SaasAdminController::class, 'createUser']);
            Route::patch('/saas/users/{user}', [SaasAdminController::class, 'updateUser']);
            Route::post('/saas/plans', [SaasAdminController::class, 'createPlan']);
            Route::patch('/saas/plans/{plan}', [SaasAdminController::class, 'updatePlan']);
            Route::post('/saas/boards', [SaasAdminController::class, 'createBoard']);
            Route::post('/saas/publishers', [SaasAdminController::class, 'createPublisher']);
            Route::post('/saas/textbooks', [SaasAdminController::class, 'createTextbook']);
        });
    });
});
