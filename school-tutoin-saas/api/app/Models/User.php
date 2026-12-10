<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'phone',
        'preferred_language',
        'grade_level',
        'avatar_color',
        'is_active',
        'parental_consent_accepted_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'parental_consent_accepted_at' => 'datetime',
        ];
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(SchoolMembership::class);
    }

    public function schools(): BelongsToMany
    {
        return $this->belongsToMany(School::class, 'school_memberships')
            ->withPivot(['role', 'member_code', 'is_active', 'joined_at'])
            ->withTimestamps();
    }

    public function children(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'parent_student_links', 'parent_user_id', 'student_user_id')
            ->withPivot(['relationship', 'is_primary'])
            ->withTimestamps();
    }

    public function parents(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'parent_student_links', 'student_user_id', 'parent_user_id')
            ->withPivot(['relationship', 'is_primary'])
            ->withTimestamps();
    }

    public function studentSubscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class, 'student_user_id');
    }

    public function paidSubscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class, 'payer_user_id');
    }

    public function schoolSeatAllocations(): HasMany
    {
        return $this->hasMany(SchoolSeatAllocation::class, 'student_user_id');
    }

    public function vocabularyEntries(): HasMany
    {
        return $this->hasMany(VocabularyNotebook::class, 'student_user_id');
    }

    public function chapterProgress(): HasMany
    {
        return $this->hasMany(StudentChapterProgress::class, 'student_user_id');
    }

    public function classroomEnrollments(): HasMany
    {
        return $this->hasMany(ClassroomEnrollment::class, 'student_user_id');
    }

    public function hasSchoolRole(int $schoolId, array|string $roles): bool
    {
        $roleList = is_array($roles) ? $roles : [$roles];

        return $this->memberships()
            ->where('school_id', $schoolId)
            ->where('is_active', true)
            ->whereIn('role', $roleList)
            ->exists();
    }
}
