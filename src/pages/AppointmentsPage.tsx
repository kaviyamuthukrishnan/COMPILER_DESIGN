import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Plus,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import {
  cancelAppointment,
  createAppointment,
  fetchAppointments,
  fetchPatients,
  updateAppointmentStatus,
} from '../api';
import type { AppointmentRecord, PatientRecord } from '../types';

interface AppointmentsPageProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

export const AppointmentsPage: React.FC<AppointmentsPageProps> = ({
  refreshSignal,
  onDataMutated,
}) => {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [doctors, setDoctors] = useState<string[]>([]);
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create modal
  const [showModal, setShowModal] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [doctorName, setDoctorName] = useState('Dr. Karthik Pandi');
  const [appointmentDate, setAppointmentDate] = useState('2026-12-10');
  const [appointmentTime, setAppointmentTime] = useState('10:30');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Cancel confirmation modal
  const [cancelTarget, setCancelTarget] = useState<AppointmentRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [apptRes, patList] = await Promise.all([
        fetchAppointments({
          q: searchQuery,
          doctor: doctorFilter,
          date: dateFilter,
          status: statusFilter,
        }),
        fetchPatients(),
      ]);
      setAppointments(apptRes.appointments);
      setDoctors(apptRes.doctors);
      setPatients(patList);
      if (patList.length > 0 && !patientId) {
        setPatientId(String(patList[0].patient_id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, doctorFilter, dateFilter, statusFilter, refreshSignal]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await createAppointment({
        patient_id: Number(patientId),
        doctor_name: doctorName.trim(),
        appointment_date: appointmentDate,
        appointment_time: appointmentTime,
      });
      setShowModal(false);
      onDataMutated();
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkCompleted = async (appt: AppointmentRecord) => {
    try {
      await updateAppointmentStatus(appt.appointment_id, 'Completed');
      onDataMutated();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelAppointment(cancelTarget.appointment_id);
      setCancelTarget(null);
      onDataMutated();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel appointment.');
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setDoctorFilter('');
    setDateFilter('');
    setStatusFilter('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#142B4A] tracking-tight">Appointment Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Filter clinical schedules by doctor, date, or status and manage appointments linked to patient records.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={patients.length === 0}
            onClick={() => {
              setFormError(null);
              if (patients.length > 0 && !patientId) {
                setPatientId(String(patients[0].patient_id));
              }
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Book Appointment
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient, doctor, or APT ID..."
              aria-label="Search appointments"
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
            />
          </div>

          <select
            aria-label="Filter by doctor"
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-md px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
          >
            <option value="">All Doctors</option>
            {doctors.map((doc) => (
              <option key={doc} value={doc}>
                {doc}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-md px-3 py-2 bg-white font-mono focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
          />

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {['', 'Scheduled', 'Completed', 'Cancelled'].map((st) => (
              <button
                key={st || 'all'}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`flex-1 px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-[#142B4A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st || 'All'}
              </button>
            ))}
          </div>
        </div>

        {(searchQuery || doctorFilter || dateFilter || statusFilter) && (
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span className="tabular-nums">{appointments.length} matching appointment(s)</span>
            <button
              type="button"
              onClick={clearFilters}
              className="text-[#2878D0] hover:underline font-medium"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {loading && appointments.length === 0 ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-10 text-center">
            <CalendarClock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-900">No appointments found</h3>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your filters or execute a BOOK APPOINTMENT DSL instruction in Compiler Studio.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Appointment ID</th>
                  <th className="py-3 px-4">Patient Name</th>
                  <th className="py-3 px-4">Doctor Name</th>
                  <th className="py-3 px-4">Appointment Date</th>
                  <th className="py-3 px-4">Appointment Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((appt) => (
                  <tr key={appt.appointment_id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#142B4A]">
                      APT-{String(appt.appointment_id).padStart(4, '0')}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {appt.patient_name}
                      <span className="text-slate-400 font-mono ml-1.5">
                        (PAT-{String(appt.patient_id).padStart(4, '0')})
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{appt.doctor_name}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {appt.appointment_date}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {appt.appointment_time}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          appt.status === 'Scheduled'
                            ? 'text-[#2878D0]'
                            : appt.status === 'Completed'
                              ? 'text-emerald-700'
                              : 'text-red-700'
                        }`}
                      >
                        {appt.status === 'Completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {appt.status === 'Cancelled' && <XCircle className="w-3.5 h-3.5" />}
                        {appt.status === 'Scheduled' && <CalendarClock className="w-3.5 h-3.5" />}
                        {appt.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {appt.status === 'Scheduled' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleMarkCompleted(appt)}
                            className="text-xs font-medium text-emerald-700 hover:underline"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelTarget(appt)}
                            className="text-xs font-medium text-red-700 hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Book Appointment Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CalendarPlus className="w-4 h-4 text-[#2878D0]" />
                <h2 className="text-sm font-semibold text-[#142B4A]">Book Clinical Appointment</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block font-medium text-slate-700 mb-1">Registered Patient</label>
                <select
                  required
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                >
                  {patients.map((p) => (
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
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="Dr. Karthik Pandi"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Date (YYYY-MM-DD)</label>
                  <input
                    type="date"
                    required
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Time (HH:MM)</label>
                  <input
                    type="time"
                    required
                    value={appointmentTime}
                    onChange={(e) => setAppointmentTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] disabled:opacity-50 rounded-md"
                >
                  {submitting ? 'Booking...' : 'Book Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white shadow-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#142B4A]">Confirm Cancellation</h2>
            <p className="text-xs text-slate-600">
              Cancel appointment <strong>APT-{String(cancelTarget.appointment_id).padStart(4, '0')}</strong> for{' '}
              <strong>{cancelTarget.patient_name}</strong> with {cancelTarget.doctor_name} on{' '}
              {cancelTarget.appointment_date} at {cancelTarget.appointment_time}?
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-3.5 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="px-4 py-2 font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-md"
              >
                {cancelling ? 'Cancelling...' : 'Cancel Appointment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
