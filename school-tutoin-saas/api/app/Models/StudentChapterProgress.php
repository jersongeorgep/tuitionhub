<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentChapterProgress extends Model
{
    protected $table = 'student_chapter_progress';

    protected $fillable = [
        'student_user_id',
        'chapter_id',
        'paragraphs_read_count',
        'words_tapped_count',
        'quiz_attempts_count',
        'best_quiz_score_pct',
        'weak_topics',
        'completed_at',
        'last_accessed_at',
    ];

    protected function casts(): array
    {
        return [
            'weak_topics' => 'array',
            'completed_at' => 'datetime',
            'last_accessed_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_user_id');
    }

    public function chapter(): BelongsTo
    {
        return $this->belongsTo(Chapter::class);
    }
}
