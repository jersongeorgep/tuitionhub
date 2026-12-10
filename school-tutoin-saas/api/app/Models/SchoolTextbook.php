<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SchoolTextbook extends Model
{
    protected $fillable = [
        'school_id',
        'textbook_id',
        'selected_by_user_id',
        'is_active',
        'selected_at',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'selected_at' => 'datetime',
        ];
    }

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }

    public function textbook(): BelongsTo
    {
        return $this->belongsTo(Textbook::class);
    }
}
