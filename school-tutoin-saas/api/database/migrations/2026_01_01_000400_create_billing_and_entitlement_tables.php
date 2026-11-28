<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->string('code', 48)->unique();
            $table->string('name');
            $table->string('audience', 24); // individual, school
            $table->string('billing_cycle', 24); // monthly, annual
            $table->unsignedInteger('price_inr')->default(0);
            $table->unsignedInteger('per_student_annual_inr')->nullable();
            $table->json('features')->nullable();
            $table->boolean('includes_erp')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payer_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('plan_id')->constrained('plans')->cascadeOnDelete();
            $table->string('status', 24)->default('active'); // trialing, active, past_due, cancelled, expired
            $table->timestamp('starts_at');
            $table->timestamp('ends_at');
            $table->boolean('auto_renew')->default(true);
            $table->string('provider', 32)->default('razorpay');
            $table->string('provider_subscription_id', 96)->nullable();
            $table->timestamps();

            $table->index(['student_user_id', 'status', 'ends_at']);
        });

        Schema::create('school_licenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('plan_id')->constrained('plans')->cascadeOnDelete();
            $table->unsignedInteger('seat_quota')->default(100);
            $table->unsignedInteger('seats_used')->default(0);
            $table->boolean('includes_erp')->default(true);
            $table->string('status', 24)->default('active'); // pilot, active, expired, suspended
            $table->timestamp('starts_at');
            $table->timestamp('ends_at');
            $table->unsignedInteger('contract_amount_inr')->default(25000);
            $table->timestamps();

            $table->index(['school_id', 'status', 'ends_at']);
        });

        Schema::create('school_seat_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_license_id')->constrained('school_licenses')->cascadeOnDelete();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('status', 24)->default('active'); // active, revoked
            $table->timestamp('assigned_at')->useCurrent();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();

            $table->index(['student_user_id', 'status']);
            $table->index(['school_id', 'status']);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('school_id')->nullable()->constrained('schools')->nullOnDelete();
            $table->foreignId('subscription_id')->nullable()->constrained('subscriptions')->nullOnDelete();
            $table->foreignId('school_license_id')->nullable()->constrained('school_licenses')->nullOnDelete();
            $table->unsignedInteger('amount_inr');
            $table->string('currency', 8)->default('INR');
            $table->string('status', 24)->default('created'); // created, paid, failed, refunded
            $table->string('razorpay_order_id', 96)->nullable();
            $table->string('razorpay_payment_id', 96)->nullable();
            $table->string('razorpay_signature', 160)->nullable();
            $table->string('receipt_no', 64)->unique();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
        Schema::dropIfExists('school_seat_allocations');
        Schema::dropIfExists('school_licenses');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('plans');
    }
};
