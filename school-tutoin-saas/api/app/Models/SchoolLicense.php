<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SchoolLicense extends Model
{
    protected $fillable = [
        'school_id',
        'plan_id',
        'seat_quota',
        'seats_used',
        'max_textbooks',
        'includes_erp',
        'status',
        'starts_at',
        'ends_at',
        'contract_amount_inr',
        'currency',
    ];

    protected function casts(): array
    {
        return [
            'includes_erp' => 'boolean',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function seatAllocations(): HasMany
    {
        return $this->hasMany(SchoolSeatAllocation::class);
    }
}
