<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Board extends Model
{
    protected $fillable = ['name', 'code', 'region', 'description'];

    public function textbooks(): HasMany
    {
        return $this->hasMany(Textbook::class);
    }
}
