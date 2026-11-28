<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Booking extends Model { protected $fillable=['listing_id','teacher_id','student_id','scheduled_at','duration_minutes','mode','status','amount','payment_status','payment_id','notes']; protected $casts=['scheduled_at'=>'datetime','amount'=>'decimal:2']; public function listing(){return $this->belongsTo(TuitionListing::class,'listing_id');} public function teacher(){return $this->belongsTo(User::class,'teacher_id');} public function student(){return $this->belongsTo(User::class,'student_id');} }
