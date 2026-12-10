<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'parental_consent_accepted_at')) {
                $table->timestamp('parental_consent_accepted_at')->nullable()->after('is_active');
            }
        });

        Schema::table('fee_invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('fee_invoices', 'discount_inr')) {
                $table->unsignedInteger('discount_inr')->default(0)->after('amount_inr');
            }
        });

        Schema::create('timetable_slots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('classroom_id')->constrained('classrooms')->cascadeOnDelete();
            $table->string('day_of_week', 16); // Sunday..Thursday / Monday..Friday
            $table->string('period_time', 40); // e.g. 08:00 - 08:45
            $table->string('subject', 64);
            $table->string('teacher_name', 120)->nullable();
            $table->string('room', 48)->nullable();
            $table->boolean('is_exam_slot')->default(false);
            $table->date('exam_date')->nullable();
            $table->timestamps();

            $table->index(['school_id', 'classroom_id', 'day_of_week']);
        });

        Schema::create('exams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('classroom_id')->constrained('classrooms')->cascadeOnDelete();
            $table->string('title', 160);
            $table->string('term', 64)->default('Term 1');
            $table->string('subject', 64);
            $table->date('exam_date');
            $table->unsignedSmallInteger('max_marks')->default(100);
            $table->unsignedSmallInteger('passing_marks')->default(40);
            $table->string('status', 24)->default('published'); // scheduled, graded, published
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['school_id', 'classroom_id']);
        });

        Schema::create('exam_marks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exam_id')->constrained('exams')->cascadeOnDelete();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedSmallInteger('marks_obtained')->default(0);
            $table->string('grade', 8)->nullable();
            $table->string('remarks', 200)->nullable();
            $table->foreignId('graded_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['exam_id', 'student_user_id']);
        });

        Schema::create('diary_acknowledgements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('diary_entry_id')->constrained('diary_entries')->cascadeOnDelete();
            $table->foreignId('parent_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('student_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note', 200)->nullable();
            $table->timestamp('acknowledged_at');
            $table->timestamps();

            $table->unique(['diary_entry_id', 'parent_user_id']);
        });

        Schema::create('user_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('school_id')->nullable()->constrained('schools')->nullOnDelete();
            $table->string('type', 32)->default('system'); // homework, attendance, fee, exam, notice, subscription
            $table->string('title', 160);
            $table->text('body');
            $table->string('action_url', 191)->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'read_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_notifications');
        Schema::dropIfExists('diary_acknowledgements');
        Schema::dropIfExists('exam_marks');
        Schema::dropIfExists('exams');
        Schema::dropIfExists('timetable_slots');

        Schema::table('fee_invoices', function (Blueprint $table) {
            if (Schema::hasColumn('fee_invoices', 'discount_inr')) {
                $table->dropColumn('discount_inr');
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'parental_consent_accepted_at')) {
                $table->dropColumn('parental_consent_accepted_at');
            }
        });
    }
};
