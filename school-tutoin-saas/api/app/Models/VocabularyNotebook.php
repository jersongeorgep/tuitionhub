<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VocabularyNotebook extends Model
{
    protected $fillable = [
        'student_user_id',
        'word_span_id',
        'chapter_id',
        'mastery_status',
        'notes',
        'saved_at',
    ];

    protected function casts(): array
    {
        return [
            'saved_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_user_id');
    }

    public function wordSpan(): BelongsTo
    {
        return $this->belongsTo(WordSpan::class);
    }

    public function chapter(): BelongsTo
    {
        return $this->belongsTo(Chapter::class);
    }
}
