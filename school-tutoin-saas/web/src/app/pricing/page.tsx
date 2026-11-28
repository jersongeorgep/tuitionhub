'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';
import type { Plan } from '@/lib/types';

export default function PricingPage() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [message, setMessage] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(
    null
  );
  const [busyCode, setBusyCode] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ plans: Plan[] }>('/plans')
      .then((res) => setPlans(res.plans))
      .catch(() => {});
  }, []);

  const individualPlans = plans.filter((p) => p.audience === 'individual');
  const schoolPlans = plans.filter((p) => p.audience === 'school');

  const handleCheckout = async (planCode: string) => {
    if (!user) {
      router.push('/login');
      return;
    }
    setBusyCode(planCode);
    setMessage(null);
    try {
      await apiFetch('/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ plan_code: planCode, demo_instant_pay: true }),
      });
      await refreshUser();
      setMessage({
        type: 'success',
        text: 'Subscription activated (Razorpay sandbox verified)! All chapters are now unlocked.',
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setMessage({ type: 'info', text: err.message });
      } else {
        setMessage({
          type: 'error',
          text: err instanceof ApiError ? err.message : 'Checkout failed.',
        });
      }
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-bold text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" />
          Hybrid Direct-to-Parent &amp; School Licensing
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Simple pricing for families and schools
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Students enrolled under an active School License automatically unlock home learning with
          zero duplicate billing.
        </p>
      </div>

      {user?.entitlement?.source === 'school_license' && (
        <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>
            You already have full paid access covered by{' '}
            <strong>{user.entitlement.school_name}</strong>. Our entitlement engine prevents
            accidental duplicate individual subscriptions.
          </span>
        </div>
      )}

      {message && (
        <div
          className={`mx-auto max-w-3xl rounded-2xl border px-5 py-3.5 text-sm font-semibold ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : message.type === 'info'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Individual Student Plans */}
      <section>
        <h2 className="text-xl font-extrabold text-slate-900">Individual Student &amp; Parent Plans</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {individualPlans.map((plan) => (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-3xl border bg-white p-6 shadow-xs ${
                plan.code === 'student_plus'
                  ? 'border-indigo-500 ring-2 ring-indigo-100'
                  : 'border-slate-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {plan.billing_cycle}
                </div>
                <h3 className="mt-1 text-lg font-extrabold text-slate-900">{plan.name}</h3>
                <div className="mt-3 text-3xl font-extrabold text-slate-950">
                  ₹{plan.price_inr.toLocaleString('en-IN')}
                  <span className="text-xs font-medium text-slate-500">
                    /{plan.billing_cycle === 'annual' ? 'year' : 'month'}
                  </span>
                </div>
                <ul className="mt-5 space-y-2 text-xs text-slate-600">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {plan.price_inr > 0 ? (
                <button
                  type="button"
                  disabled={busyCode === plan.code}
                  onClick={() => handleCheckout(plan.code)}
                  className="mt-6 w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {busyCode === plan.code ? 'Activating...' : 'Activate Plan (Demo Razorpay)'}
                </button>
              ) : (
                <div className="mt-6 rounded-xl bg-slate-100 py-2.5 text-center text-xs font-bold text-slate-600">
                  Included Free
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* School Annual Licenses */}
      <section>
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-emerald-600" />
          <h2 className="text-xl font-extrabold text-slate-900">
            School Annual Licenses (B2B Multi-Tenant)
          </h2>
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {schoolPlans.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  {plan.includes_erp ? 'Includes School ERP' : 'Learning Access'}
                </span>
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">{plan.name}</h3>
                <div className="mt-2 text-3xl font-extrabold text-slate-950">
                  ₹{plan.per_student_annual_inr}
                  <span className="text-xs font-medium text-slate-500">/student/year</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => router.push('/login')}
                className="mt-6 w-full rounded-xl border border-emerald-600 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
              >
                Start 30-Day School Pilot
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
