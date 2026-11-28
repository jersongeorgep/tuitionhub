<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 32)->default('student')->after('email');
            $table->string('phone', 24)->nullable()->after('role');
            $table->string('preferred_language', 12)->default('ml')->after('phone');
            $table->string('grade_level', 32)->nullable()->after('preferred_language');
            $table->string('avatar_color', 24)->default('indigo')->after('grade_level');
            $table->boolean('is_active')->default(true)->after('avatar_color');
        });

        Schema::create('schools', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('code', 32)->unique();
            $table->string('board_default', 64)->default('Kerala State Board');
            $table->string('email')->nullable();
            $table->string('phone', 24)->nullable();
            $table->text('address')->nullable();
            $table->string('city', 64)->nullable();
            $table->string('state', 64)->default('Kerala');
            $table->string('academic_year', 16)->default('2026-2027');
            $table->boolean('is_verified')->default(true);
            $table->string('status', 24)->default('active'); // pilot, active, suspended
            $table->timestamps();
        });

        Schema::create('school_memberships', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('role', 32); // school_admin, teacher, student, parent
            $table->string('member_code', 48)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamp('joined_at')->useCurrent();
            $table->timestamps();

            $table->unique(['school_id', 'user_id', 'role']);
            $table->index(['user_id', 'is_active']);
        });

        Schema::create('parent_student_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parent_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('relationship', 32)->default('parent');
            $table->boolean('is_primary')->default(true);
            $table->timestamps();

            $table->unique(['parent_user_id', 'student_user_id']);
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->nullable()->constrained('schools')->nullOnDelete();
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 96);
            $table->string('subject_type', 96)->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['school_id', 'created_at']);
            $table->index(['action', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('parent_student_links');
        Schema::dropIfExists('school_memberships');
        Schema::dropIfExists('schools');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['role', 'phone', 'preferred_language', 'grade_level', 'avatar_color', 'is_active']);
        });
    }
};
