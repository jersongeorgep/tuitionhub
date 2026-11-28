<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vocabulary_notebooks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('word_span_id')->constrained('word_spans')->cascadeOnDelete();
            $table->foreignId('chapter_id')->constrained('chapters')->cascadeOnDelete();
            $table->string('mastery_status', 24)->default('learning'); // learning, familiar, mastered
            $table->text('notes')->nullable();
            $table->timestamp('saved_at')->useCurrent();
            $table->timestamps();

            $table->unique(['student_user_id', 'word_span_id']);
        });

        Schema::create('student_chapter_progress', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('chapter_id')->constrained('chapters')->cascadeOnDelete();
            $table->unsignedInteger('paragraphs_read_count')->default(0);
            $table->unsignedInteger('words_tapped_count')->default(0);
            $table->unsignedInteger('quiz_attempts_count')->default(0);
            $table->unsignedInteger('best_quiz_score_pct')->default(0);
            $table->json('weak_topics')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('last_accessed_at')->useCurrent();
            $table->timestamps();

            $table->unique(['student_user_id', 'chapter_id']);
        });

        Schema::create('quiz_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('chapter_id')->constrained('chapters')->cascadeOnDelete();
            $table->unsignedInteger('total_questions');
            $table->unsignedInteger('correct_answers');
            $table->unsignedInteger('score_pct');
            $table->json('answers');
            $table->timestamp('completed_at')->useCurrent();
            $table->timestamps();

            $table->index(['student_user_id', 'chapter_id']);
        });

        Schema::create('ai_generation_jobs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->nullable()->constrained('schools')->nullOnDelete();
            $table->foreignId('textbook_version_id')->constrained('textbook_versions')->cascadeOnDelete();
            $table->foreignId('chapter_id')->nullable()->constrained('chapters')->nullOnDelete();
            $table->foreignId('submitted_by_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('chapter_title');
            $table->string('source_filename')->nullable();
            $table->string('source_type', 24)->default('text'); // text, pdf, image
            $table->longText('raw_source_text');
            $table->string('target_language', 16)->default('ml');
            $table->string('provider', 24)->default('demo'); // demo, gemini, openai
            $table->string('model_name', 64)->default('school-tutoin-structured-v1');
            $table->string('status', 32)->default('queued'); // queued, extracting, generating, validating, ready_for_review, failed
            $table->unsignedTinyInteger('progress_pct')->default(0);
            $table->text('error_message')->nullable();
            $table->json('output_summary')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('finished_at')->nullable();
            $table->timestamps();
        });

        Schema::create('content_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('chapter_id')->constrained('chapters')->cascadeOnDelete();
            $table->foreignId('reviewer_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('decision', 32); // approved, changes_requested, published, rejected
            $table->text('notes')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('content_reviews');
        Schema::dropIfExists('ai_generation_jobs');
        Schema::dropIfExists('quiz_attempts');
        Schema::dropIfExists('student_chapter_progress');
        Schema::dropIfExists('vocabulary_notebooks');
    }
};
