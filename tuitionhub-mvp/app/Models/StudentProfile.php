<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class StudentProfile extends Model { protected $fillable=['user_id','grade','board','guardian_name','guardian_phone']; public function user(){return $this->belongsTo(User::class);} }
