<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Chapter extends Model
{
    protected $fillable = [
        'textbook_version_id',
        'chapter_number',
        'title',
        'slug',
        'summary',
        'learning_objectives',
        'key_concepts',
        'revision_notes',
        'slide_outline',
        'worksheet_items',
        'flashcards',
        'audio_lesson',
        'cartoon_video_scenes',
        'estimated_minutes',
        'is_free_preview',
        'review_status',
        'reviewed_by_user_id',
        'reviewed_at',
        'review_notes',
        'source_reference',
        'source_pdf_path',
        'source_pages',
        'cover_image_url',
        'ai_model_used',
        'version_hash',
    ];

    protected function casts(): array
    {
        return [
            'learning_objectives' => 'array',
            'key_concepts' => 'array',
            'revision_notes' => 'array',
            'slide_outline' => 'array',
            'worksheet_items' => 'array',
            'flashcards' => 'array',
            'audio_lesson' => 'array',
            'cartoon_video_scenes' => 'array',
            'source_pages' => 'array',
            'is_free_preview' => 'boolean',
            'reviewed_at' => 'datetime',
        ];
    }

    public function textbookVersion(): BelongsTo
    {
        return $this->belongsTo(TextbookVersion::class);
    }

    public function paragraphs(): HasMany
    {
        return $this->hasMany(Paragraph::class)->orderBy('order_index');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class)->orderBy('order_index');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(ContentReview::class)->latest('created_at');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_user_id');
    }
}
