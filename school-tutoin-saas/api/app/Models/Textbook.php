<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Textbook extends Model
{
    protected $fillable = [
        'board_id',
        'publisher_id',
        'title',
        'syllabus_name',
        'grade_level',
        'grade_band',
        'subject',
        'language',
        'cover_theme',
        'is_free_sample',
    ];

    protected function casts(): array
    {
        return [
            'is_free_sample' => 'boolean',
        ];
    }

    public function board(): BelongsTo
    {
        return $this->belongsTo(Board::class);
    }

    public function publisher(): BelongsTo
    {
        return $this->belongsTo(Publisher::class);
    }

    public function versions(): HasMany
    {
        return $this->hasMany(TextbookVersion::class);
    }
}
