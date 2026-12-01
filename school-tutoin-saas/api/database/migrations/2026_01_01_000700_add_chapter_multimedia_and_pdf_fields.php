<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('chapters', function (Blueprint $table) {
            $table->string('source_pdf_path')->nullable()->after('source_reference');
            $table->string('cover_image_url')->nullable()->after('source_pdf_path');
            $table->json('revision_notes')->nullable()->after('key_concepts');
            $table->json('audio_lesson')->nullable()->after('flashcards');
            $table->json('cartoon_video_scenes')->nullable()->after('audio_lesson');
        });

        Schema::table('ai_generation_jobs', function (Blueprint $table) {
            $table->string('source_pdf_path')->nullable()->after('source_filename');
        });
    }

    public function down(): void
    {
        Schema::table('ai_generation_jobs', function (Blueprint $table) {
            $table->dropColumn('source_pdf_path');
        });

        Schema::table('chapters', function (Blueprint $table) {
            $table->dropColumn([
                'source_pdf_path',
                'cover_image_url',
                'revision_notes',
                'audio_lesson',
                'cartoon_video_scenes',
            ]);
        });
    }
};
