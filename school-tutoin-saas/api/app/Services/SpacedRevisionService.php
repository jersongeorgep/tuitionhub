<?php

namespace App\Services;

use App\Models\Chapter;
use App\Models\ConceptRevisionSchedule;
use App\Models\ExamMark;
use App\Models\Question;
use App\Models\StructuredTestAttempt;
use App\Models\User;
use Illuminate\Support\Str;

class SpacedRevisionService
{
    /**
     * Whatever a student learns today is automatically scheduled to repeat as
     * short, bite-sized concepts across the next 4 consecutive days (Day +1, +2, +3, +4)
     * for EVERY core concept in the chapter.
     */
    public function scheduleFourDayLoop(User $student, Chapter $chapter): int
    {
        $chapter->loadMissing('paragraphs');
        $concepts = [];

        if (! empty($chapter->revision_notes['key_points'])) {
            foreach (array_slice($chapter->revision_notes['key_points'], 0, 3) as $kp) {
                $concepts[] = [
                    'title' => Str::limit((string) ($kp['heading'] ?? $chapter->title), 150, ''),
                    'short' => (string) ($kp['note'] ?? $chapter->summary ?? $chapter->title),
                    'fact' => isset($kp['page']) ? "Textbook Page {$kp['page']} • {$chapter->title}" : $chapter->title,
                ];
            }
        }

        if ($concepts === []) {
            foreach ($chapter->paragraphs->take(2) as $idx => $p) {
                $concepts[] = [
                    'title' => Str::limit((string) ($p->heading ?: "{$chapter->title} — Concept ".($idx + 1)), 150, ''),
                    'short' => (string) ($p->simple_explanation ?: Str::limit($p->body_text, 160)),
                    'fact' => "Page {$p->page_number} • {$chapter->title}",
                ];
            }
        }

        $created = 0;
        foreach ($concepts as $concept) {
            for ($day = 1; $day <= 4; $day++) {
                $record = ConceptRevisionSchedule::firstOrCreate(
                    [
                        'student_user_id' => $student->id,
                        'chapter_id' => $chapter->id,
                        'concept_title' => $concept['title'],
                        'day_number' => $day,
                    ],
                    [
                        'short_concept' => $concept['short'],
                        'key_fact' => $concept['fact'],
                        'due_date' => now()->addDays($day - 1)->toDateString(),
                    ]
                );

                if ($record->wasRecentlyCreated) {
                    $created++;
                }
            }
        }

        return $created;
    }

    /**
     * Builds the 4-Tier Assessment Ladder:
     * 1) weekly_speed_revision (Fast 60s rapid-fire prep)
     * 2) weekly_class_test (Weekly Class Test)
     * 3) half_yearly (Half-Yearly Comprehensive Exam)
     * 4) semester (Semester-Wise Full Syllabus Exam)
     */
    public function buildStructuredTest(User $student, string $testType): array
    {
        $meta = match ($testType) {
            'weekly_speed_revision' => [
                'title' => 'Weekly Speed Revision (Class Test Prep)',
                'time_limit_sec' => 120,
                'question_count' => 5,
                'description' => 'Rapid-fire revision of concepts learned across the last 4 days before your Weekly Class Test.',
            ],
            'weekly_class_test' => [
                'title' => 'Weekly Class Test',
                'time_limit_sec' => 300,
                'question_count' => 6,
                'description' => 'Timed weekly class test covering this week\'s chapters and key vocabulary.',
            ],
            'half_yearly' => [
                'title' => 'Half-Yearly Examination',
                'time_limit_sec' => 900,
                'question_count' => 10,
                'description' => 'Mid-year cumulative test spanning multiple subjects and chapters.',
            ],
            default => [
                'title' => 'Semester-Wise Comprehensive Exam',
                'time_limit_sec' => 1200,
                'question_count' => 12,
                'description' => 'Full semester examination covering all published chapters in your syllabus.',
            ],
        };

        $questions = Question::with('chapter:id,title')
            ->whereHas('chapter', fn ($q) => $q->where('review_status', 'published'))
            ->inRandomOrder()
            ->limit($meta['question_count'])
            ->get();

        return [
            'test_type' => $testType,
            'title' => $meta['title'],
            'description' => $meta['description'],
            'time_limit_sec' => $meta['time_limit_sec'],
            'questions' => $questions->map(fn ($q) => [
                'id' => $q->id,
                'chapter_id' => $q->chapter_id,
                'chapter_title' => $q->chapter?->title,
                'question_type' => $q->question_type,
                'prompt' => $q->prompt,
                'options' => $q->options ?? [],
                'correct_answer' => $q->correct_answer,
                'explanation' => $q->explanation,
            ])->values(),
        ];
    }

    public function gradeAndRecordTest(User $student, string $testType, string $title, array $answers, int $durationSeconds = 0): array
    {
        $questionIds = array_map('intval', array_keys($answers));
        $questions = Question::whereIn('id', $questionIds)->get();

        $total = max(1, $questions->count());
        $correct = 0;
        $results = [];
        $chapterIds = [];

        foreach ($questions as $q) {
            $chapterIds[] = $q->chapter_id;
            $submitted = trim((string) ($answers[(string) $q->id] ?? ''));
            $isCorrect = mb_strtolower($submitted) === mb_strtolower(trim((string) $q->correct_answer));
            if ($isCorrect) {
                $correct++;
            }
            $results[] = [
                'question_id' => $q->id,
                'prompt' => $q->prompt,
                'submitted_answer' => $submitted,
                'correct_answer' => $q->correct_answer,
                'is_correct' => $isCorrect,
                'explanation' => $q->explanation,
            ];
        }

        $scorePct = (int) round(($correct / $total) * 100);
        $grade = ExamMark::computeGrade($correct, $total);

        $attempt = StructuredTestAttempt::create([
            'student_user_id' => $student->id,
            'test_type' => $testType,
            'title' => $title,
            'total_questions' => $questions->count(),
            'correct_answers' => $correct,
            'score_pct' => $scorePct,
            'grade' => $grade,
            'duration_seconds' => $durationSeconds,
            'chapter_ids' => array_values(array_unique($chapterIds)),
            'completed_at' => now(),
        ]);

        return [
            'attempt' => $attempt,
            'score_pct' => $scorePct,
            'grade' => $grade,
            'correct_answers' => $correct,
            'total_questions' => $questions->count(),
            'results' => $results,
        ];
    }
}
