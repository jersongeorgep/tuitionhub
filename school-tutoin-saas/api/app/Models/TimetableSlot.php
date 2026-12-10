<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TimetableSlot extends Model
{
    protected $fillable = [
        'school_id',
        'classroom_id',
        'day_of_week',
        'period_time',
        'subject',
        'teacher_name',
        'room',
        'is_exam_slot',
        'exam_date',
    ];

    protected function casts(): array
    {
        return [
            'is_exam_slot' => 'boolean',
            'exam_date' => 'date',
        ];
    }

    public function classroom(): BelongsTo
    {
        return $this->belongsTo(Classroom::class);
    }
}
