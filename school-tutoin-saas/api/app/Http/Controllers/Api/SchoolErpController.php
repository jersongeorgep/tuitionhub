<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\ClassroomEnrollment;
use App\Models\DiaryEntry;
use App\Models\FeeInvoice;
use App\Models\Notice;
use App\Models\School;
use App\Models\SchoolLicense;
use App\Models\SchoolMembership;
use App\Models\User;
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
}
