<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Paragraph extends Model
{
    protected $fillable = [
        'chapter_id',
        'order_index',
        'page_number',
        'heading',
        'body_text',
        'simple_explanation',
        'audio_url',
        'illustration_caption',
    ];

    public function chapter(): BelongsTo
    {
        return $this->belongsTo(Chapter::class);
    }

    public function wordSpans(): HasMany
    {
        return $this->hasMany(WordSpan::class)->orderBy('start_offset');
    }
}
