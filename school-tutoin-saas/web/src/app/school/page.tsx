'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Plus,
  Printer,
  Receipt,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { apiFetch, ApiError } from '@/lib/api';
import { ProgressRing } from '@/components/ProgressRing';

interface SchoolDashboardData {
  school: {
    id: number;
    name: string;
    code: string;
    city: string;
    academic_year: string;
    status: string;
  };
  license: {
    seat_quota: number;
    seats_used: number;
    status: string;
    ends_at: string;
    plan?: { name: string };
  } | null;
  metrics: {
    total_students: number;
    classrooms_count: number;
    present_today: number;
    absent_today: number;
    pending_fees_inr: number;
    seats_used: number;
    seat_quota: number;
  };
  classrooms: Array<{
    id: number;
    name: string;
    grade_level: string;
    section: string;
    enrollments_count: number;
  }>;
  recent_notices: Array<{
    id: number;
    title: string;
    body: string;
    priority: string;
    published_at: string;
  }>;
  recent_diary: Array<{
    id: number;
    subject: string;
    entry_type: string;
    title: string;
    description: string;
    due_date: string | null;
    classroom?: { name: string };
    chapter?: { id: number; title: string } | null;
  }>;
}

interface EnrolledStudent {
  enrollment_id: number;
  roll_number: string;
  classroom: { id: number; name: string };
  student: { id: number; name: string; email: string; grade_level: string };
  entitlement: { source: string; plan_name: string } | null;
}

interface FeeItem {
  id: number;
  title: string;
  amount_inr: number;
  due_date: string;
  status: string;
  receipt_no: string | null;
  student: { name: string; email: string };
}

interface TimetableSlotItem {
  id: number;
  day_of_week: string;
  period_time: string;
  subject: string;
  teacher_name: string | null;
  room: string | null;
  is_exam_slot: boolean;
  exam_date: string | null;
  classroom?: { id: number; name: string };
}

interface ExamItem {
  id: number;
  title: string;
  term: string;
  subject: string;
  exam_date: string;
  max_marks: number;
  passing_marks: number;
  status: string;
  classroom?: { id: number; name: string };
  marks: Array<{
    id: number;
    student_user_id: number;
    marks_obtained: number;
    grade: string;
    remarks: string | null;
    student?: { id: number; name: string; email: string };
  }>;
  analytics?: { graded_count: number; average_marks: number; pass_rate_pct: number };
}

