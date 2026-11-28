<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class TeacherProfile extends Model { protected $fillable=['user_id','bio','qualification','experience_years','verification_status','languages']; protected $casts=['languages'=>'array']; public function user(){return $this->belongsTo(User::class);} }
