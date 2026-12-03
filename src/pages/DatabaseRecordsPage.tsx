import React, { useEffect, useState } from 'react';
import { AlertCircle, Database, RefreshCw, RotateCcw } from 'lucide-react';
import { fetchDatabaseTables, resetDemoDb } from '../api';
import type { AppointmentRecord, CompilationHistoryRecord, PatientRecord } from '../types';

interface DatabaseRecordsPageProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

type TableName = 'patients' | 'appointments' | 'compilation_history';

export const DatabaseRecordsPage: React.FC<DatabaseRecordsPageProps> = ({
  refreshSignal,
  onDataMutated,
}) => {
  const [activeTable, setActiveTable] = useState<TableName>('patients');
  const [engine, setEngine] = useState('SQLite 3');
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [history, setHistory] = useState<CompilationHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadTables = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchDatabaseTables();
      setEngine(res.engine);
      setPatients(res.tables.patients);
      setAppointments(res.tables.appointments);
      setHistory(res.tables.compilation_history);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect SQLite tables.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTables();
  }, [refreshSignal]);

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await resetDemoDb();
      setShowResetConfirm(false);
      onDataMutated();
      await loadTables();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset demo database.');
      setShowResetConfirm(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#142B4A] tracking-tight">
            SQLite Database Explorer
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {engine} · Persistent relational tables for patients, appointments, and compilation logs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadTables}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Dataset
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table Selector */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'patients', label: 'PATIENTS', count: patients.length },
            { id: 'appointments', label: 'APPOINTMENTS', count: appointments.length },
            { id: 'compilation_history', label: 'COMPILATION_HISTORY', count: history.length },
          ] as Array<{ id: TableName; label: string; count: number }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTable(tab.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-mono font-semibold transition-colors ${
              activeTable === tab.id
                ? 'bg-[#142B4A] text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
            <span className="tabular-nums opacity-80">({tab.count})</span>
          </button>
        ))}
      </div>

      {/* Table Contents */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {activeTable === 'patients' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4">patient_id (PK)</th>
                  <th className="py-2.5 px-4">name</th>
                  <th className="py-2.5 px-4 text-right">age</th>
                  <th className="py-2.5 px-4">gender</th>
                  <th className="py-2.5 px-4">phone</th>
                  <th className="py-2.5 px-4">created_at</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => (
                  <tr key={p.patient_id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 tabular-nums text-[#2878D0] font-semibold">{p.patient_id}</td>
                    <td className="py-2.5 px-4 font-sans font-medium text-slate-900">{p.name}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">{p.age}</td>
                    <td className="py-2.5 px-4 font-sans">{p.gender}</td>
                    <td className="py-2.5 px-4 tabular-nums">{p.phone}</td>
                    <td className="py-2.5 px-4 tabular-nums text-slate-500">{p.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTable === 'appointments' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4">appointment_id (PK)</th>
                  <th className="py-2.5 px-4">patient_id (FK)</th>
                  <th className="py-2.5 px-4">doctor_name</th>
                  <th className="py-2.5 px-4">appointment_date</th>
                  <th className="py-2.5 px-4">appointment_time</th>
                  <th className="py-2.5 px-4">status</th>
                  <th className="py-2.5 px-4">created_at</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((a) => (
                  <tr key={a.appointment_id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 tabular-nums text-[#2878D0] font-semibold">{a.appointment_id}</td>
                    <td className="py-2.5 px-4 tabular-nums">
                      {a.patient_id} <span className="font-sans text-slate-500">({a.patient_name})</span>
                    </td>
                    <td className="py-2.5 px-4 font-sans">{a.doctor_name}</td>
                    <td className="py-2.5 px-4 tabular-nums">{a.appointment_date}</td>
                    <td className="py-2.5 px-4 tabular-nums">{a.appointment_time}</td>
                    <td className="py-2.5 px-4 font-sans font-medium">{a.status}</td>
                    <td className="py-2.5 px-4 tabular-nums text-slate-500">{a.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTable === 'compilation_history' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4">compilation_id (PK)</th>
                  <th className="py-2.5 px-4">source_code</th>
                  <th className="py-2.5 px-4">compilation_status</th>
                  <th className="py-2.5 px-4">execution_status</th>
                  <th className="py-2.5 px-4">created_at</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.compilation_id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 tabular-nums text-[#2878D0] font-semibold">{h.compilation_id}</td>
                    <td className="py-2.5 px-4 max-w-md truncate">{h.source_code.replace(/\n/g, ' ')}</td>
                    <td className="py-2.5 px-4 font-semibold">{h.compilation_status}</td>
                    <td className="py-2.5 px-4">{h.execution_status}</td>
                    <td className="py-2.5 px-4 tabular-nums text-slate-500">{h.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reset Demo Confirmation */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white shadow-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#142B4A]">Reset Demo Database?</h2>
            <p className="text-xs text-slate-600">
              This restores the initial 3 demo patients, 3 demo appointments, and clears extra compilation history so sample DSL scripts like &quot;Arun Kumar&quot; and &quot;Priya&quot; can be demonstrated cleanly again.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-3.5 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetDemo}
                className="px-4 py-2 font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] disabled:opacity-50 rounded-md"
              >
                {resetting ? 'Resetting...' : 'Reset Database'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
