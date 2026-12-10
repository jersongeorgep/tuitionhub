<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\ClassroomEnrollment;
use App\Models\DiaryEntry;
use App\Models\Exam;
use App\Models\ExamMark;
use App\Models\FeeInvoice;
use App\Models\Notice;
use App\Models\ParentStudentLink;
use App\Models\School;
use App\Models\SchoolLicense;
use App\Models\SchoolMembership;
use App\Models\SchoolTextbook;
use App\Models\Textbook;
use App\Models\TimetableSlot;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\EntitlementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class SchoolErpController extends Controller
{
    public function __construct(private readonly EntitlementService $entitlements) {}

    private function authorizeSchool(Request $request, School $school, array $allowedRoles = ['school_admin', 'teacher']): void
    {
        $user = $request->user();
        if ($user->role === 'platform_admin') {
            return;
        }

        abort_unless(
            $user->hasSchoolRole($school->id, $allowedRoles),
            403,
            'Tenant access denied: you do not have permission for this school workspace.'
        );
    }

    public function dashboard(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $today = now()->toDateString();
        $activeLicense = $school->licenses()->with('plan')->whereIn('status', ['pilot', 'active'])->latest('ends_at')->first();
        $classrooms = $school->classrooms()->withCount('enrollments')->with('classTeacher:id,name')->get();
        $totalStudents = ClassroomEnrollment::where('school_id', $school->id)->where('status', 'active')->count();
        $todayAttendance = Attendance::where('school_id', $school->id)->whereDate('attendance_date', $today)->get();
        $pendingFeesTotal = (int) FeeInvoice::where('school_id', $school->id)->whereIn('status', ['pending', 'overdue'])->sum('amount_inr');

        return response()->json([
            'school' => $school,
            'license' => $activeLicense,
            'metrics' => [
                'total_students' => $totalStudents,
                'classrooms_count' => $classrooms->count(),
                'present_today' => $todayAttendance->where('status', 'present')->count(),
                'absent_today' => $todayAttendance->where('status', 'absent')->count(),
                'pending_fees_inr' => $pendingFeesTotal,
                'seats_used' => $activeLicense?->seats_used ?? 0,
                'seat_quota' => $activeLicense?->seat_quota ?? 0,
            ],
            'classrooms' => $classrooms,
            'recent_notices' => $school->notices()->with('author:id,name')->latest('published_at')->limit(5)->get(),
            'recent_diary' => $school->diaryEntries()->with(['classroom:id,name', 'teacher:id,name', 'chapter:id,title'])->latest('created_at')->limit(6)->get(),
        ]);
    }

    public function createClassroom(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school, ['school_admin']);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:64'],
            'grade_level' => ['required', 'string', 'max:32'],
            'section' => ['required', 'string', 'max:16'],
        ]);

        $classroom = Classroom::create([
            'school_id' => $school->id,
            'name' => $validated['name'],
            'grade_level' => $validated['grade_level'],
            'section' => $validated['section'],
            'academic_year' => $school->academic_year,
            'class_teacher_user_id' => $request->user()->id,
        ]);

        AuditLog::record('school.classroom_created', $request->user()->id, $school->id, Classroom::class, $classroom->id);

        return response()->json(['classroom' => $classroom], 201);
    }

    public function listStudents(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $enrollments = ClassroomEnrollment::query()
            ->with(['student:id,name,email,grade_level,preferred_language', 'classroom:id,name,grade_level'])
            ->where('school_id', $school->id)
            ->orderBy('roll_number')
            ->get()
            ->map(function (ClassroomEnrollment $e) {
                return [
                    'enrollment_id' => $e->id,
                    'roll_number' => $e->roll_number,
                    'status' => $e->status,
                    'classroom' => $e->classroom,
                    'student' => $e->student,
                    'entitlement' => $e->student ? $this->entitlements->resolveForStudent($e->student) : null,
                ];
            });

        return response()->json(['students' => $enrollments]);
    }

    public function enrollStudent(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school, ['school_admin', 'teacher']);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160'],
            'classroom_id' => ['required', 'integer'],
            'roll_number' => ['nullable', 'string', 'max:24'],
            'allocate_seat' => ['nullable', 'boolean'],
        ]);

        $classroom = Classroom::where('school_id', $school->id)->findOrFail($validated['classroom_id']);

        $student = User::firstOrCreate(
            ['email' => $validated['email']],
            [
                'name' => $validated['name'],
                'password' => Hash::make('Password123!'),
                'role' => 'student',
                'grade_level' => $classroom->grade_level,
                'preferred_language' => 'ml',
                'avatar_color' => 'sky',
            ]
        );

        SchoolMembership::updateOrCreate(
            ['school_id' => $school->id, 'user_id' => $student->id, 'role' => 'student'],
            ['member_code' => $validated['roll_number'] ?? ('STD-'.rand(100, 999)), 'is_active' => true]
        );

        $enrollment = ClassroomEnrollment::updateOrCreate(
            ['classroom_id' => $classroom->id, 'student_user_id' => $student->id],
            ['school_id' => $school->id, 'roll_number' => $validated['roll_number'] ?? ('R-'.rand(10, 99)), 'status' => 'active']
        );

        $seatAllocated = false;
        if ($validated['allocate_seat'] ?? true) {
            $license = SchoolLicense::where('school_id', $school->id)
                ->whereIn('status', ['pilot', 'active'])
                ->where('ends_at', '>', now())
                ->first();

            if ($license) {
                $this->entitlements->allocateSchoolSeat($license, $student->id);
                $seatAllocated = true;
            }
        }

        AuditLog::record('school.student_enrolled', $request->user()->id, $school->id, User::class, $student->id, ['classroom_id' => $classroom->id, 'seat_allocated' => $seatAllocated]);

        return response()->json([
            'student' => $student,
            'enrollment' => $enrollment,
            'seat_allocated' => $seatAllocated,
        ], 201);
    }

    public function importStudentsCsv(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school, ['school_admin']);

        $validated = $request->validate([
            'classroom_id' => ['required', 'integer'],
            'csv_text' => ['required', 'string'],
        ]);

        $classroom = Classroom::where('school_id', $school->id)->findOrFail($validated['classroom_id']);
        $license = SchoolLicense::where('school_id', $school->id)
            ->whereIn('status', ['pilot', 'active'])
            ->where('ends_at', '>', now())
            ->first();

        $lines = preg_split("/\r\n|\n|\r/", trim($validated['csv_text'])) ?: [];
        $imported = 0;
        $errors = [];

        foreach ($lines as $idx => $line) {
            $cols = array_map('trim', str_getcsv($line));
            if ($idx === 0 && isset($cols[0]) && Str::lower($cols[0]) === 'name') {
                continue; // skip header row
            }
            if (count($cols) < 2 || ! filter_var($cols[1], FILTER_VALIDATE_EMAIL)) {
                $errors[] = 'Line '.($idx + 1).': invalid name/email format.';
                continue;
            }

            [$name, $email] = [$cols[0], $cols[1]];
            $roll = $cols[2] ?? ('CSV-'.($idx + 1));

            $student = User::firstOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => Hash::make('Password123!'),
                    'role' => 'student',
                    'grade_level' => $classroom->grade_level,
                    'preferred_language' => 'ml',
                ]
            );

            SchoolMembership::updateOrCreate(
                ['school_id' => $school->id, 'user_id' => $student->id, 'role' => 'student'],
                ['member_code' => $roll, 'is_active' => true]
            );

            ClassroomEnrollment::updateOrCreate(
                ['classroom_id' => $classroom->id, 'student_user_id' => $student->id],
                ['school_id' => $school->id, 'roll_number' => $roll, 'status' => 'active']
            );

            if ($license && $license->seats_used < $license->seat_quota) {
                $this->entitlements->allocateSchoolSeat($license, $student->id);
            }

            $imported++;
        }

        return response()->json([
            'imported_count' => $imported,
            'errors' => $errors,
        ], 201);
    }

    public function listAttendance(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $date = $request->string('date')->toString() ?: now()->toDateString();
        $query = Attendance::query()
            ->with(['student:id,name', 'classroom:id,name'])
            ->where('school_id', $school->id)
            ->whereDate('attendance_date', $date);

        if ($request->filled('classroom_id')) {
            $query->where('classroom_id', $request->integer('classroom_id'));
        }

        return response()->json([
            'date' => $date,
            'records' => $query->get(),
        ]);
    }

    public function markAttendance(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $validated = $request->validate([
            'classroom_id' => ['required', 'integer'],
            'attendance_date' => ['required', 'date'],
            'entries' => ['required', 'array', 'min:1'],
            'entries.*.student_user_id' => ['required', 'integer'],
            'entries.*.status' => ['required', 'in:present,absent,late,excused'],
            'entries.*.remarks' => ['nullable', 'string', 'max:200'],
        ]);

        $classroom = Classroom::where('school_id', $school->id)->findOrFail($validated['classroom_id']);
        $saved = [];

        foreach ($validated['entries'] as $entry) {
            $isEnrolled = ClassroomEnrollment::where('school_id', $school->id)
                ->where('classroom_id', $classroom->id)
                ->where('student_user_id', $entry['student_user_id'])
                ->exists();

            if (! $isEnrolled) {
                continue;
            }

            $saved[] = Attendance::updateOrCreate(
                [
                    'school_id' => $school->id,
                    'classroom_id' => $classroom->id,
                    'student_user_id' => $entry['student_user_id'],
                    'attendance_date' => $validated['attendance_date'],
                ],
                [
                    'status' => $entry['status'],
                    'remarks' => $entry['remarks'] ?? null,
                    'marked_by_user_id' => $request->user()->id,
                ]
            );
        }

        return response()->json([
            'marked_count' => count($saved),
            'records' => $saved,
        ], 201);
    }

    public function createDiaryEntry(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $validated = $request->validate([
            'classroom_id' => ['required', 'integer'],
            'subject' => ['required', 'string', 'max:64'],
            'entry_type' => ['required', 'in:homework,class_note,remark'],
            'title' => ['required', 'string', 'max:160'],
            'description' => ['required', 'string'],
            'chapter_id' => ['nullable', 'exists:chapters,id'],
            'due_date' => ['nullable', 'date'],
        ]);

        $classroom = Classroom::where('school_id', $school->id)->findOrFail($validated['classroom_id']);

        $entry = DiaryEntry::create([
            'school_id' => $school->id,
            'classroom_id' => $classroom->id,
            'teacher_user_id' => $request->user()->id,
            'subject' => $validated['subject'],
            'entry_type' => $validated['entry_type'],
            'title' => $validated['title'],
            'description' => $validated['description'],
            'chapter_id' => $validated['chapter_id'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
        ]);

        return response()->json(['entry' => $entry->load(['classroom:id,name', 'teacher:id,name', 'chapter:id,title'])], 201);
    }

    public function createNotice(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $validated = $request->validate([
            'classroom_id' => ['nullable', 'integer'],
            'title' => ['required', 'string', 'max:160'],
            'body' => ['required', 'string'],
            'priority' => ['required', 'in:normal,important,urgent'],
        ]);

        if (! empty($validated['classroom_id'])) {
            Classroom::where('school_id', $school->id)->findOrFail($validated['classroom_id']);
        }

        $notice = Notice::create([
            'school_id' => $school->id,
            'classroom_id' => $validated['classroom_id'] ?? null,
            'author_user_id' => $request->user()->id,
            'title' => $validated['title'],
            'body' => $validated['body'],
            'priority' => $validated['priority'],
            'published_at' => now(),
        ]);

        return response()->json(['notice' => $notice->load('author:id,name')], 201);
    }

    public function listFees(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $invoices = FeeInvoice::query()
            ->with('student:id,name,email')
            ->where('school_id', $school->id)
            ->orderBy('due_date')
            ->get();

        return response()->json(['invoices' => $invoices]);
    }

    public function createFeeInvoice(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school, ['school_admin']);

        $validated = $request->validate([
            'student_user_id' => ['required', 'integer'],
            'title' => ['required', 'string', 'max:160'],
            'amount_inr' => ['required', 'integer', 'min:1'],
            'due_date' => ['required', 'date'],
        ]);

        $enrolled = ClassroomEnrollment::where('school_id', $school->id)
            ->where('student_user_id', $validated['student_user_id'])
            ->exists();
        abort_unless($enrolled, 422, 'Student is not enrolled in this school.');

        $invoice = FeeInvoice::create([
            'school_id' => $school->id,
            'student_user_id' => $validated['student_user_id'],
            'title' => $validated['title'],
            'amount_inr' => $validated['amount_inr'],
            'due_date' => $validated['due_date'],
            'status' => 'pending',
        ]);

        return response()->json(['invoice' => $invoice->load('student:id,name,email')], 201);
    }

    public function markFeePaid(Request $request, School $school, FeeInvoice $invoice): JsonResponse
    {
        $this->authorizeSchool($request, $school, ['school_admin']);
        abort_unless($invoice->school_id === $school->id, 404);

        $invoice->update([
            'status' => 'paid',
            'paid_at' => now(),
            'receipt_no' => $invoice->receipt_no ?: ('FEE-'.$school->id.'-'.strtoupper(Str::random(6))),
        ]);

        return response()->json(['invoice' => $invoice->load('student:id,name,email')]);
    }

    // ==================== TIMETABLE (CLASS & EXAM SCHEDULE) ====================

    public function listTimetable(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $query = TimetableSlot::with('classroom:id,name,grade_level')
            ->where('school_id', $school->id)
            ->orderBy('period_time');

        if ($request->filled('classroom_id')) {
            $query->where('classroom_id', $request->integer('classroom_id'));
        }

        return response()->json(['slots' => $query->get()]);
    }

    public function createTimetableSlot(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $validated = $request->validate([
            'classroom_id' => ['required', 'integer'],
            'day_of_week' => ['required', 'string', 'max:16'],
            'period_time' => ['required', 'string', 'max:40'],
            'subject' => ['required', 'string', 'max:64'],
            'teacher_name' => ['nullable', 'string', 'max:120'],
            'room' => ['nullable', 'string', 'max:48'],
            'is_exam_slot' => ['nullable', 'boolean'],
            'exam_date' => ['nullable', 'date'],
        ]);

        $classroom = Classroom::where('school_id', $school->id)->findOrFail($validated['classroom_id']);

        $slot = TimetableSlot::create([
            'school_id' => $school->id,
            'classroom_id' => $classroom->id,
            'day_of_week' => $validated['day_of_week'],
            'period_time' => $validated['period_time'],
            'subject' => $validated['subject'],
            'teacher_name' => $validated['teacher_name'] ?? $request->user()->name,
            'room' => $validated['room'] ?? null,
            'is_exam_slot' => (bool) ($validated['is_exam_slot'] ?? false),
            'exam_date' => $validated['exam_date'] ?? null,
        ]);

        return response()->json(['slot' => $slot->load('classroom:id,name,grade_level')], 201);
    }

    public function deleteTimetableSlot(Request $request, School $school, TimetableSlot $slot): JsonResponse
    {
        $this->authorizeSchool($request, $school);
        abort_unless($slot->school_id === $school->id, 404);
        $slot->delete();

        return response()->json(['message' => 'Timetable slot deleted.']);
    }

    // ==================== EXAMINATIONS, MARKS & REPORT CARDS ====================

    public function listExams(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $exams = Exam::with([
            'classroom:id,name,grade_level',
            'marks.student:id,name,email',
        ])
            ->where('school_id', $school->id)
            ->latest('exam_date')
            ->get()
            ->map(function (Exam $exam) {
                $totalGraded = $exam->marks->count();
                $avgScore = $totalGraded > 0
                    ? (int) round($exam->marks->avg('marks_obtained'))
                    : 0;
                $passed = $exam->marks->where('marks_obtained', '>=', $exam->passing_marks)->count();
                $passRate = $totalGraded > 0 ? (int) round(($passed / $totalGraded) * 100) : 0;

                return array_merge($exam->toArray(), [
                    'analytics' => [
                        'graded_count' => $totalGraded,
                        'average_marks' => $avgScore,
                        'pass_rate_pct' => $passRate,
                    ],
                ]);
            });

        return response()->json(['exams' => $exams]);
    }

    public function createExam(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $validated = $request->validate([
            'classroom_id' => ['required', 'integer'],
            'title' => ['required', 'string', 'max:160'],
            'term' => ['nullable', 'string', 'max:64'],
            'subject' => ['required', 'string', 'max:64'],
            'exam_date' => ['required', 'date'],
            'max_marks' => ['required', 'integer', 'min:10', 'max:500'],
            'passing_marks' => ['required', 'integer', 'min:1', 'max:500'],
        ]);

        $classroom = Classroom::where('school_id', $school->id)->findOrFail($validated['classroom_id']);

        $exam = Exam::create([
            'school_id' => $school->id,
            'classroom_id' => $classroom->id,
            'title' => $validated['title'],
            'term' => $validated['term'] ?? 'Term 1',
            'subject' => $validated['subject'],
            'exam_date' => $validated['exam_date'],
            'max_marks' => $validated['max_marks'],
            'passing_marks' => min($validated['passing_marks'], $validated['max_marks']),
            'status' => 'scheduled',
            'created_by_user_id' => $request->user()->id,
        ]);

        AuditLog::record('school.exam_created', $request->user()->id, $school->id, Exam::class, $exam->id);

        return response()->json(['exam' => $exam->load('classroom:id,name,grade_level')], 201);
    }

    public function saveExamMarks(Request $request, School $school, Exam $exam): JsonResponse
    {
        $this->authorizeSchool($request, $school);
        abort_unless($exam->school_id === $school->id, 404);

        $validated = $request->validate([
            'entries' => ['required', 'array', 'min:1'],
            'entries.*.student_user_id' => ['required', 'integer'],
            'entries.*.marks_obtained' => ['required', 'integer', 'min:0', 'max:'.$exam->max_marks],
            'entries.*.remarks' => ['nullable', 'string', 'max:200'],
        ]);

        $saved = [];
        foreach ($validated['entries'] as $entry) {
            $grade = ExamMark::computeGrade((int) $entry['marks_obtained'], (int) $exam->max_marks);
            $mark = ExamMark::updateOrCreate(
                ['exam_id' => $exam->id, 'student_user_id' => $entry['student_user_id']],
                [
                    'school_id' => $school->id,
                    'marks_obtained' => $entry['marks_obtained'],
                    'grade' => $grade,
                    'remarks' => $entry['remarks'] ?? null,
                    'graded_by_user_id' => $request->user()->id,
                ]
            );
            $saved[] = $mark;

            // Notify student & linked parents automatically
            $parentIds = ParentStudentLink::where('student_user_id', $entry['student_user_id'])->pluck('parent_user_id');
            foreach ($parentIds as $pid) {
                UserNotification::sendAlert(
                    (int) $pid,
                    'exam',
                    "Exam Result Published: {$exam->subject} ({$grade})",
                    "{$exam->title}: {$entry['marks_obtained']}/{$exam->max_marks} ({$grade}). View full report card in Parent Portal.",
                    '/parent',
                    $school->id
                );
            }
        }

        $exam->update(['status' => 'published']);
        AuditLog::record('school.exam_marks_saved', $request->user()->id, $school->id, Exam::class, $exam->id, ['count' => count($saved)]);

        return response()->json([
            'saved_count' => count($saved),
            'exam' => $exam->fresh(['classroom:id,name,grade_level', 'marks.student:id,name,email']),
        ], 201);
    }

    public function studentReportCard(Request $request, School $school, User $student): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $marks = ExamMark::with('exam.classroom:id,name,grade_level')
            ->where('school_id', $school->id)
            ->where('student_user_id', $student->id)
            ->latest('created_at')
            ->get();

        $totalObtained = (int) $marks->sum('marks_obtained');
        $totalMax = (int) $marks->sum(fn ($m) => $m->exam?->max_marks ?? 100);
        $overallPct = $totalMax > 0 ? (int) round(($totalObtained / $totalMax) * 100) : 0;

        return response()->json([
            'school' => $school->only(['id', 'name', 'code', 'city', 'academic_year']),
            'student' => $student->only(['id', 'name', 'email', 'grade_level']),
            'overall_pct' => $overallPct,
            'overall_grade' => ExamMark::computeGrade($totalObtained, max(1, $totalMax)),
            'marks' => $marks,
        ]);
    }

    // ==================== SCHOOL / TUITION CENTER MULTI-PUBLISHER TEXTBOOK SELECTION ====================

    public function listTextbooks(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school);

        $activeLicense = $school->licenses()->whereIn('status', ['pilot', 'active'])->latest('ends_at')->first();
        $maxTextbooks = $activeLicense?->max_textbooks ?? 10;

        $selectedIds = SchoolTextbook::where('school_id', $school->id)
            ->where('is_active', true)
            ->pluck('textbook_id')
            ->all();

        $allTextbooks = Textbook::with(['board:id,name,code', 'publisher:id,name,license_type', 'versions.chapters:id,textbook_version_id,title'])
            ->orderBy('subject')
            ->orderBy('grade_level')
            ->get()
            ->map(function (Textbook $tb) use ($selectedIds) {
                $chaptersCount = $tb->versions->sum(fn ($v) => $v->chapters->count());

                return [
                    'id' => $tb->id,
                    'title' => $tb->title,
                    'subject' => $tb->subject,
                    'grade_level' => $tb->grade_level,
                    'board' => $tb->board,
                    'publisher' => $tb->publisher,
                    'chapters_count' => $chaptersCount,
                    'is_selected' => in_array($tb->id, $selectedIds, true),
                ];
            });

        return response()->json([
            'organization_type' => $school->organization_type ?? 'school',
            'selected_count' => count($selectedIds),
            'max_textbooks' => $maxTextbooks,
            'textbooks' => $allTextbooks,
        ]);
    }

    public function toggleTextbook(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school, ['school_admin', 'teacher']);

        $validated = $request->validate([
            'textbook_id' => ['required', 'exists:textbooks,id'],
            'selected' => ['required', 'boolean'],
        ]);

        if ($validated['selected']) {
            $activeLicense = $school->licenses()->whereIn('status', ['pilot', 'active'])->latest('ends_at')->first();
            $maxTextbooks = $activeLicense?->max_textbooks ?? 10;
            $currentCount = SchoolTextbook::where('school_id', $school->id)->where('is_active', true)->count();

            $already = SchoolTextbook::where('school_id', $school->id)
                ->where('textbook_id', $validated['textbook_id'])
                ->where('is_active', true)
                ->exists();

            if (! $already && $currentCount >= $maxTextbooks) {
                return response()->json([
                    'message' => "Textbook quota reached ({$currentCount}/{$maxTextbooks}). Upgrade your Tuition Center / School subscription to unlock more publisher textbooks.",
                ], 422);
            }

            SchoolTextbook::updateOrCreate(
                ['school_id' => $school->id, 'textbook_id' => $validated['textbook_id']],
                ['selected_by_user_id' => $request->user()->id, 'is_active' => true, 'selected_at' => now()]
            );
        } else {
            SchoolTextbook::where('school_id', $school->id)
                ->where('textbook_id', $validated['textbook_id'])
                ->delete();
        }

        AuditLog::record('school.textbook_selection_updated', $request->user()->id, $school->id, Textbook::class, $validated['textbook_id'], ['selected' => $validated['selected']]);

        return $this->listTextbooks($request, $school);
    }

    /**
     * Enroll a child & provision their learning subscription THROUGH a Tuition Center / School,
     * optionally linking a parent account & generating a Tuition Center subscription receipt.
     */
    public function enrollChildWithCenterSubscription(Request $request, School $school): JsonResponse
    {
        $this->authorizeSchool($request, $school, ['school_admin', 'teacher']);

        $validated = $request->validate([
            'child_name' => ['required', 'string', 'max:120'],
            'child_email' => ['required', 'email', 'max:160'],
            'parent_name' => ['nullable', 'string', 'max:120'],
            'parent_email' => ['nullable', 'email', 'max:160'],
            'classroom_id' => ['required', 'integer'],
            'subscription_fee_qar' => ['nullable', 'integer', 'min:0'],
        ]);

        $classroom = Classroom::where('school_id', $school->id)->findOrFail($validated['classroom_id']);

        $child = User::firstOrCreate(
            ['email' => $validated['child_email']],
            [
                'name' => $validated['child_name'],
                'password' => Hash::make('Password123!'),
                'role' => 'student',
                'grade_level' => $classroom->grade_level,
                'preferred_language' => 'ar',
                'avatar_color' => 'indigo',
                'parental_consent_accepted_at' => now(),
            ]
        );

        SchoolMembership::updateOrCreate(
            ['school_id' => $school->id, 'user_id' => $child->id, 'role' => 'student'],
            ['member_code' => 'TC-'.rand(1000, 9999), 'is_active' => true]
        );

        ClassroomEnrollment::updateOrCreate(
            ['classroom_id' => $classroom->id, 'student_user_id' => $child->id],
            ['school_id' => $school->id, 'roll_number' => 'TC-'.rand(10, 99), 'status' => 'active']
        );

        // Allocate seat from Tuition Center / School license
        $license = SchoolLicense::where('school_id', $school->id)
            ->whereIn('status', ['pilot', 'active'])
            ->where('ends_at', '>', now())
            ->first();

        $seatAllocated = false;
        if ($license) {
            $this->entitlements->allocateSchoolSeat($license, $child->id);
            $seatAllocated = true;
        }

        // Link parent if provided
        if (! empty($validated['parent_email'])) {
            $parent = User::firstOrCreate(
                ['email' => $validated['parent_email']],
                [
                    'name' => $validated['parent_name'] ?: ('Parent of '.$child->name),
                    'password' => Hash::make('Password123!'),
                    'role' => 'parent',
                    'preferred_language' => 'ar',
                ]
            );
            ParentStudentLink::firstOrCreate(
                ['parent_user_id' => $parent->id, 'student_user_id' => $child->id],
                ['relationship' => 'parent', 'is_primary' => true]
            );
        }

        // Record Tuition Center Child Subscription receipt invoice
        $feeAmount = (int) ($validated['subscription_fee_qar'] ?? 150);
        $invoice = null;
        if ($feeAmount > 0) {
            $invoice = FeeInvoice::create([
                'school_id' => $school->id,
                'student_user_id' => $child->id,
                'title' => "{$school->name} — Child Annual Digital Learning Subscription",
                'amount_inr' => $feeAmount,
                'currency' => $school->currency ?? 'QAR',
                'due_date' => now()->toDateString(),
                'status' => 'paid',
                'paid_at' => now(),
                'receipt_no' => 'TC-SUB-'.$school->id.'-'.strtoupper(Str::random(6)),
            ]);
        }

        AuditLog::record('tuition.child_subscribed', $request->user()->id, $school->id, User::class, $child->id, ['seat_allocated' => $seatAllocated, 'fee' => $feeAmount]);

        return response()->json([
            'child' => $child,
            'seat_allocated' => $seatAllocated,
            'entitlement' => $this->entitlements->resolveForStudent($child),
            'invoice' => $invoice,
        ], 201);
    }
}
