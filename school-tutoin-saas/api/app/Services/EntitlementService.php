<?php

namespace App\Services;

use App\Models\Chapter;
use App\Models\SchoolLicense;
use App\Models\SchoolSeatAllocation;
use App\Models\Subscription;
use App\Models\User;

class EntitlementService
{
    /**
     * Resolve a student's unified entitlement across both School Licenses
     * and Individual Subscriptions so a student never needs duplicate billing.
     */
    public function resolveForStudent(User $user): array
    {
        if (in_array($user->role, ['platform_admin', 'school_admin', 'teacher'], true)) {
            return [
                'has_paid_access' => true,
                'source' => 'staff_role',
                'plan_name' => ucfirst(str_replace('_', ' ', $user->role)),
                'school_name' => $user->schools()->first()?->name,
                'includes_erp' => true,
                'expires_at' => null,
            ];
        }

        // 1. Check active School Seat Allocation first (School-First unified identity)
        $allocation = SchoolSeatAllocation::query()
            ->with(['license.plan', 'school'])
            ->where('student_user_id', $user->id)
            ->where('status', 'active')
            ->whereHas('license', function ($query) {
                $query->whereIn('status', ['pilot', 'active'])
                    ->where('ends_at', '>', now());
            })
            ->latest('assigned_at')
            ->first();

        if ($allocation && $allocation->license) {
            return [
                'has_paid_access' => true,
                'source' => 'school_license',
                'plan_name' => $allocation->license->plan?->name ?? 'School License',
                'school_id' => $allocation->school_id,
                'school_name' => $allocation->school?->name,
                'includes_erp' => (bool) $allocation->license->includes_erp,
                'expires_at' => $allocation->license->ends_at?->toIso8601String(),
            ];
        }

        // 2. Check active Individual Subscription
        $subscription = Subscription::query()
            ->with('plan')
            ->where('student_user_id', $user->id)
            ->whereIn('status', ['trialing', 'active'])
            ->where('ends_at', '>', now())
            ->latest('ends_at')
            ->first();

        if ($subscription) {
            return [
                'has_paid_access' => true,
                'source' => 'individual_subscription',
                'plan_name' => $subscription->plan?->name ?? 'Individual Plan',
                'school_id' => null,
                'school_name' => null,
                'includes_erp' => false,
                'expires_at' => $subscription->ends_at?->toIso8601String(),
            ];
        }

        return [
            'has_paid_access' => false,
            'source' => 'free',
            'plan_name' => 'Free Tier',
            'school_id' => $user->schools()->first()?->id,
            'school_name' => $user->schools()->first()?->name,
            'includes_erp' => false,
            'expires_at' => null,
        ];
    }

    public function canAccessChapter(User $user, Chapter $chapter): bool
    {
        // Draft/in-review chapters are ONLY visible to platform_admin or teachers/reviewers
        if ($chapter->review_status !== 'published') {
            return in_array($user->role, ['platform_admin', 'teacher', 'school_admin'], true);
        }

        if ($chapter->is_free_preview) {
            return true;
        }

        return $this->resolveForStudent($user)['has_paid_access'];
    }

    public function allocateSchoolSeat(SchoolLicense $license, int $studentUserId): SchoolSeatAllocation
    {
        $existing = SchoolSeatAllocation::query()
            ->where('school_license_id', $license->id)
            ->where('student_user_id', $studentUserId)
            ->where('status', 'active')
            ->first();

        if ($existing) {
            return $existing;
        }

        if ($license->seats_used >= $license->seat_quota) {
            throw new \RuntimeException('School license seat quota reached. Upgrade seat quota to add more students.');
        }

        $allocation = SchoolSeatAllocation::create([
            'school_license_id' => $license->id,
            'school_id' => $license->school_id,
            'student_user_id' => $studentUserId,
            'status' => 'active',
            'assigned_at' => now(),
        ]);

        $license->increment('seats_used');

        return $allocation;
    }
}
