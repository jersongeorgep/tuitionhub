'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock, ShieldCheck, UserCheck } from 'lucide-react';

export default function LegalCompliancePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to School Tutoin
      </Link>

      <div className="rounded-[2rem] border border-slate-200 bg-white p-8 shadow-sm space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-extrabold text-emerald-800">
          <ShieldCheck className="h-4 w-4" />
          Child Safety, Privacy &amp; Governance Policy
        </div>

        <h1 className="text-3xl font-extrabold text-slate-900">
          Privacy Policy, Parental Consent &amp; Terms of Service
        </h1>

        <p className="text-sm leading-relaxed text-slate-600">
          School Tutoin is designed specifically for LKG–Class 12 learners, parents, and international
          schools across Qatar, GCC, and India. We follow strict data minimization, child safety,
          and human-reviewed educational AI standards.
        </p>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <UserCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="mt-2 text-sm font-extrabold text-slate-900">Parental Consent</h2>
            <p className="mt-1 text-xs text-slate-600">
              Student accounts require parent/guardian or school authorization. No public student
              profiles, no open social messaging, and zero targeted advertising to children.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <Lock className="h-5 w-5 text-emerald-600" />
            <h2 className="mt-2 text-sm font-extrabold text-slate-900">Tenant Data Isolation</h2>
            <p className="mt-1 text-xs text-slate-600">
              School attendance, marks, report cards, and fee records are strictly isolated per
              school tenant with immutable audit logging on all administrative actions.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <ShieldCheck className="h-5 w-5 text-amber-600" />
            <h2 className="mt-2 text-sm font-extrabold text-slate-900">Human-Reviewed AI</h2>
            <p className="mt-1 text-xs text-slate-600">
              AI-generated chapter meanings, notes, audio, and cartoon videos always enter teacher
              review before becoming visible to students, and AI never alters official school marks.
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-5 text-xs leading-relaxed text-slate-600">
          <h3 className="text-sm font-extrabold text-slate-900">
            Subscriptions, Trials, Refunds &amp; Account Deletion
          </h3>
          <p>
            • Families can activate a 7-day free trial or cancel auto-renewal anytime from the
            Pricing &amp; Plans page. Students already covered by an active school seat license are
            automatically protected from duplicate family billing.
          </p>
          <p>
            • Parents and school administrators may request full account export or permanent data
            deletion at any time via their School Administrator or Super-Admin ERP control plane.
          </p>
        </div>
      </div>
    </div>
  );
}
