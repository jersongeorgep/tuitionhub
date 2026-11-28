<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boards', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code', 32)->unique();
            $table->string('region', 64)->default('India');
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('publishers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code', 32)->unique();
            $table->string('license_type', 32)->default('open_licensed'); // open_licensed, original, publisher_licensed, school_provided
            $table->timestamps();
        });

        Schema::create('textbooks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_id')->constrained('boards')->cascadeOnDelete();
            $table->foreignId('publisher_id')->constrained('publishers')->cascadeOnDelete();
            $table->string('title');
            $table->string('syllabus_name')->default('Standard Syllabus');
            $table->string('grade_level', 32); // LKG, Class 4, Class 8, Class 10
            $table->string('grade_band', 24)->default('primary'); // early, primary, middle, senior
            $table->string('subject', 64);
            $table->string('language', 32)->default('English');
            $table->string('cover_theme', 32)->default('emerald');
            $table->boolean('is_free_sample')->default(false);
            $table->timestamps();

            $table->index(['board_id', 'grade_level', 'subject']);
        });

        Schema::create('textbook_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('textbook_id')->constrained('textbooks')->cascadeOnDelete();
            $table->string('version_number', 24)->default('1.0.0');
            $table->string('academic_year', 16)->default('2026-2027');
            $table->string('status', 24)->default('published'); // draft, in_review, approved, published, archived
            $table->string('version_hash', 64);
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
        });

        Schema::create('chapters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('textbook_version_id')->constrained('textbook_versions')->cascadeOnDelete();
            $table->unsignedInteger('chapter_number')->default(1);
            $table->string('title');
            $table->string('slug');
            $table->text('summary')->nullable();
            $table->json('learning_objectives')->nullable();
            $table->json('key_concepts')->nullable();
            $table->json('slide_outline')->nullable();
            $table->json('worksheet_items')->nullable();
            $table->json('flashcards')->nullable();
            $table->unsignedInteger('estimated_minutes')->default(15);
            $table->boolean('is_free_preview')->default(false);
            $table->string('review_status', 24)->default('draft'); // draft, in_review, approved, published, rejected
            $table->foreignId('reviewed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('review_notes')->nullable();
            $table->string('source_reference')->nullable();
            $table->string('ai_model_used', 64)->nullable();
            $table->string('version_hash', 64);
            $table->timestamps();

            $table->index(['textbook_version_id', 'review_status']);
        });

        Schema::create('paragraphs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('chapter_id')->constrained('chapters')->cascadeOnDelete();
            $table->unsignedInteger('order_index');
            $table->unsignedInteger('page_number')->default(1);
            $table->string('heading')->nullable();
            $table->text('body_text');
            $table->text('simple_explanation')->nullable();
            $table->string('audio_url')->nullable();
            $table->string('illustration_caption')->nullable();
            $table->timestamps();

            $table->index(['chapter_id', 'order_index']);
        });

        Schema::create('word_spans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('paragraph_id')->constrained('paragraphs')->cascadeOnDelete();
            $table->unsignedInteger('start_offset');
            $table->unsignedInteger('end_offset');
            $table->string('surface_word', 80);
            $table->string('lemma', 80);
            $table->string('part_of_speech', 32)->default('word');
            $table->string('ipa_phonetic', 120)->nullable();
            $table->text('meaning_en');
            $table->json('translations')->nullable(); // {"ml": "...", "hi": "..."}
            $table->text('simple_example')->nullable();
            $table->string('difficulty_level', 16)->default('easy'); // easy, medium, hard
            $table->string('audio_normal_url')->nullable();
            $table->string('audio_slow_url')->nullable();
            $table->timestamps();

            $table->index(['paragraph_id', 'start_offset']);
        });

        Schema::create('questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('chapter_id')->constrained('chapters')->cascadeOnDelete();
            $table->string('question_type', 24)->default('mcq'); // mcq, one_word, fill_blank, true_false, short_answer
            $table->string('difficulty', 16)->default('easy');
            $table->text('prompt');
            $table->json('options')->nullable();
            $table->string('correct_answer');
            $table->text('explanation')->nullable();
            $table->unsignedInteger('source_page')->nullable();
            $table->unsignedInteger('order_index')->default(1);
            $table->timestamps();

            $table->index(['chapter_id', 'order_index']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('questions');
        Schema::dropIfExists('word_spans');
        Schema::dropIfExists('paragraphs');
        Schema::dropIfExists('chapters');
        Schema::dropIfExists('textbook_versions');
        Schema::dropIfExists('textbooks');
        Schema::dropIfExists('publishers');
        Schema::dropIfExists('boards');
    }
};
