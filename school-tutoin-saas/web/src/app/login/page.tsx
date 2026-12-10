'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, Mail, School, User as UserIcon } from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

export default function LoginPage() {
  const { loginWithCredentials, registerAccount, demoLogin } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<'student' | 'parent' | 'school_admin'>('student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gradeLevel, setGradeLevel] = useState('Year 4');
  const [schoolName, setSchoolName] = useState('');
  const [schoolCity, setSchoolCity] = useState('Doha');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const routeByRole = (userRole: string) => {
    if (userRole === 'platform_admin') return '/admin';
    if (userRole === 'school_admin' || userRole === 'teacher') return '/school';
    if (userRole === 'parent') return '/parent';
    return '/student';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const u =
        mode === 'login'
          ? await loginWithCredentials(email, password)
          : await registerAccount({
              name,
              email,
              password,
              role,
              grade_level: role === 'student' ? gradeLevel : null,
              school_name: role === 'school_admin' ? schoolName : null,
              school_city: role === 'school_admin' ? schoolCity : null,
            });
      router.push(routeByRole(u.role));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm lg:col-span-7">
          <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
            {(['login', 'register'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                  mode === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {tab === 'login' ? 'Sign In' : 'Create SaaS Account'}
              </button>
            ))}
          </div>

          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">
            {mode === 'login' ? 'Welcome back to School Tutoin' : 'Start with School Tutoin'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {mode === 'login'
              ? 'Sign in with your Student, Parent, Teacher, School Admin, or Platform Admin account.'
              : 'Register as a Student, Parent, or onboard a new School with an instant 30-day pilot license.'}
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Account Type
                  </label>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(
                      [
                        ['student', 'Student'],
                        ['parent', 'Parent'],
                        ['school_admin', 'New School'],
                      ] as const
                    ).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setRole(val)}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          role === val
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">Full Name</label>
                  <div className="relative mt-1">
                    <UserIcon className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Arjun Krishnan"
                      className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                {role === 'student' && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Class / Grade</label>
                    <select
                      value={gradeLevel}
                      onChange={(e) => setGradeLevel(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    >
                      {['LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'].map(
                        (g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                )}

                {role === 'school_admin' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-slate-700">School Name</label>
                      <div className="relative mt-1">
                        <School className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={schoolName}
                          onChange={(e) => setSchoolName(e.target.value)}
                          placeholder="e.g., Sunrise Public School"
                          className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700">City</label>
                      <input
                        type="text"
                        value={schoolCity}
                        onChange={(e) => setSchoolCity(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700">Email Address</label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Password</label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {mode === 'register' && (
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <input type="checkbox" required defaultChecked className="mt-0.5" />
                <span>
                  I confirm parental/guardian authorization (for learners under 18) and agree to the{' '}
                  <Link href="/legal" className="font-bold text-indigo-600 hover:underline">
                    Child Safety, Privacy Policy &amp; Terms of Service
                  </Link>
                  .
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Instant Demo Accounts Panel */}
        <div className="rounded-3xl border border-indigo-100 bg-indigo-50/50 p-7 lg:col-span-5">
          <h2 className="text-lg font-bold text-slate-900">Instant Demo Accounts</h2>
          <p className="mt-1 text-xs text-slate-600">
            All seeded accounts also work with password <code className="rounded bg-white px-1.5 py-0.5 font-mono">Password123!</code>
          </p>

          <div className="mt-5 space-y-2.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await demoLogin(acc.email);
                    router.push(acc.route);
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="flex w-full items-center justify-between rounded-2xl border border-white bg-white p-3.5 text-left shadow-xs transition hover:border-indigo-300"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900">{acc.label}</div>
                  <div className="text-xs text-slate-500">{acc.sub}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-indigo-600">{acc.email}</div>
                </div>
                <ArrowRight className="h-4 w-4 text-indigo-500" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
