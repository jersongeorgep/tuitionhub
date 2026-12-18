<?php

use App\Http\Controllers\Api\AdminContentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\CurriculumController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ParentController;
use App\Http\Controllers\Api\SaasAdminController;
use App\Http\Controllers\Api\SchoolErpController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public endpoints
    Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'School Tutoin Qatar SaaS API', 'version' => '1.1.0', 'default_currency' => 'QAR']));
    Route::get('/currencies', fn () => response()->json(['default' => 'QAR', 'currencies' => \App\Services\CurrencyService::all()]));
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

        // In-App Notifications Center
        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

        // Student Learning Studio & Interactive Chapter Reader
        Route::get('/student/dashboard', [CurriculumController::class, 'studentDashboard']);
        Route::get('/student/catalog', [CurriculumController::class, 'catalog']);
        Route::get('/student/adaptive-quiz', [CurriculumController::class, 'adaptiveQuiz']);
        Route::get('/student/revisions', [CurriculumController::class, 'dailyRevisions']);
        Route::post('/student/revisions/{revision}/complete', [CurriculumController::class, 'completeRevision']);
        Route::get('/student/structured-tests/{testType}', [CurriculumController::class, 'generateStructuredTest']);
        Route::post('/student/structured-tests/submit', [CurriculumController::class, 'submitStructuredTest']);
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
        Route::post('/parent/diary/{entry}/acknowledge', [ParentController::class, 'acknowledgeDiary']);
        Route::post('/parent/fees/{invoice}/pay', [ParentController::class, 'payFeeInvoice']);

        // Hybrid Billing & Subscriptions
        Route::get('/billing/status', [BillingController::class, 'status']);
        Route::post('/billing/checkout', [BillingController::class, 'checkout']);
        Route::post('/billing/verify', [BillingController::class, 'verify']);
        Route::post('/billing/start-trial', [BillingController::class, 'startTrial']);
        Route::post('/billing/subscriptions/{subscription}/cancel', [BillingController::class, 'cancelSubscription']);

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
            Route::get('/timetable', [SchoolErpController::class, 'listTimetable']);
            Route::post('/timetable', [SchoolErpController::class, 'createTimetableSlot']);
            Route::delete('/timetable/{slot}', [SchoolErpController::class, 'deleteTimetableSlot']);
            Route::get('/exams', [SchoolErpController::class, 'listExams']);
            Route::post('/exams', [SchoolErpController::class, 'createExam']);
            Route::post('/exams/{exam}/marks', [SchoolErpController::class, 'saveExamMarks']);
            Route::get('/exams/report-card/{student}', [SchoolErpController::class, 'studentReportCard']);
            Route::get('/textbooks', [SchoolErpController::class, 'listTextbooks']);
            Route::post('/textbooks/toggle', [SchoolErpController::class, 'toggleTextbook']);
            Route::post('/tuition/subscribe-child', [SchoolErpController::class, 'enrollChildWithCenterSubscription']);
        });

        // Platform Admin & Human-Reviewed AI Content Studio
        Route::prefix('/admin')->group(function () {
            Route::get('/overview', [AdminContentController::class, 'overview']);
            Route::post('/schools', [AdminContentController::class, 'createSchool']);
            Route::get('/review-queue', [AdminContentController::class, 'reviewQueue']);
            Route::get('/ai-jobs', [AdminContentController::class, 'listAiJobs']);
            Route::post('/ai-jobs', [AdminContentController::class, 'submitAiJob']);
            Route::patch('/word-spans/{wordSpan}', [AdminContentController::class, 'updateWordSpan']);
            Route::patch('/chapters/{chapter}/page-hotspots', [AdminContentController::class, 'updatePageHotspots']);
            Route::post('/chapters/{chapter}/review', [AdminContentController::class, 'reviewChapter']);

            // Super-Admin SaaS Control Plane (Full Add / View / Edit / Delete CRUD)
            Route::get('/saas/dashboard', [SaasAdminController::class, 'dashboard']);

            Route::get('/saas/schools/{school}', [SaasAdminController::class, 'showSchool']);
            Route::patch('/saas/schools/{school}', [SaasAdminController::class, 'updateSchool']);
            Route::delete('/saas/schools/{school}', [SaasAdminController::class, 'deleteSchool']);
            Route::patch('/saas/schools/{school}/status', [SaasAdminController::class, 'updateSchoolStatus']);
            Route::patch('/saas/schools/{school}/license', [SaasAdminController::class, 'updateSchoolLicense']);

            Route::get('/saas/users/{user}', [SaasAdminController::class, 'showUser']);
            Route::post('/saas/users', [SaasAdminController::class, 'createUser']);
            Route::patch('/saas/users/{user}', [SaasAdminController::class, 'updateUser']);
            Route::delete('/saas/users/{user}', [SaasAdminController::class, 'deleteUser']);

            Route::post('/saas/plans', [SaasAdminController::class, 'createPlan']);
            Route::patch('/saas/plans/{plan}', [SaasAdminController::class, 'updatePlan']);
            Route::delete('/saas/plans/{plan}', [SaasAdminController::class, 'deletePlan']);

            Route::post('/saas/boards', [SaasAdminController::class, 'createBoard']);
            Route::patch('/saas/boards/{board}', [SaasAdminController::class, 'updateBoard']);
            Route::delete('/saas/boards/{board}', [SaasAdminController::class, 'deleteBoard']);

            Route::post('/saas/publishers', [SaasAdminController::class, 'createPublisher']);
            Route::patch('/saas/publishers/{publisher}', [SaasAdminController::class, 'updatePublisher']);
            Route::delete('/saas/publishers/{publisher}', [SaasAdminController::class, 'deletePublisher']);

            Route::post('/saas/textbooks', [SaasAdminController::class, 'createTextbook']);
            Route::patch('/saas/textbooks/{textbook}', [SaasAdminController::class, 'updateTextbook']);
            Route::delete('/saas/textbooks/{textbook}', [SaasAdminController::class, 'deleteTextbook']);

            Route::patch('/saas/chapters/{chapter}', [SaasAdminController::class, 'updateChapter']);
            Route::delete('/saas/chapters/{chapter}', [SaasAdminController::class, 'deleteChapter']);
        });
    });
});
