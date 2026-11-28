<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('classrooms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->string('name', 64); // e.g., Class 4 - A
            $table->string('grade_level', 32); // Class 4
            $table->string('section', 16)->default('A');
            $table->string('academic_year', 16)->default('2026-2027');
            $table->foreignId('class_teacher_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['school_id', 'grade_level']);
        });

        Schema::create('classroom_enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('classroom_id')->constrained('classrooms')->cascadeOnDelete();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('roll_number', 24)->nullable();
            $table->string('status', 24)->default('active');
            $table->timestamps();

            $table->unique(['classroom_id', 'student_user_id']);
            $table->index(['school_id', 'student_user_id']);
        });

        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('classroom_id')->constrained('classrooms')->cascadeOnDelete();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->date('attendance_date');
            $table->string('status', 16)->default('present'); // present, absent, late, excused
            $table->string('remarks')->nullable();
            $table->foreignId('marked_by_user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['school_id', 'classroom_id', 'student_user_id', 'attendance_date'], 'att_unique_daily');
            $table->index(['school_id', 'attendance_date']);
        });

        Schema::create('diary_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('classroom_id')->constrained('classrooms')->cascadeOnDelete();
            $table->foreignId('teacher_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('subject', 64);
            $table->string('entry_type', 24)->default('homework'); // homework, class_note, remark
            $table->string('title');
            $table->text('description');
            $table->foreignId('chapter_id')->nullable()->constrained('chapters')->nullOnDelete();
            $table->date('due_date')->nullable();
            $table->timestamps();

            $table->index(['school_id', 'classroom_id', 'due_date']);
        });

        Schema::create('notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('classroom_id')->nullable()->constrained('classrooms')->nullOnDelete();
            $table->foreignId('author_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->text('body');
            $table->string('priority', 16)->default('normal'); // normal, important, urgent
            $table->timestamp('published_at')->useCurrent();
            $table->timestamps();

            $table->index(['school_id', 'published_at']);
        });

        Schema::create('fee_invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained('schools')->cascadeOnDelete();
            $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->unsignedInteger('amount_inr');
            $table->date('due_date');
            $table->string('status', 24)->default('pending'); // pending, paid, overdue
            $table->timestamp('paid_at')->nullable();
            $table->string('receipt_no', 64)->nullable();
            $table->timestamps();

            $table->index(['school_id', 'student_user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fee_invoices');
        Schema::dropIfExists('notices');
        Schema::dropIfExists('diary_entries');
        Schema::dropIfExists('attendances');
        Schema::dropIfExists('classroom_enrollments');
        Schema::dropIfExists('classrooms');
    }
};
