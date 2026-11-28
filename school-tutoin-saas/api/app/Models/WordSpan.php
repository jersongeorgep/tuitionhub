<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WordSpan extends Model
{
    protected $fillable = [
        'paragraph_id',
        'start_offset',
        'end_offset',
        'surface_word',
        'lemma',
        'part_of_speech',
        'ipa_phonetic',
        'meaning_en',
        'translations',
        'simple_example',
        'difficulty_level',
        'audio_normal_url',
        'audio_slow_url',
    ];

    protected function casts(): array
    {
        return [
            'translations' => 'array',
        ];
    }

    public function paragraph(): BelongsTo
    {
        return $this->belongsTo(Paragraph::class);
    }
}