export default function SchoolErpPage() {
  const { user, loading: authLoading, demoLogin } = useAuth();
  const { formatMoney } = useCurrency();
  const [tab, setTab] = useState<
    'overview' | 'students' | 'diary' | 'timetable' | 'exams' | 'notices_fees'
  >('overview');
  const [data, setData] = useState<SchoolDashboardData | null>(null);
  const [students, setStudents] = useState<EnrolledStudent[]>([]);
  const [fees, setFees] = useState<FeeItem[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlotItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [reportCard, setReportCard] = useState<{
    school: { name: string; code: string; city: string; academic_year: string };
    student: { id: number; name: string; email: string; grade_level: string };
    overall_pct: number;
    overall_grade: string;
    marks: Array<{
      id: number;
      marks_obtained: number;
      grade: string;
      remarks: string | null;
      exam: { title: string; subject: string; term: string; max_marks: number };
    }>;
  } | null>(null);
  const [slotForm, setSlotForm] = useState({
    classroom_id: '',
    day_of_week: 'Sunday',
    period_time: '11:15 - 12:00',
    subject: 'English',
    teacher_name: '',
    room: 'Room 204',
    is_exam_slot: false,
  });
  const [examForm, setExamForm] = useState({
    classroom_id: '',
    title: '',
    term: 'Term 2',
    subject: 'Science',
    exam_date: '',
    max_marks: 100,
    passing_marks: 40,
  });
  const [marksDraft, setMarksDraft] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Forms (dates populated client-side in useEffect for Next.js 16 prerender safety)
  const [attendanceDate, setAttendanceDate] = useState('');
  const [attendanceMap, setAttendanceMap] = useState<Record<number, string>>({});
  const [csvClassroomId, setCsvClassroomId] = useState<string>('');
  const [csvText, setCsvText] = useState(
    'name,email,roll_number\nLayla Al-Kuwari,layla.student@dohaintl.edu.qa,DIA-04A-02\nZaid Al-Harbi,zaid.student@dohaintl.edu.qa,DIA-04A-03'
  );
  const [diaryForm, setDiaryForm] = useState({
    classroom_id: '',
    subject: 'English',
    entry_type: 'homework',
    title: '',
    description: '',
    chapter_id: '1',
    due_date: '',
  });
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    body: '',
    priority: 'important',
  });

  const activeSchoolId = user?.memberships?.[0]?.school_id ?? (user?.role === 'platform_admin' ? 1 : null);

  const loadSchoolData = async (schoolId: number) => {
    setLoading(true);
    try {
      const [dash, studRes, feeRes, ttRes, examRes] = await Promise.all([
        apiFetch<SchoolDashboardData>(`/schools/${schoolId}/dashboard`),
        apiFetch<{ students: EnrolledStudent[] }>(`/schools/${schoolId}/students`),
        apiFetch<{ invoices: FeeItem[] }>(`/schools/${schoolId}/fees`),
        apiFetch<{ slots: TimetableSlotItem[] }>(`/schools/${schoolId}/timetable`),
        apiFetch<{ exams: ExamItem[] }>(`/schools/${schoolId}/exams`),
      ]);
      setData(dash);
      setStudents(studRes.students);
      setFees(feeRes.invoices);
      setTimetable(ttRes.slots);
      setExams(examRes.exams);

      const firstClassId = dash.classrooms[0]?.id ? String(dash.classrooms[0].id) : '';
      setCsvClassroomId((prev) => prev || firstClassId);
      setDiaryForm((prev) => ({ ...prev, classroom_id: prev.classroom_id || firstClassId }));
      setSlotForm((prev) => ({ ...prev, classroom_id: prev.classroom_id || firstClassId }));
      setExamForm((prev) => ({ ...prev, classroom_id: prev.classroom_id || firstClassId }));

      const initAtt: Record<number, string> = {};
      studRes.students.forEach((s) => {
        initAtt[s.student.id] = 'present';
      });
      setAttendanceMap(initAtt);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const inTwoDays = new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10);
    setAttendanceDate((prev) => prev || today);
    setDiaryForm((prev) => ({ ...prev, due_date: prev.due_date || inTwoDays }));
    setExamForm((prev) => ({ ...prev, exam_date: prev.exam_date || inTwoDays }));
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !activeSchoolId) {
      setLoading(false);
      return;
    }
    loadSchoolData(activeSchoolId);
  }, [user, authLoading, activeSchoolId]);

  if (
    !authLoading &&
    (!user || !['school_admin', 'teacher', 'platform_admin'].includes(user.role))
  ) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Building2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
          School Management ERP Workspace
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Tenant-isolated workspace for school principals and teachers: manage classrooms, bulk CSV
          student enrollment, seat licenses, daily attendance, digital diary, notices, and fees.
        </p>
        <button
          type="button"
          onClick={() => demoLogin('principal@dohaintl.edu.qa')}
          className="mt-6 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Sign in as Doha Intl Academy Principal
        </button>
      </div>
    );
  }

  const handleSaveAttendance = async () => {
    if (!activeSchoolId || !data?.classrooms[0]) return;
    const classroomId = data.classrooms[0].id;
    const entries = students
      .filter((s) => s.classroom.id === classroomId)
      .map((s) => ({
        student_user_id: s.student.id,
        status: attendanceMap[s.student.id] || 'present',
      }));
    if (entries.length === 0) return;

    await apiFetch(`/schools/${activeSchoolId}/attendance`, {
      method: 'POST',
      body: JSON.stringify({
        classroom_id: classroomId,
        attendance_date: attendanceDate,
        entries,
      }),
    });
    setToast(`Attendance saved for ${entries.length} student(s) on ${attendanceDate}.`);
    await loadSchoolData(activeSchoolId);
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchoolId || !csvClassroomId) return;
    try {
      const res = await apiFetch<{ imported_count: number; errors: string[] }>(
        `/schools/${activeSchoolId}/students/import-csv`,
        {
          method: 'POST',
          body: JSON.stringify({
            classroom_id: Number(csvClassroomId),
            csv_text: csvText,
          }),
        }
      );
      setToast(`Imported ${res.imported_count} student(s) and allocated school seats automatically.`);
      await loadSchoolData(activeSchoolId);
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : 'Import failed.');
    }
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchoolId || !slotForm.classroom_id) return;
    await apiFetch(`/schools/${activeSchoolId}/timetable`, {
      method: 'POST',
      body: JSON.stringify({ ...slotForm, classroom_id: Number(slotForm.classroom_id) }),
    });
    setToast('Timetable slot added.');
    await loadSchoolData(activeSchoolId);
  };

  const handleDeleteSlot = async (slotId: number) => {
    if (!activeSchoolId) return;
    await apiFetch(`/schools/${activeSchoolId}/timetable/${slotId}`, { method: 'DELETE' });
    setToast('Timetable slot removed.');
    await loadSchoolData(activeSchoolId);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchoolId || !examForm.classroom_id) return;
    await apiFetch(`/schools/${activeSchoolId}/exams`, {
      method: 'POST',
      body: JSON.stringify({
        ...examForm,
        classroom_id: Number(examForm.classroom_id),
        max_marks: Number(examForm.max_marks),
        passing_marks: Number(examForm.passing_marks),
      }),
    });
    setExamForm((prev) => ({ ...prev, title: '' }));
    setToast('Examination created! You can now enter student marks below.');
    await loadSchoolData(activeSchoolId);
  };

  const handleSaveMarks = async (exam: ExamItem) => {
    if (!activeSchoolId) return;
    const entries = students.map((s) => ({
      student_user_id: s.student.id,
      marks_obtained: Number(marksDraft[`${exam.id}-${s.student.id}`] ?? 85),
      remarks: 'Graded via School ERP',
    }));
    if (entries.length === 0) return;
    await apiFetch(`/schools/${activeSchoolId}/exams/${exam.id}/marks`, {
      method: 'POST',
      body: JSON.stringify({ entries }),
    });
    setToast(`Marks saved & published for ${exam.title} — parents notified!`);
    await loadSchoolData(activeSchoolId);
  };

  const openReportCard = async (studentId: number) => {
    if (!activeSchoolId) return;
    const rc = await apiFetch<typeof reportCard>(
      `/schools/${activeSchoolId}/exams/report-card/${studentId}`
    );
    setReportCard(rc);
  };

  const handleCreateDiary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchoolId) return;
    await apiFetch(`/schools/${activeSchoolId}/diary`, {
      method: 'POST',
      body: JSON.stringify({
        ...diaryForm,
        classroom_id: Number(diaryForm.classroom_id),
        chapter_id: diaryForm.chapter_id ? Number(diaryForm.chapter_id) : null,
      }),
    });
    setDiaryForm((prev) => ({ ...prev, title: '', description: '' }));
    setToast('Homework posted to Digital Diary and synced to student & parent apps.');
    await loadSchoolData(activeSchoolId);
  };

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchoolId) return;
    await apiFetch(`/schools/${activeSchoolId}/notices`, {
      method: 'POST',
      body: JSON.stringify(noticeForm),
    });
    setNoticeForm({ title: '', body: '', priority: 'important' });
    setToast('School announcement published.');
    await loadSchoolData(activeSchoolId);
  };

  const handleMarkPaid = async (invoiceId: number) => {
    if (!activeSchoolId) return;
    await apiFetch(`/schools/${activeSchoolId}/fees/${invoiceId}/mark-paid`, {
      method: 'POST',
    });
    setToast('Fee marked as PAID and receipt number generated.');
    await loadSchoolData(activeSchoolId);
  };

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-slate-500">
        Loading tenant school workspace...
      </div>
    );
  }

  const seatPct =
    data.metrics.seat_quota > 0
      ? Math.min(100, Math.round((data.metrics.seats_used / data.metrics.seat_quota) * 100))
      : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Illustrated School Header */}
      <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
        <div className="relative h-44 w-full sm:h-52">
          <img
            src="/images/school-campus-dashboard.jpg"
            alt={data.school.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-slate-950/65 to-indigo-950/50" />
          <div className="absolute inset-0 flex flex-wrap items-center justify-between gap-4 p-6 text-white">
            <div>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold text-emerald-200 backdrop-blur-md">
                Tenant Isolated Workspace • {data.school.code} • {data.school.academic_year}
              </span>
              <h1 className="mt-2.5 text-2xl font-extrabold sm:text-3xl">{data.school.name}</h1>
              <p className="mt-1 text-xs text-emerald-100">
                {data.school.city} • License: {data.license?.plan?.name || 'School License'} (
                {data.license?.status?.toUpperCase()})
              </p>
            </div>
            <div className="flex items-center gap-4 rounded-3xl border border-white/20 bg-white/10 p-3.5 backdrop-blur-md">
              <ProgressRing
                value={seatPct}
                size={76}
                strokeWidth={8}
                colorClass="stroke-emerald-300"
                trackClass="stroke-white/20"
                label={`${seatPct}%`}
                sublabel="Seats"
              />
              <div className="pr-2 text-xs">
                <div className="font-extrabold text-white">School Seat Quota</div>
                <div className="text-emerald-200">
                  {data.metrics.seats_used} / {data.metrics.seat_quota} active
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Active Students', data.metrics.total_students],
              ['Present Today', data.metrics.present_today],
              ['Classrooms', data.metrics.classrooms_count],
              ['Pending Fees', formatMoney(data.metrics.pending_fees_inr)],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="text-xs text-slate-500">{k}</div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">{v}</div>
              </div>
            ))}
          </div>

          {/* Workspace Tabs */}
          <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {(
              [
                ['overview', 'Attendance & Overview', CalendarCheck],
                ['students', 'Students & CSV Import', Users],
                ['diary', 'Digital Diary & Homework', BookOpen],
                ['timetable', `Timetable (${timetable.length})`, Clock],
                ['exams', `Exams & Report Cards (${exams.length})`, Award],
                ['notices_fees', 'Notices & Fees', Receipt],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`btn-tactile inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  tab === id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          {toast}
        </div>
      )}

      {/* TAB 1: DAILY ATTENDANCE */}
      {tab === 'overview' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Fast Daily Attendance ({data.classrooms[0]?.name || 'Class 4 - A'})
              </h2>
              <p className="text-xs text-slate-500">
                Official school attendance records are strictly isolated from AI learning tables.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              />
              <button
                type="button"
                onClick={handleSaveAttendance}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Save Attendance
              </button>
            </div>
          </div>

          <div className="mt-5 divide-y divide-slate-100">
            {students.map((s) => (
              <div key={s.enrollment_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {s.student.name}{' '}
                    <span className="font-mono text-xs font-normal text-slate-400">
                      ({s.roll_number})
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">{s.classroom.name}</div>
                </div>
                <div className="flex gap-1.5">
                  {(['present', 'absent', 'late', 'excused'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setAttendanceMap((prev) => ({ ...prev, [s.student.id]: st }))
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                        attendanceMap[s.student.id] === st
                          ? st === 'present'
                            ? 'bg-emerald-600 text-white'
                            : st === 'absent'
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-500 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: STUDENTS & BULK CSV IMPORT */}
      {tab === 'students' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="text-lg font-extrabold text-slate-900">Enrolled Students Roster</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-400">
                  <tr>
                    <th className="py-2">Roll</th>
                    <th className="py-2">Student</th>
                    <th className="py-2">Classroom</th>
                    <th className="py-2">Entitlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s.enrollment_id}>
                      <td className="py-3 font-mono font-semibold text-slate-600">
                        {s.roll_number}
                      </td>
                      <td className="py-3">
                        <div className="font-bold text-slate-900">{s.student.name}</div>
                        <div className="text-slate-500">{s.student.email}</div>
                      </td>
                      <td className="py-3 font-medium text-slate-700">{s.classroom.name}</td>
                      <td className="py-3">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                          {s.entitlement?.plan_name || 'School Seat'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={handleCsvImport}
            className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
              <h2 className="text-lg font-extrabold text-slate-900">Bulk CSV Student Import</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Automatically creates student accounts, links them to the classroom, and assigns
              active seats from your school contract.
            </p>
            <div className="mt-4 space-y-3">
              <select
                value={csvClassroomId}
                onChange={(e) => setCsvClassroomId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                {data.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <textarea
                rows={5}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Import Students &amp; Activate Seats
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: DIGITAL DIARY & HOMEWORK */}
      {tab === 'diary' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateDiary}
            className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-5 space-y-3"
          >
            <h2 className="text-lg font-extrabold text-slate-900">Post Homework / Diary Note</h2>
            <select
              value={diaryForm.classroom_id}
              onChange={(e) => setDiaryForm({ ...diaryForm, classroom_id: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              {data.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Subject (e.g. English)"
                value={diaryForm.subject}
                onChange={(e) => setDiaryForm({ ...diaryForm, subject: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={diaryForm.due_date}
                onChange={(e) => setDiaryForm({ ...diaryForm, due_date: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Homework Title"
              value={diaryForm.title}
              onChange={(e) => setDiaryForm({ ...diaryForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              required
              placeholder="Instructions for students and parents..."
              value={diaryForm.description}
              onChange={(e) => setDiaryForm({ ...diaryForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Publish to Student &amp; Parent Apps
            </button>
          </form>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="text-lg font-extrabold text-slate-900">Recent Digital Diary Entries</h2>
            <div className="mt-4 space-y-3">
              {data.recent_diary.map((d) => (
                <div key={d.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-indigo-600">
                      {d.classroom?.name} • {d.subject}
                    </span>
                    {d.due_date && <span className="text-amber-700">Due {d.due_date.slice(0, 10)}</span>}
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-900">{d.title}</div>
                  <p className="mt-1 text-xs text-slate-600">{d.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3.5: CLASS & EXAM TIMETABLE (SPEC PAGE 10 & 13) */}
      {tab === 'timetable' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddSlot}
            className="grid gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3 lg:grid-cols-7"
          >
            <select
              value={slotForm.classroom_id}
              onChange={(e) => setSlotForm({ ...slotForm, classroom_id: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
            >
              {data.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={slotForm.day_of_week}
              onChange={(e) => setSlotForm({ ...slotForm, day_of_week: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
            >
              {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={slotForm.period_time}
              onChange={(e) => setSlotForm({ ...slotForm, period_time: e.target.value })}
              placeholder="08:00 - 08:45"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={slotForm.subject}
              onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
              placeholder="Subject"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={slotForm.room}
              onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
              placeholder="Room / Lab"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={slotForm.is_exam_slot}
                onChange={(e) => setSlotForm({ ...slotForm, is_exam_slot: e.target.checked })}
              />
              Exam Slot
            </label>
            <button
              type="submit"
              className="btn-tactile inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Slot
            </button>
          </form>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'].map((day) => {
              const daySlots = timetable.filter((s) => s.day_of_week === day);
              return (
                <div key={day} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
                  <div className="border-b border-slate-100 pb-2 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    {day}
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {daySlots.length === 0 ? (
                      <div className="text-[11px] text-slate-400">No periods scheduled</div>
                    ) : (
                      daySlots.map((slot) => (
                        <div
                          key={slot.id}
                          className={`rounded-2xl border p-3 text-xs ${
                            slot.is_exam_slot
                              ? 'border-rose-200 bg-rose-50'
                              : 'border-slate-100 bg-slate-50/80'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] font-bold text-slate-500">
                              {slot.period_time}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(slot.id)}
                              className="text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="mt-1 font-extrabold text-slate-900">
                            {slot.is_exam_slot ? '📝 ' : ''}
                            {slot.subject}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {slot.teacher_name} • {slot.room || 'Classroom'}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3.6: EXAMINATIONS, MARKS & PRINTABLE REPORT CARDS (SPEC PAGE 10 & 13) */}
      {tab === 'exams' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateExam}
            className="grid gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3 lg:grid-cols-7"
          >
            <select
              value={examForm.classroom_id}
              onChange={(e) => setExamForm({ ...examForm, classroom_id: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
            >
              {data.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={examForm.title}
              onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
              placeholder="Exam Title (e.g. Term 2 Science)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
            />
            <input
              type="text"
              required
              value={examForm.subject}
              onChange={(e) => setExamForm({ ...examForm, subject: e.target.value })}
              placeholder="Subject"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="date"
              required
              value={examForm.exam_date}
              onChange={(e) => setExamForm({ ...examForm, exam_date: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={10}
              value={examForm.max_marks}
              onChange={(e) => setExamForm({ ...examForm, max_marks: Number(e.target.value) })}
              placeholder="Max Marks"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="btn-tactile rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-700"
            >
              + Create Exam
            </button>
          </form>

          {/* Student Report Card Quick Viewer */}
          {reportCard && (
            <div className="rounded-3xl border-2 border-indigo-400 bg-white p-6 shadow-lg space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                  <div className="text-[11px] font-extrabold uppercase text-indigo-600">
                    Official Academic Report Card • {reportCard.school.name} ({reportCard.school.academic_year})
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    {reportCard.student.name} ({reportCard.student.grade_level})
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-2xl bg-emerald-100 px-4 py-2 text-sm font-extrabold text-emerald-800">
                    Overall: {reportCard.overall_pct}% ({reportCard.overall_grade})
                  </span>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-white"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print Report Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportCard(null)}
                    className="rounded-xl border px-3 py-2 text-xs font-bold text-slate-600"
                  >
                    Close
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b text-slate-500">
                    <tr>
                      <th className="py-2">Subject</th>
                      <th className="py-2">Examination</th>
                      <th className="py-2">Marks</th>
                      <th className="py-2">Grade</th>
                      <th className="py-2">Teacher Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {reportCard.marks.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 font-extrabold text-slate-900">{m.exam.subject}</td>
                        <td className="py-2.5">{m.exam.title}</td>
                        <td className="py-2.5 font-bold">
                          {m.marks_obtained} / {m.exam.max_marks}
                        </td>
                        <td className="py-2.5">
                          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-extrabold text-indigo-800">
                            {m.grade}
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-600">{m.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Exam Cards + Inline Grading */}
          <div className="grid gap-4 lg:grid-cols-2">
            {exams.map((ex) => (
              <div key={ex.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold text-indigo-800">
                      {ex.term} • {ex.subject} • {ex.classroom?.name}
                    </span>
                    <h3 className="mt-1 text-base font-extrabold text-slate-900">{ex.title}</h3>
                    <div className="text-[11px] text-slate-500">
                      Date: {ex.exam_date.slice(0, 10)} • Max: {ex.max_marks} (Pass: {ex.passing_marks})
                    </div>
                  </div>
                  {ex.analytics && (
                    <div className="rounded-2xl bg-emerald-50 px-3.5 py-2 text-right text-xs">
                      <div className="font-extrabold text-emerald-800">
                        Avg: {ex.analytics.average_marks}/{ex.max_marks}
                      </div>
                      <div className="text-[10px] font-bold text-emerald-700">
                        Pass Rate: {ex.analytics.pass_rate_pct}%
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {students.map((s) => {
                    const existing = ex.marks.find((m) => m.student_user_id === s.student.id);
                    const key = `${ex.id}-${s.student.id}`;
                    return (
                      <div
                        key={s.student.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-extrabold text-slate-900">{s.student.name}</span>
                          {existing && (
                            <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800">
                              {existing.marks_obtained}/{ex.max_marks} ({existing.grade})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={ex.max_marks}
                            defaultValue={existing?.marks_obtained ?? 85}
                            onChange={(e) =>
                              setMarksDraft((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                            }
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => openReportCard(s.student.id)}
                            className="rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-slate-800"
                          >
                            Report Card
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleSaveMarks(ex)}
                  className="btn-tactile rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
                >
                  Save Marks &amp; Notify Parents
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: NOTICES & FEES */}
      {tab === 'notices_fees' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-indigo-600" />
              <h2 className="text-lg font-extrabold text-slate-900">School Announcements</h2>
            </div>
            <form onSubmit={handleCreateNotice} className="space-y-3 rounded-2xl bg-slate-50 p-4">
              <input
                type="text"
                required
                placeholder="Announcement Title"
                value={noticeForm.title}
                onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                required
                placeholder="Message to parents and students..."
                value={noticeForm.body}
                onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Broadcast Notice
              </button>
            </form>
            <div className="space-y-2.5">
              {data.recent_notices.map((n) => (
                <div key={n.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="text-sm font-bold text-slate-900">{n.title}</div>
                  <p className="mt-1 text-xs text-slate-600">{n.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-emerald-600" />
              <h2 className="text-lg font-extrabold text-slate-900">Fee Collection &amp; Receipts</h2>
            </div>
            <div className="space-y-3">
              {fees.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{f.title}</div>
                    <div className="text-xs text-slate-500">
                      {f.student.name} • Due {f.due_date.slice(0, 10)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-slate-900">
                      {formatMoney(f.amount_inr)}
                    </span>
                    {f.status === 'paid' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        PAID ({f.receipt_no})
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMarkPaid(f.id)}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Mark Paid
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
