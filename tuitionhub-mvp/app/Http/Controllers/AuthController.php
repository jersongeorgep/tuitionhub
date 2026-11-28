<?php
namespace App\Http\Controllers;
use App\Models\User; use Illuminate\Http\Request; use Illuminate\Support\Facades\Auth; use Illuminate\Support\Facades\Hash; use Illuminate\Validation\Rules\Password;
class AuthController extends Controller {
 public function showLogin(){return inertia('Auth/Login');}
 public function login(Request $r){$data=$r->validate(['email'=>'required|email','password'=>'required']); if(!Auth::attempt($data,$r->boolean('remember'))) return back()->withErrors(['email'=>'The supplied credentials are incorrect.']); $r->session()->regenerate(); return redirect()->intended(route('dashboard'));}
 public function showRegister(){return inertia('Auth/Register');}
 public function register(Request $r){$data=$r->validate(['name'=>'required|string|max:120','email'=>'required|email|unique:users','phone'=>'nullable|string|max:30','password'=>['required','confirmed',Password::min(8)],'account_type'=>'required|in:student,teacher']); $accountType=$data['account_type']; unset($data['account_type']); $user=User::create($data); $user->assignRole($accountType); if($accountType==='teacher') $user->teacherProfile()->create(['verification_status'=>'pending']); else $user->studentProfile()->create([]); Auth::login($user); $r->session()->regenerate(); return redirect()->route('dashboard'); }
 public function logout(Request $r){Auth::logout();$r->session()->invalidate();$r->session()->regenerateToken();return redirect()->route('home');}
}
