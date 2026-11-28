<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class TuitionListing extends Model { protected $fillable=['teacher_id','subject_id','title','description','grade_level','mode','location','price','duration_minutes','status']; protected $casts=['price'=>'decimal:2']; public function teacher(){return $this->belongsTo(User::class,'teacher_id');} public function subject(){return $this->belongsTo(Subject::class);} public function bookings(){return $this->hasMany(Booking::class,'listing_id');} }
