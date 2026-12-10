<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StructuredTestAttempt extends Model
{
    protected $fillable = [
        'student_user_id',
        'test_type',
        'title',
        'total_questions',
        'correct_answers',
        'score_pct',
        'grade',
        'duration_seconds',
        'chapter_ids',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'chapter_ids' => 'array',
            'completed_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_user_id');
    }
}
