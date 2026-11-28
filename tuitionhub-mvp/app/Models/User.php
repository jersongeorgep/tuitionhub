<?php
namespace App\Models;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;
class User extends Authenticatable { use Notifiable, HasRoles; protected $fillable=['name','email','password','phone']; protected $hidden=['password','remember_token']; protected function casts(): array { return ['email_verified_at'=>'datetime','password'=>'hashed']; } public function teacherProfile(){return $this->hasOne(TeacherProfile::class);} public function studentProfile(){return $this->hasOne(StudentProfile::class);} public function listings(){return $this->hasMany(TuitionListing::class,'teacher_id');} public function bookingsAsStudent(){return $this->hasMany(Booking::class,'student_id');} }
