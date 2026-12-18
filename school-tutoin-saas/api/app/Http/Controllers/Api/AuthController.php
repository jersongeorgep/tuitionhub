<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Plan;
use App\Models\School;
use App\Models\SchoolLicense;
use App\Models\SchoolMembership;
use App\Models\User;
use App\Services\EntitlementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    public function __construct(private readonly EntitlementService $entitlements) {}

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in(['student', 'parent', 'school_admin'])],
            'phone' => ['nullable', 'string', 'max:24'],
            'grade_level' => ['nullable', 'string', 'max:32'],
            'preferred_language' => ['nullable', Rule::in(['en', 'ar', 'ml', 'hi'])],
            'school_name' => ['required_if:role,school_admin', 'nullable', 'string', 'max:160'],
            'school_city' => ['nullable', 'string', 'max:64'],
            'parental_consent' => ['nullable', 'boolean'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
            'phone' => $validated['phone'] ?? null,
            'grade_level' => $validated['grade_level'] ?? ($validated['role'] === 'student' ? 'Year 4' : null),
            'preferred_language' => $validated['preferred_language'] ?? 'ar',
            'parental_consent_accepted_at' => ($validated['parental_consent'] ?? true) ? now() : null,
            'avatar_color' => match ($validated['role']) {
                'school_admin' => 'emerald',
                'parent' => 'rose',
                default => 'indigo',
            },
        ]);

        if ($validated['role'] === 'school_admin' && ! empty($validated['school_name'])) {
            $slug = Str::slug($validated['school_name']).'-'.Str::lower(Str::random(4));
            $school = School::create([
                'name' => $validated['school_name'],
                'slug' => $slug,
                'code' => strtoupper(Str::substr(preg_replace('/[^A-Za-z]/', '', $validated['school_name']) ?: 'SCH', 0, 4)).'-'.rand(100, 999),
                'city' => $validated['school_city'] ?? 'Kochi',
                'status' => 'pilot',
            ]);

            SchoolMembership::create([
                'school_id' => $school->id,
                'user_id' => $user->id,
                'role' => 'school_admin',
                'member_code' => 'ADM-001',
                'is_active' => true,
            ]);

            $starterPlan = Plan::where('code', 'school_learning_plus')->first();
            if ($starterPlan) {
                SchoolLicense::create([
                    'school_id' => $school->id,
                    'plan_id' => $starterPlan->id,
                    'seat_quota' => 50,
                    'seats_used' => 0,
                    'includes_erp' => true,
                    'status' => 'pilot',
                    'starts_at' => now(),
                    'ends_at' => now()->addDays(30),
                    'contract_amount_inr' => 0,
                ]);
            }

            AuditLog::record('school.registered', $user->id, $school->id, School::class, $school->id);
        }

        $token = $user->createToken('school-tutoin-web')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->serializeUser($user),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json(['message' => 'Invalid email or password.'], 422);
        }

        if (! $user->is_active) {
            return response()->json(['message' => 'This account is inactive.'], 403);
        }

        $token = $user->createToken('school-tutoin-web')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->serializeUser($user),
        ]);
    }

    public function demoLogin(Request $request): JsonResponse
    {
        abort_if(app()->isProduction() && ! config('app.allow_demo_login', false), 403, 'Demo quick-login is disabled in production.');

        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', $validated['email'])->firstOrFail();
        $token = $user->createToken('school-tutoin-demo')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->serializeUser($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->serializeUser($request->user()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out successfully.']);
    }

    private function serializeUser(User $user): array
    {
        $memberships = $user->memberships()
            ->with('school:id,name,slug,code,city,state,status,academic_year')
            ->where('is_active', true)
            ->get()
            ->map(fn ($m) => [
                'school_id' => $m->school_id,
                'role' => $m->role,
                'member_code' => $m->member_code,
                'school' => $m->school,
            ]);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'phone' => $user->phone,
            'grade_level' => $user->grade_level,
            'preferred_language' => $user->preferred_language,
            'avatar_color' => $user->avatar_color,
            'entitlement' => $this->entitlements->resolveForStudent($user),
            'memberships' => $memberships,
        ];
    }
}
