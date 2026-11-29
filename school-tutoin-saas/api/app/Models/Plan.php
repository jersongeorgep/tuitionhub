<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Plan extends Model
{
    protected $fillable = [
        'code',
        'name',
        'audience',
        'billing_cycle',
        'price_inr',
        'currency',
        'per_student_annual_inr',
        'features',
        'includes_erp',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'features' => 'array',
            'includes_erp' => 'boolean',
            'is_active' => 'boolean',
        ];
    }
}
