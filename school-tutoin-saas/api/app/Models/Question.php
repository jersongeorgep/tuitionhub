<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Question extends Model
{
    protected $fillable = [
        'chapter_id',
        'question_type',
        'difficulty',
        'prompt',
        'options',
        'correct_answer',
        'explanation',
        'source_page',
        'order_index',
    ];

    protected function casts(): array
    {
        return [
            'options' => 'array',
        ];
    }

    public function chapter(): BelongsTo
    {
        return $this->belongsTo(Chapter::class);
    }
}
