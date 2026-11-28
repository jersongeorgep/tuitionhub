<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Board;
use App\Models\Chapter;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Publisher;
use App\Models\School;
use App\Models\SchoolLicense;
use App\Models\Subscription;
use App\Models\Textbook;
use App\Models\TextbookVersion;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SaasAdminController extends Controller
{
    private function requirePlatformAdmin(Request $request): void
    {
        abort_unless(
            $request->user()?->role === 'platform_admin',
            403,
            'Super-Admin (platform_admin) access required.'
        );
    }

    public function dashboard(Request $request): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $activeIndividualSubs = Subscription::with(['plan', 'student:id,name,grade_level', 'payer:id,name,email'])
            ->whereIn('status', ['active', 'trialing'])
            ->where('ends_at', '>', now())
            ->latest()
            ->get();

        $activeSchoolLicenses = SchoolLicense::with(['school:id,name,code,city,status', 'plan'])
            ->whereIn('status', ['pilot', 'active'])
            ->where('ends_at', '>', now())
            ->get();

        $individualMrr = (int) $activeIndividualSubs->sum(fn ($s) => $s->plan?->billing_cycle === 'annual'
            ? round(($s->plan?->price_inr ?? 0) / 12)
            : ($s->plan?->price_inr ?? 0));
        $schoolMrr = (int) round($activeSchoolLicenses->sum('contract_amount_inr') / 12);
        $totalMrr = $individualMrr + $schoolMrr;

        $totalQuota = (int) $activeSchoolLicenses->sum('seat_quota');
        $totalSeatsUsed = (int) $activeSchoolLicenses->sum('seats_used');

        return response()->json([
            'metrics' => [
                'mrr_inr' => $totalMrr,
                'arr_inr' => $totalMrr * 12,
                'individual_mrr_inr' => $individualMrr,
                'school_mrr_inr' => $schoolMrr,
                'schools_total' => School::count(),
                'schools_active' => School::whereIn('status', ['active', 'pilot'])->count(),
                'users_total' => User::count(),
                'students_total' => User::where('role', 'student')->count(),
                'teachers_total' => User::where('role', 'teacher')->count(),
                'parents_total' => User::where('role', 'parent')->count(),
                'active_individual_subs' => $activeIndividualSubs->count(),
                'active_school_seats' => $totalSeatsUsed,
                'total_seat_quota' => $totalQuota,
                'chapters_published' => Chapter::where('review_status', 'published')->count(),
                'chapters_pending_review' => Chapter::whereIn('review_status', ['draft', 'in_review'])->count(),
                'payments_collected_inr' => (int) Payment::where('status', 'paid')->sum('amount_inr'),
            ],
            'schools' => School::with(['licenses.plan'])->withCount('memberships')->latest()->get(),
            'users' => User::with('schools:id,name,code')->latest()->limit(100)->get([
                'id', 'name', 'email', 'role', 'phone', 'grade_level', 'preferred_language', 'is_active', 'created_at',
            ]),
            'plans' => Plan::orderBy('audience')->orderBy('price_inr')->get(),
            'subscriptions' => Subscription::with(['plan:id,name,code,price_inr,billing_cycle', 'student:id,name,grade_level', 'payer:id,name,email'])
                ->latest()
                ->limit(50)
                ->get(),
            'payments' => Payment::with(['user:id,name,email', 'school:id,name'])
                ->latest()
                ->limit(50)
                ->get(),
            'boards' => Board::withCount('textbooks')->orderBy('name')->get(),
            'publishers' => Publisher::withCount('textbooks')->orderBy('name')->get(),
            'textbooks' => Textbook::with(['board:id,name', 'publisher:id,name,license_type', 'versions'])->latest()->get(),
            'audit_logs' => AuditLog::with(['actor:id,name,email,role'])->latest('created_at')->limit(40)->get(),
        ]);
    }

    public function updateSchoolStatus(Request $request, School $school): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['pilot', 'active', 'suspended'])],
            'is_verified' => ['nullable', 'boolean'],
        ]);

        $school->update([
            'status' => $validated['status'],
            'is_verified' => $validated['is_verified'] ?? $school->is_verified,
        ]);

        AuditLog::record(
            'saas_admin.school_status_updated',
            $request->user()->id,
            $school->id,
            School::class,
            $school->id,
            ['status' => $validated['status']]
        );

        return response()->json(['school' => $school->fresh(['licenses.plan'])]);
    }

    public function updateSchoolLicense(Request $request, School $school): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'plan_code' => ['required', 'exists:plans,code'],
            'seat_quota' => ['required', 'integer', 'min:10', 'max:25000'],
            'status' => ['required', Rule::in(['pilot', 'active', 'expired', 'suspended'])],
            'extend_months' => ['nullable', 'integer', 'min:1', 'max:36'],
        ]);

        $plan = Plan::where('code', $validated['plan_code'])->firstOrFail();
        $license = $school->licenses()->latest()->first();

        $endsAt = now()->addMonths($validated['extend_months'] ?? 12);
        $contractAmount = ($plan->per_student_annual_inr ?? 200) * $validated['seat_quota'];

        if ($license) {
            $license->update([
                'plan_id' => $plan->id,
                'seat_quota' => max($license->seats_used, $validated['seat_quota']),
                'includes_erp' => $plan->includes_erp,
                'status' => $validated['status'],
                'ends_at' => $endsAt,
                'contract_amount_inr' => $contractAmount,
            ]);
        } else {
            $license = SchoolLicense::create([
                'school_id' => $school->id,
                'plan_id' => $plan->id,
                'seat_quota' => $validated['seat_quota'],
                'seats_used' => 0,
                'includes_erp' => $plan->includes_erp,
                'status' => $validated['status'],
                'starts_at' => now(),
                'ends_at' => $endsAt,
                'contract_amount_inr' => $contractAmount,
            ]);
        }

        AuditLog::record(
            'saas_admin.school_license_updated',
            $request->user()->id,
            $school->id,
            SchoolLicense::class,
            $license->id,
            ['plan' => $plan->code, 'seat_quota' => $license->seat_quota]
        );

        return response()->json(['license' => $license->fresh('plan')]);
    }

    public function createUser(Request $request): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in(['platform_admin', 'school_admin', 'teacher', 'parent', 'student'])],
            'grade_level' => ['nullable', 'string', 'max:32'],
            'preferred_language' => ['nullable', Rule::in(['en', 'ml', 'hi'])],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
            'grade_level' => $validated['grade_level'] ?? null,
            'preferred_language' => $validated['preferred_language'] ?? 'ml',
            'is_active' => true,
        ]);

        AuditLog::record('saas_admin.user_created', $request->user()->id, null, User::class, $user->id, ['role' => $user->role]);

        return response()->json(['user' => $user], 201);
    }

    public function updateUser(Request $request, User $user): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'role' => ['nullable', Rule::in(['platform_admin', 'school_admin', 'teacher', 'parent', 'student'])],
            'is_active' => ['nullable', 'boolean'],
            'grade_level' => ['nullable', 'string', 'max:32'],
        ]);

        if ($user->id === $request->user()->id && isset($validated['is_active']) && ! $validated['is_active']) {
            return response()->json(['message' => 'You cannot deactivate your own Super-Admin account.'], 422);
        }

        $user->update(array_filter($validated, fn ($v) => $v !== null));

        AuditLog::record('saas_admin.user_updated', $request->user()->id, null, User::class, $user->id, $validated);

        return response()->json(['user' => $user->fresh()]);
    }

    public function createPlan(Request $request): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:48', 'unique:plans,code'],
            'name' => ['required', 'string', 'max:120'],
            'audience' => ['required', Rule::in(['individual', 'school'])],
            'billing_cycle' => ['required', Rule::in(['monthly', 'annual'])],
            'price_inr' => ['required', 'integer', 'min:0'],
            'per_student_annual_inr' => ['nullable', 'integer', 'min:0'],
            'includes_erp' => ['boolean'],
            'features' => ['nullable', 'array'],
        ]);

        $plan = Plan::create([
            ...$validated,
            'includes_erp' => $validated['includes_erp'] ?? false,
            'features' => $validated['features'] ?? ['Interactive textbooks', 'AI word meanings & audio'],
            'is_active' => true,
        ]);

        AuditLog::record('saas_admin.plan_created', $request->user()->id, null, Plan::class, $plan->id, ['code' => $plan->code]);

        return response()->json(['plan' => $plan], 201);
    }

    public function updatePlan(Request $request, Plan $plan): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'name' => ['nullable', 'string', 'max:120'],
            'price_inr' => ['nullable', 'integer', 'min:0'],
            'per_student_annual_inr' => ['nullable', 'integer', 'min:0'],
            'includes_erp' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $plan->update(array_filter($validated, fn ($v) => $v !== null));

        AuditLog::record('saas_admin.plan_updated', $request->user()->id, null, Plan::class, $plan->id, $validated);

        return response()->json(['plan' => $plan->fresh()]);
    }

    public function createBoard(Request $request): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'code' => ['required', 'string', 'max:32', 'unique:boards,code'],
            'region' => ['nullable', 'string', 'max:64'],
            'description' => ['nullable', 'string', 'max:400'],
        ]);

        $board = Board::create([
            'name' => $validated['name'],
            'code' => strtoupper($validated['code']),
            'region' => $validated['region'] ?? 'India',
            'description' => $validated['description'] ?? null,
        ]);

        AuditLog::record('saas_admin.board_created', $request->user()->id, null, Board::class, $board->id);

        return response()->json(['board' => $board], 201);
    }

    public function createPublisher(Request $request): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'code' => ['required', 'string', 'max:32', 'unique:publishers,code'],
            'license_type' => ['required', Rule::in(['open_licensed', 'original', 'publisher_licensed', 'school_provided'])],
        ]);

        $publisher = Publisher::create([
            'name' => $validated['name'],
            'code' => strtoupper($validated['code']),
            'license_type' => $validated['license_type'],
        ]);

        AuditLog::record('saas_admin.publisher_created', $request->user()->id, null, Publisher::class, $publisher->id);

        return response()->json(['publisher' => $publisher], 201);
    }

    public function createTextbook(Request $request): JsonResponse
    {
        $this->requirePlatformAdmin($request);

        $validated = $request->validate([
            'board_id' => ['required', 'exists:boards,id'],
            'publisher_id' => ['required', 'exists:publishers,id'],
            'title' => ['required', 'string', 'max:160'],
            'grade_level' => ['required', 'string', 'max:32'],
            'grade_band' => ['required', Rule::in(['early', 'primary', 'middle', 'senior'])],
            'subject' => ['required', 'string', 'max:64'],
            'language' => ['nullable', 'string', 'max:32'],
        ]);

        $textbook = Textbook::create([
            ...$validated,
            'syllabus_name' => 'Standard Curriculum',
            'language' => $validated['language'] ?? 'English',
            'cover_theme' => 'indigo',
        ]);

        $version = TextbookVersion::create([
            'textbook_id' => $textbook->id,
            'version_number' => '1.0.0',
            'academic_year' => '2026-2027',
            'status' => 'draft',
            'version_hash' => hash('sha256', $textbook->title.'|'.Str::random(8)),
        ]);

        AuditLog::record('saas_admin.textbook_created', $request->user()->id, null, Textbook::class, $textbook->id);

        return response()->json([
            'textbook' => $textbook->load(['board', 'publisher', 'versions']),
            'version' => $version,
        ], 201);
    }
}
