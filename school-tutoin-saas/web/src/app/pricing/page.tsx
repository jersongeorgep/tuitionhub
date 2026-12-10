'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, CheckCircle2, Globe, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { type CurrencyCode, useCurrency } from '@/context/CurrencyContext';
import { apiFetch, ApiError } from '@/lib/api';
import type { Plan } from '@/lib/types';

export default function PricingPage() {
  const { user, refreshUser } = useAuth();
  const { currency, currencies, setCurrencyCode, formatMoney } = useCurrency();
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [message, setMessage] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(
    null
  );
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [trialBusy, setTrialBusy] = useState(false);

  const handleStartTrial = async () => {
    if (!user) {
      router.push('/login');
      return;
    }
    setTrialBusy(true);
    setMessage(null);
    try {
      await apiFetch('/billing/start-trial', {
        method: 'POST',
        body: JSON.stringify({ plan_code: 'student_plus' }),
      });
      await refreshUser();
      setMessage({
        type: 'success',
        text: '🎉 7-Day Free Trial activated! All Student Plus chapters, AI Study Buddy & Cartoon Videos are unlocked.',
      });
    } catch (err) {
      setMessage({
        type: 'info',
        text: err instanceof ApiError ? err.message : 'Unable to start trial.',
      });
    } finally {
      setTrialBusy(false);
    }
  };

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
        text: `Subscription activated in ${currency.code}! All international curriculum chapters are now unlocked.`,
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
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-extrabold text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" />
          Qatar &amp; GCC Multi-Currency Pricing • Cambridge, IB, British &amp; MOEHE
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Transparent plans for Doha families &amp; international schools
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Switch currencies anytime below. Students covered under an active school license unlock
          home study automatically with zero duplicate billing.
        </p>

        {/* Interactive Multi-Currency Pill Bar */}
        <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
          <span className="inline-flex items-center gap-1 px-2.5 text-xs font-bold text-slate-500">
            <Globe className="h-3.5 w-3.5 text-indigo-600" />
            Currency:
          </span>
          {currencies.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setCurrencyCode(c.code as CurrencyCode)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                currency.code === c.code
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {c.code}
            </button>
          ))}
        </div>
      </div>

      {/* 7-Day Free Trial Banner (Spec Page 9) */}
      {user && !user.entitlement?.has_paid_access && (
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-violet-50 p-5 shadow-xs">
          <div>
            <div className="text-sm font-extrabold text-slate-900">
              🎁 Try Student Plus Free for 7 Days — No Card Needed
            </div>
            <div className="text-xs text-slate-600">
              Unlock every Cambridge, IB &amp; Qatar chapter, Cartoon Video, Audio Lesson &amp; AI
              Study Buddy immediately.
            </div>
          </div>
          <button
            type="button"
            disabled={trialBusy}
            onClick={handleStartTrial}
            className="btn-tactile rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            {trialBusy ? 'Activating Trial...' : 'Start 7-Day Free Trial'}
          </button>
        </div>
      )}

      {user?.entitlement?.source === 'school_license' && (
        <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>
            You already have full paid access covered by{' '}
            <strong>{user.entitlement.school_name}</strong>. Our entitlement engine prevents
            duplicate family billing.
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
        <h2 className="text-xl font-extrabold text-slate-900">
          Individual Student &amp; Family Plans ({currency.name})
        </h2>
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
                  {formatMoney(plan.price_inr)}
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
                  className="btn-tactile mt-6 w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {busyCode === plan.code ? 'Activating...' : `Activate (${formatMoney(plan.price_inr)})`}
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
            Qatar &amp; International School Annual Licenses ({currency.code})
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
                  {formatMoney(plan.per_student_annual_inr ?? 0)}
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
                className="btn-tactile mt-6 w-full rounded-xl border-2 border-emerald-600 py-2.5 text-xs font-extrabold text-emerald-700 hover:bg-emerald-50"
              >
                Start 30-Day Qatar School Pilot
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
