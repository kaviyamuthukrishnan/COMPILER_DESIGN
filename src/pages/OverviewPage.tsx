import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Code2,
  Database,
  RefreshCw,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { createAppointment, createPatient, fetchDashboard, fetchPatients } from '../api';
import type { DashboardData, NavPage, PatientRecord } from '../types';

interface OverviewPageProps {
  onNavigate: (page: NavPage) => void;
  refreshSignal: number;
  onDataMutated: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  onNavigate,
  refreshSignal,
  onDataMutated,
}) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [patientsList, setPatientsList] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  // Quick Register Patient modal
  const [showPatientModal, setShowPatientModal] = useState(false);
  const [patName, setPatName] = useState('');
  const [patAge, setPatAge] = useState('');
  const [patGender, setPatGender] = useState('Male');
  const [patPhone, setPatPhone] = useState('');
  const [patError, setPatError] = useState<string | null>(null);
  const [savingPat, setSavingPat] = useState(false);

  // Quick Book Appointment modal
  const [showApptModal, setShowApptModal] = useState(false);
  const [apptPatientId, setApptPatientId] = useState('');
  const [apptDoctor, setApptDoctor] = useState('Dr. Karthik Pandi');
  const [apptDate, setApptDate] = useState('2026-12-10');
  const [apptTime, setApptTime] = useState('10:30');
  const [apptError, setApptError] = useState<string | null>(null);
  const [savingAppt, setSavingAppt] = useState(false);

  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError(null);
      const [res, pts] = await Promise.all([fetchDashboard(), fetchPatients()]);
      setData(res);
      setPatientsList(pts);
      if (pts.length > 0 && !apptPatientId) {
        setApptPatientId(String(pts[0].patient_id));
      }
      setLastUpdated(
        new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch dashboard summary.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadData(data !== null);
  }, [refreshSignal]);

  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setPatError(null);
    setSavingPat(true);
    try {
      await createPatient({
        name: patName.trim(),
        age: Number(patAge),
        gender: patGender,
        phone: patPhone.trim(),
      });
      setShowPatientModal(false);
      setPatName('');
      setPatAge('');
      setPatGender('Male');
      setPatPhone('');
      onDataMutated();
      await loadData(true);
    } catch (err) {
      setPatError(err instanceof Error ? err.message : 'Failed to register patient.');
    } finally {
      setSavingPat(false);
    }
  };

  const handleQuickBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setApptError(null);
    setSavingAppt(true);
    try {
      await createAppointment({
        patient_id: Number(apptPatientId),
        doctor_name: apptDoctor.trim(),
        appointment_date: apptDate,
        appointment_time: apptTime,
      });
      setShowApptModal(false);
      onDataMutated();
      await loadData(true);
    } catch (err) {
      setApptError(err instanceof Error ? err.message : 'Failed to book appointment.');
    } finally {
      setSavingAppt(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-28 rounded-lg border border-slate-200 bg-white animate-pulse p-5" />
          ))}
        </div>
        <div className="h-72 rounded-lg border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-sm text-red-900 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={() => loadData()}
          className="px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-md hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  const stats = data?.stats ?? {
    totalPatients: 0,
    totalAppointments: 0,
    scheduledAppointments: 0,
    completedAppointments: 0,
    cancelledAppointments: 0,
    successfulCompilations: 0,
    compilationErrors: 0,
  };

  const totalCompilations = stats.successfulCompilations + stats.compilationErrors;
  const successRate =
    totalCompilations > 0 ? Math.round((stats.successfulCompilations / totalCompilations) * 100) : 100;

  const completedCount = stats.completedAppointments ?? 0;
  const cancelledCount = stats.cancelledAppointments ?? 0;
  const scheduledPct =
    stats.totalAppointments > 0 ? Math.round((stats.scheduledAppointments / stats.totalAppointments) * 100) : 0;
  const completedPct =
    stats.totalAppointments > 0 ? Math.round((completedCount / stats.totalAppointments) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#142B4A] tracking-tight">
            Clinical Compiler &amp; Operations Overview
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Live SQLite metrics synced in real time · Attending Physician: <strong>Dr. Karthik Pandi</strong>
            {lastUpdated && (
              <span className="font-mono text-xs text-slate-400 ml-2 tabular-nums">
                (Synced {lastUpdated})
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] rounded-lg transition-colors whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5" />
            Open Compiler Studio
          </button>
          <button
            type="button"
            onClick={() => {
              setPatError(null);
              setShowPatientModal(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Quick Register Patient
          </button>
          <button
            type="button"
            disabled={patientsList.length === 0}
            onClick={() => {
              setApptError(null);
              if (patientsList.length > 0 && !apptPatientId) {
                setApptPatientId(String(patientsList[0].patient_id));
              }
              setShowApptModal(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            Quick Book Appointment
          </button>
          <button
            type="button"
            onClick={() => onNavigate('database')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            Inspect Database
          </button>
          <button
            type="button"
            onClick={() => loadData()}
            aria-label="Refresh overview statistics"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Patients</span>
            <Users className="w-4 h-4 text-[#2878D0]" />
          </div>
          <div className="text-3xl font-bold text-[#142B4A] mt-2 tabular-nums">
            {stats.totalPatients}
          </div>
          <div className="text-xs text-slate-500 mt-2">
            Stored in SQLite <span className="font-mono">patients</span> table
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Appointments</span>
            <CalendarClock className="w-4 h-4 text-[#2878D0]" />
          </div>
          <div className="text-3xl font-bold text-[#142B4A] mt-2 tabular-nums">
            {stats.totalAppointments}
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums">
            {stats.scheduledAppointments} scheduled · {completedCount} completed · {cancelledCount} cancelled
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Successful Compilations</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-bold text-emerald-700 mt-2 tabular-nums">
            {stats.successfulCompilations}
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums">
            {successRate}% compilation pass rate
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Compilation Errors</span>
            <AlertCircle className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-3xl font-bold text-red-700 mt-2 tabular-nums">
            {stats.compilationErrors}
          </div>
          <div className="text-xs text-slate-500 mt-2">
            Blocked before database execution
          </div>
        </div>
      </div>

      {/* Live Distribution Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#142B4A]">Appointment Pipeline Breakdown</span>
            <span className="text-slate-500 tabular-nums">{stats.totalAppointments} total</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
            <div
              className="bg-[#2878D0] h-full transition-all duration-300"
              style={{ width: `${scheduledPct}%` }}
            />
            <div
              className="bg-emerald-600 h-full transition-all duration-300"
              style={{ width: `${completedPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 tabular-nums">
            <span>Scheduled: {stats.scheduledAppointments}</span>
            <span>Completed: {completedCount}</span>
            <span>Cancelled: {cancelledCount}</span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#142B4A]">Compiler Execution Summary</span>
            <span className="text-slate-500 tabular-nums">{totalCompilations} total runs</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-red-100 overflow-hidden flex">
            <div
              className="bg-emerald-600 h-full transition-all duration-300"
              style={{ width: `${successRate}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 tabular-nums">
            <span>Passed: {stats.successfulCompilations} ({successRate}%)</span>
            <span>Rejected: {stats.compilationErrors} ({100 - successRate}%)</span>
          </div>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recent Patient Registrations */}
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-[#142B4A]">Recent Patient Registrations</h2>
            <button
              type="button"
              onClick={() => onNavigate('patients')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2878D0] hover:underline"
            >
              View all <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data && data.recentPatients.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">ID</th>
                    <th className="py-2.5 px-4">Patient Name</th>
                    <th className="py-2.5 px-4 text-right">Age</th>
                    <th className="py-2.5 px-4">Gender</th>
                    <th className="py-2.5 px-4">Phone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentPatients.map((p) => (
                    <tr key={p.patient_id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                        PAT-{String(p.patient_id).padStart(4, '0')}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{p.name}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">{p.age}</td>
                      <td className="py-2.5 px-4 text-slate-600">{p.gender}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">{p.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500">No patients registered yet.</div>
          )}
        </div>

        {/* Upcoming Appointments */}
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-[#142B4A]">Upcoming Appointments</h2>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2878D0] hover:underline"
            >
              Manage schedule <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data && data.upcomingAppointments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">ID</th>
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-4">Doctor</th>
                    <th className="py-2.5 px-4">Date &amp; Time</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.upcomingAppointments.map((a) => (
                    <tr key={a.appointment_id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                        APT-{String(a.appointment_id).padStart(4, '0')}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{a.patient_name}</td>
                      <td className="py-2.5 px-4 text-slate-700">{a.doctor_name}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                        {a.appointment_date} {a.appointment_time}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`font-medium ${
                            a.status === 'Scheduled'
                              ? 'text-[#2878D0]'
                              : a.status === 'Completed'
                                ? 'text-emerald-700'
                                : 'text-red-700'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500">No upcoming appointments scheduled.</div>
          )}
        </div>
      </div>

      {/* Recent Compiler Executions & Summary */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-[#142B4A]">Recent Compiler Activity</h2>
            <p className="text-xs text-slate-500">
              Latest DSL compilations and workflow executions recorded in SQLite
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('output')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2878D0] hover:underline"
          >
            Full execution log <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        {data && data.recentCompilations.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {data.recentCompilations.map((item) => {
              const ok = item.compilation_status === 'SUCCESS';
              return (
                <div
                  key={item.compilation_id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-slate-50"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-mono text-slate-900 truncate max-w-2xl">
                        {item.source_code.replace(/\n/g, ' ')}
                      </div>
                      <div className="text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                        <span className={ok ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                          {item.compilation_status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Execution: {item.execution_status}</span>
                        {item.summary && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.summary}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono text-slate-500 tabular-nums shrink-0">
                    {item.created_at}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-500">
            No compiler runs yet. Open Compiler Studio to compile your first hospital DSL script.
          </div>
        )}
      </div>

      {/* Quick Register Patient Modal */}
      {showPatientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#2878D0]" />
                <h2 className="text-sm font-semibold text-[#142B4A]">Quick Register Patient</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPatientModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleQuickRegister} className="p-5 space-y-4 text-xs">
              {patError && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
                  {patError}
                </div>
              )}
              <div>
                <label className="block font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={patName}
                  onChange={(e) => setPatName(e.target.value)}
                  placeholder="e.g. Anitha Raj"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Age</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    value={patAge}
                    onChange={(e) => setPatAge(e.target.value)}
                    placeholder="28"
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Gender</label>
                  <select
                    value={patGender}
                    onChange={(e) => setPatGender(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  value={patPhone}
                  onChange={(e) => setPatPhone(e.target.value)}
                  placeholder="9876543211"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPatientModal(false)}
                  className="px-3.5 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPat}
                  className="px-4 py-2 font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] disabled:opacity-50 rounded-md"
                >
                  {savingPat ? 'Saving...' : 'Register Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Book Appointment Modal */}
      {showApptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CalendarPlus className="w-4 h-4 text-[#2878D0]" />
                <h2 className="text-sm font-semibold text-[#142B4A]">Quick Book Appointment</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowApptModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleQuickBook} className="p-5 space-y-4 text-xs">
              {apptError && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
                  {apptError}
                </div>
              )}
              <div>
                <label className="block font-medium text-slate-700 mb-1">Registered Patient</label>
                <select
                  required
                  value={apptPatientId}
                  onChange={(e) => setApptPatientId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                >
                  {patientsList.map((p) => (
                    <option key={p.patient_id} value={p.patient_id}>
                      {p.name} (PAT-{String(p.patient_id).padStart(4, '0')})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Doctor Name</label>
                <input
                  type="text"
                  required
                  value={apptDoctor}
                  onChange={(e) => setApptDoctor(e.target.value)}
                  placeholder="Dr. Karthik Pandi"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Time</label>
                  <input
                    type="time"
                    required
                    value={apptTime}
                    onChange={(e) => setApptTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowApptModal(false)}
                  className="px-3.5 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAppt}
                  className="px-4 py-2 font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] disabled:opacity-50 rounded-md"
                >
                  {savingAppt ? 'Booking...' : 'Book Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
