<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('schools', function (Blueprint $table) {
            if (! Schema::hasColumn('schools', 'organization_type')) {
                $table->string('organization_type', 32)->default('school')->after('code'); // school, tuition_center
            }
        });

        Schema::table('school_licenses', function (Blueprint $table) {
            if (! Schema::hasColumn('school_licenses', 'max_textbooks')) {
                $table->unsignedSmallInteger('max_textbooks')->default(10)->after('seats_used');
            }
        });

        Schema::create('school_textbooks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('textbook_id')->constrained('textbooks')->cascadeOnDelete();
            $table->foreignId('selected_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->boolean('is_active')->default(true);
            $table->timestamp('selected_at')->useCurrent();
            $table->timestamps();

            $table->unique(['school_id', 'textbook_id']);
        });

        Schema::create('concept_revision_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('chapter_id')->constrained('chapters')->cascadeOnDelete();
            $table->string('concept_title', 160);
            $table->text('short_concept');
            $table->string('key_fact', 240)->nullable();
            $table->unsignedTinyInteger('day_number'); // 1, 2, 3, 4 consecutive days
            $table->date('due_date');
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['student_user_id', 'chapter_id', 'concept_title', 'day_number'], 'crs_student_chapter_concept_day_unique');
            $table->index(['student_user_id', 'due_date']);
        });

        Schema::create('structured_test_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('test_type', 32); // weekly_speed_revision, weekly_class_test, half_yearly, semester
            $table->string('title', 160);
            $table->unsignedSmallInteger('total_questions')->default(0);
            $table->unsignedSmallInteger('correct_answers')->default(0);
            $table->unsignedTinyInteger('score_pct')->default(0);
            $table->string('grade', 8)->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->json('chapter_ids')->nullable();
            $table->timestamp('completed_at')->useCurrent();
            $table->timestamps();

            $table->index(['student_user_id', 'test_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('structured_test_attempts');
        Schema::dropIfExists('concept_revision_schedules');
        Schema::dropIfExists('school_textbooks');

        Schema::table('school_licenses', function (Blueprint $table) {
            if (Schema::hasColumn('school_licenses', 'max_textbooks')) {
                $table->dropColumn('max_textbooks');
            }
        });

        Schema::table('schools', function (Blueprint $table) {
            if (Schema::hasColumn('schools', 'organization_type')) {
                $table->dropColumn('organization_type');
            }
        });
    }
};
