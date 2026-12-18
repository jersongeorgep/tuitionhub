<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Services\EntitlementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class BillingController extends Controller
{
    public function __construct(private readonly EntitlementService $entitlements) {}

    public function plans(): JsonResponse
    {
        return response()->json([
            'plans' => Plan::where('is_active', true)->orderBy('audience')->orderBy('price_inr')->get(),
        ]);
    }

    public function status(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'entitlement' => $this->entitlements->resolveForStudent($user),
            'subscriptions' => Subscription::with(['plan', 'student:id,name,grade_level'])
                ->where(fn ($q) => $q->where('payer_user_id', $user->id)->orWhere('student_user_id', $user->id))
                ->latest()
                ->get(),
            'payments' => Payment::where('user_id', $user->id)->latest()->limit(15)->get(),
        ]);
    }

    public function checkout(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'plan_code' => ['required', 'exists:plans,code'],
            'student_user_id' => ['nullable', 'exists:users,id'],
            'demo_instant_pay' => ['nullable', 'boolean'],
        ]);

        $plan = Plan::where('code', $validated['plan_code'])->where('audience', 'individual')->firstOrFail();

        $studentId = $validated['student_user_id'] ?? $user->id;
        if ($studentId !== $user->id) {
            $isChild = $user->children()->where('users.id', $studentId)->exists();
            abort_unless($isChild || $user->role === 'platform_admin', 403, 'You can only subscribe for yourself or your linked children.');
        }

        // Prevent duplicate billing if student already has an active school seat!
        $targetStudent = User::findOrFail($studentId);
        $currentEnt = $this->entitlements->resolveForStudent($targetStudent);
        if ($currentEnt['source'] === 'school_license') {
            return response()->json([
                'message' => $targetStudent->name.' already has full access via '.$currentEnt['school_name'].'\'s School License. No individual subscription is required.',
                'already_entitled_via_school' => true,
            ], 409);
        }

        $orderId = 'order_'.Str::random(14);
        $receiptNo = 'RCPT-'.now()->format('Ymd').'-'.strtoupper(Str::random(5));

        $payment = Payment::create([
            'user_id' => $user->id,
            'amount_inr' => $plan->price_inr,
            'currency' => $plan->currency ?? 'QAR',
            'status' => 'created',
            'razorpay_order_id' => $orderId,
            'receipt_no' => $receiptNo,
        ]);

        // In demo mode (local or demo hosting with ALLOW_DEMO_LOGIN=true), allow 1-click simulated payment confirmation
        if (($validated['demo_instant_pay'] ?? false) && (! app()->isProduction() || config('app.allow_demo_login', false))) {
            $sub = $this->activateSubscription($user, $studentId, $plan, $payment, 'pay_demo_'.Str::random(10), 'demo_verified');

            return response()->json([
                'payment' => $payment->fresh(),
                'subscription' => $sub->load('plan'),
                'entitlement' => $this->entitlements->resolveForStudent($targetStudent),
            ], 201);
        }

        return response()->json([
            'razorpay_order_id' => $orderId,
            'amount_paise' => $plan->price_inr * 100,
            'currency' => 'INR',
            'key_id' => env('RAZORPAY_KEY_ID', 'rzp_test_demo'),
            'payment_id' => $payment->id,
            'receipt_no' => $receiptNo,
        ], 201);
    }

    public function verify(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'payment_id' => ['required', 'exists:payments,id'],
            'plan_code' => ['required', 'exists:plans,code'],
            'student_user_id' => ['nullable', 'exists:users,id'],
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
        ]);

        $payment = Payment::where('user_id', $request->user()->id)->findOrFail($validated['payment_id']);
        $secret = (string) env('RAZORPAY_KEY_SECRET', 'test_secret');
        $expected = hash_hmac('sha256', $validated['razorpay_order_id'].'|'.$validated['razorpay_payment_id'], $secret);

        if (! hash_equals($expected, $validated['razorpay_signature'])) {
            $payment->update(['status' => 'failed']);

            return response()->json(['message' => 'Payment signature verification failed.'], 422);
        }

        $plan = Plan::where('code', $validated['plan_code'])->firstOrFail();
        $studentId = $validated['student_user_id'] ?? $request->user()->id;

        $sub = $this->activateSubscription(
            $request->user(),
            $studentId,
            $plan,
            $payment,
            $validated['razorpay_payment_id'],
            $validated['razorpay_signature']
        );

        return response()->json([
            'subscription' => $sub->load('plan'),
            'payment' => $payment->fresh(),
        ]);
    }

    public function startTrial(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'plan_code' => ['nullable', 'exists:plans,code'],
            'student_user_id' => ['nullable', 'exists:users,id'],
        ]);

        $planCode = $validated['plan_code'] ?? 'student_plus';
        $plan = Plan::where('code', $planCode)->where('audience', 'individual')->firstOrFail();
        $studentId = $validated['student_user_id'] ?? $user->id;

        $targetStudent = User::findOrFail($studentId);
        $currentEnt = $this->entitlements->resolveForStudent($targetStudent);
        if ($currentEnt['has_paid_access']) {
            return response()->json([
                'message' => 'Student already has active paid or school access.',
                'entitlement' => $currentEnt,
            ], 409);
        }

        $sub = Subscription::create([
            'payer_user_id' => $user->id,
            'student_user_id' => $studentId,
            'plan_id' => $plan->id,
            'status' => 'trialing',
            'starts_at' => now(),
            'ends_at' => now()->addDays(7),
            'auto_renew' => false,
            'provider' => 'trial',
            'provider_subscription_id' => 'trial_'.Str::random(10),
        ]);

        AuditLog::record('billing.trial_started', $user->id, null, Subscription::class, $sub->id, ['days' => 7]);

        return response()->json([
            'subscription' => $sub->load('plan'),
            'entitlement' => $this->entitlements->resolveForStudent($targetStudent),
        ], 201);
    }

    public function cancelSubscription(Request $request, Subscription $subscription): JsonResponse
    {
        $user = $request->user();
        abort_unless(
            $subscription->payer_user_id === $user->id || $subscription->student_user_id === $user->id || $user->role === 'platform_admin',
            403
        );

        $subscription->update([
            'auto_renew' => false,
            'status' => 'cancelled',
        ]);

        AuditLog::record('billing.subscription_cancelled', $user->id, null, Subscription::class, $subscription->id);

        return response()->json(['subscription' => $subscription->fresh('plan')]);
    }

    private function activateSubscription(
        User $payer,
        int $studentId,
        Plan $plan,
        Payment $payment,
        string $razorpayPaymentId,
        string $signature
    ): Subscription {
        $durationDays = $plan->billing_cycle === 'annual' ? 365 : 30;

        $subscription = Subscription::create([
            'payer_user_id' => $payer->id,
            'student_user_id' => $studentId,
            'plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now(),
            'ends_at' => now()->addDays($durationDays),
            'auto_renew' => true,
            'provider' => 'razorpay',
            'provider_subscription_id' => 'sub_'.Str::random(10),
        ]);

        $payment->update([
            'subscription_id' => $subscription->id,
            'status' => 'paid',
            'razorpay_payment_id' => $razorpayPaymentId,
            'razorpay_signature' => $signature,
            'paid_at' => now(),
        ]);

        AuditLog::record('billing.subscription_activated', $payer->id, null, Subscription::class, $subscription->id, ['plan' => $plan->code, 'student_id' => $studentId]);

        return $subscription;
    }
}
