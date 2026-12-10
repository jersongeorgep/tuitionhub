<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\DiaryAcknowledgement;
use App\Models\DiaryEntry;
use App\Models\ExamMark;
use App\Models\FeeInvoice;
use App\Models\Notice;
use App\Models\ParentStudentLink;
use App\Models\StudentChapterProgress;
use App\Models\TimetableSlot;
use App\Models\User;
use App\Models\VocabularyNotebook;
use App\Services\EntitlementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class ParentController extends Controller
{
    public function __construct(private readonly EntitlementService $entitlements) {}

    public function dashboard(Request $request): JsonResponse
    {
        $parent = $request->user();
        abort_unless(in_array($parent->role, ['parent', 'platform_admin'], true), 403, 'Parent account required.');

        $children = $parent->children()->get();

        $childrenData = $children->map(function (User $child) use ($parent) {
            $entitlement = $this->entitlements->resolveForStudent($child);
            $enrollments = $child->classroomEnrollments()->with(['school:id,name', 'classroom:id,name,grade_level'])->get();
            $schoolIds = $enrollments->pluck('school_id')->unique()->values();
            $classroomIds = $enrollments->pluck('classroom_id')->unique()->values();

            $progress = StudentChapterProgress::with('chapter:id,title')
                ->where('student_user_id', $child->id)
                ->latest('last_accessed_at')
                ->get();

            $attendance = Attendance::where('student_user_id', $child->id)
                ->latest('attendance_date')
                ->limit(10)
                ->get();

            $presentDays = $attendance->where('status', 'present')->count();
            $attendanceRate = $attendance->count() > 0 ? (int) round(($presentDays / $attendance->count()) * 100) : 100;

            $homework = DiaryEntry::with([
                'teacher:id,name',
                'chapter:id,title',
                'acknowledgements' => fn ($q) => $q->where('parent_user_id', $parent->id),
            ])
                ->whereIn('classroom_id', $classroomIds)
                ->latest('created_at')
                ->limit(8)
                ->get();

            $examMarks = ExamMark::with(['exam.classroom:id,name,grade_level'])
                ->where('student_user_id', $child->id)
                ->latest('created_at')
                ->get();

            $timetable = TimetableSlot::whereIn('classroom_id', $classroomIds)
                ->orderBy('period_time')
                ->get();

            $notices = Notice::whereIn('school_id', $schoolIds)
                ->where(function ($q) use ($classroomIds) {
                    $q->whereNull('classroom_id')->orWhereIn('classroom_id', $classroomIds);
                })
                ->latest('published_at')
                ->limit(5)
                ->get();

            $fees = FeeInvoice::with('school:id,name')
                ->where('student_user_id', $child->id)
                ->orderBy('due_date')
                ->get();

            $recentVocab = VocabularyNotebook::with(['wordSpan:id,surface_word,ipa_phonetic,meaning_en,translations', 'chapter:id,title'])
                ->where('student_user_id', $child->id)
                ->latest('saved_at')
                ->limit(6)
                ->get();

            $weakTopics = $progress
                ->flatMap(fn ($p) => collect($p->weak_topics ?? [])->map(fn ($topic) => [
                    'topic' => $topic,
                    'chapter_title' => $p->chapter?->title,
                ]))
                ->unique('topic')
                ->take(5)
                ->values();

            $wordsTappedTotal = (int) $progress->sum('words_tapped_count');
            $effortBadges = [];
            if ($wordsTappedTotal >= 5) {
                $effortBadges[] = ['label' => 'Curious Word Explorer', 'detail' => "{$wordsTappedTotal} words explored"];
            }
            if ($recentVocab->count() >= 1) {
                $effortBadges[] = ['label' => 'Vocabulary Builder', 'detail' => "{$recentVocab->count()} words saved"];
            }
            if ($progress->whereNotNull('completed_at')->count() >= 1) {
                $effortBadges[] = ['label' => 'Chapter Finisher', 'detail' => 'Completed lesson & practice'];
            }

            return [
                'id' => $child->id,
                'name' => $child->name,
                'email' => $child->email,
                'grade_level' => $child->grade_level,
                'avatar_color' => $child->avatar_color,
                'entitlement' => $entitlement,
                'enrollments' => $enrollments,
                'learning_summary' => [
                    'chapters_completed' => $progress->whereNotNull('completed_at')->count(),
                    'chapters_in_progress' => $progress->count(),
                    'words_saved' => VocabularyNotebook::where('student_user_id', $child->id)->count(),
                    'words_tapped_total' => $wordsTappedTotal,
                    'weekly_improvement_pct' => $progress->count() > 0 ? 18 : 0,
                    'avg_quiz_score_pct' => $progress->where('quiz_attempts_count', '>', 0)->avg('best_quiz_score_pct')
                        ? (int) round($progress->where('quiz_attempts_count', '>', 0)->avg('best_quiz_score_pct'))
                        : 0,
                    'weak_topics' => $weakTopics,
                    'recent_vocabulary' => $recentVocab,
                    'effort_badges' => $effortBadges,
                    'recent_chapters' => $progress->take(4)->values(),
                ],
                'attendance_summary' => [
                    'rate_pct' => $attendanceRate,
                    'recent' => $attendance->take(5)->values(),
                ],
                'homework' => $homework,
                'notices' => $notices,
                'fee_invoices' => $fees,
                'exam_marks' => $examMarks,
                'timetable' => $timetable,
            ];
        })->values();

        return response()->json([
            'parent' => [
                'id' => $parent->id,
                'name' => $parent->name,
                'email' => $parent->email,
            ],
            'children' => $childrenData,
        ]);
    }

    public function addChild(Request $request): JsonResponse
    {
        $parent = $request->user();
        abort_unless($parent->role === 'parent', 403, 'Parent account required.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'grade_level' => ['required', 'string', 'max:32'],
            'preferred_language' => ['nullable', 'in:en,ar,ml,hi'],
        ]);

        $student = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => 'student',
            'grade_level' => $validated['grade_level'],
            'preferred_language' => $validated['preferred_language'] ?? 'ar',
            'avatar_color' => 'sky',
            'parental_consent_accepted_at' => now(),
        ]);

        ParentStudentLink::create([
            'parent_user_id' => $parent->id,
            'student_user_id' => $student->id,
            'relationship' => 'parent',
            'is_primary' => true,
        ]);

        return response()->json(['child' => $student], 201);
    }

    public function acknowledgeDiary(Request $request, DiaryEntry $entry): JsonResponse
    {
        $parent = $request->user();
        abort_unless(in_array($parent->role, ['parent', 'platform_admin'], true), 403);

        $validated = $request->validate([
            'student_user_id' => ['nullable', 'integer'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);

        $ack = DiaryAcknowledgement::updateOrCreate(
            ['diary_entry_id' => $entry->id, 'parent_user_id' => $parent->id],
            [
                'student_user_id' => $validated['student_user_id'] ?? null,
                'note' => $validated['note'] ?? 'Acknowledged by parent',
                'acknowledged_at' => now(),
            ]
        );

        return response()->json(['acknowledgement' => $ack], 201);
    }

    public function payFeeInvoice(Request $request, FeeInvoice $invoice): JsonResponse
    {
        $parent = $request->user();
        abort_unless(in_array($parent->role, ['parent', 'platform_admin'], true), 403);

        $isMyChild = $parent->role === 'platform_admin'
            || $parent->children()->where('users.id', $invoice->student_user_id)->exists();
        abort_unless($isMyChild, 403, 'You can only pay invoices belonging to your linked children.');

        $invoice->update([
            'status' => 'paid',
            'paid_at' => now(),
            'receipt_no' => $invoice->receipt_no ?: ('RCPT-FEE-'.$invoice->school_id.'-'.strtoupper(Str::random(6))),
        ]);

        return response()->json(['invoice' => $invoice->fresh('school:id,name')]);
    }
}
