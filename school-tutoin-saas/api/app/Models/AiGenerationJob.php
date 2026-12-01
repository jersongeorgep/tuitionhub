<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiGenerationJob extends Model
{
    protected $fillable = [
        'school_id',
        'textbook_version_id',
        'chapter_id',
        'submitted_by_user_id',
        'chapter_title',
        'source_filename',
        'source_pdf_path',
        'source_type',
        'raw_source_text',
        'target_language',
        'provider',
        'model_name',
        'status',
        'progress_pct',
        'error_message',
        'output_summary',
        'started_at',
        'finished_at',
    ];

    protected function casts(): array
    {
        return [
            'output_summary' => 'array',
            'started_at' => 'datetime',
            'finished_at' => 'datetime',
        ];
    }

    public function textbookVersion(): BelongsTo
    {
        return $this->belongsTo(TextbookVersion::class);
    }

    public function chapter(): BelongsTo
    {
        return $this->belongsTo(Chapter::class);
    }

    public function submittedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by_user_id');
    }
}
