import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { createPatient, deletePatient, fetchPatients } from '../api';
import type { PatientRecord } from '../types';

interface PatientsPageProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

export const PatientsPage: React.FC<PatientsPageProps> = ({ refreshSignal, onDataMutated }) => {
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create patient modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // View details modal & delete confirmation modal
  const [selectedPatient, setSelectedPatient] = useState<PatientRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PatientRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPatients = async (query = searchQuery) => {
    try {
      setLoading(true);
      setError(null);
      const list = await fetchPatients(query);
      setPatients(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPatients(searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, refreshSignal]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await createPatient({
        name: name.trim(),
        age: Number(age),
        gender,
        phone: phone.trim(),
      });
      setShowCreateModal(false);
      setName('');
      setAge('');
      setGender('Male');
      setPhone('');
      onDataMutated();
      await loadPatients(searchQuery);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to register patient.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePatient(deleteTarget.patient_id);
      setDeleteTarget(null);
      onDataMutated();
      await loadPatients(searchQuery);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete patient.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#142B4A] tracking-tight">Patient Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            View, search, register, and manage SQLite patient records created directly or via the DSL compiler.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadPatients(searchQuery)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Patient
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by patient name, phone, or ID (e.g. PAT-0001)..."
            aria-label="Search patients"
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
          />
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          Showing {patients.length} patient record{patients.length === 1 ? '' : 's'}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {loading && patients.length === 0 ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : patients.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-900">No patient records found</h3>
            <p className="text-xs text-slate-500 mt-1">
              {searchQuery
                ? 'Try adjusting your search query.'
                : 'Register a patient using the button above or execute a REGISTER PATIENT DSL statement.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Patient ID</th>
                  <th className="py-3 px-4">Patient Name</th>
                  <th className="py-3 px-4 text-right">Age</th>
                  <th className="py-3 px-4">Gender</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Registration Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((patient) => (
                  <tr key={patient.patient_id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#142B4A]">
                      PAT-{String(patient.patient_id).padStart(4, '0')}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{patient.name}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700">{patient.age}</td>
                    <td className="py-3 px-4 text-slate-600">{patient.gender}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">{patient.phone}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{patient.created_at}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPatient(patient)}
                          title="View patient details"
                          className="p-1.5 text-slate-600 hover:text-[#2878D0] hover:bg-slate-100 rounded transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(patient)}
                          title="Delete patient record"
                          className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register Patient Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#2878D0]" />
                <h2 className="text-sm font-semibold text-[#142B4A]">Register New Patient</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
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
                <label className="block font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Arun Kumar"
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
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="25"
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Phone Number (10-15 digits)</label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#2878D0]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 font-semibold text-white bg-[#2878D0] hover:bg-[#1E60AA] disabled:opacity-50 rounded-md"
                >
                  {submitting ? 'Saving...' : 'Save Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Patient Details Modal */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-[#142B4A]">
                Patient Record · PAT-{String(selectedPatient.patient_id).padStart(4, '0')}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-slate-500">Full Name</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selectedPatient.name}</div>
                </div>
                <div>
                  <div className="text-slate-500">Age / Gender</div>
                  <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {selectedPatient.age} yrs · {selectedPatient.gender}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Phone</div>
                  <div className="font-mono font-medium text-slate-900 mt-0.5">{selectedPatient.phone}</div>
                </div>
                <div>
                  <div className="text-slate-500">Registered At</div>
                  <div className="font-mono text-slate-700 mt-0.5">{selectedPatient.created_at}</div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-slate-500 mb-1">Equivalent DSL Command</div>
                <pre className="p-2.5 rounded bg-slate-900 text-emerald-300 font-mono text-[11px] overflow-x-auto">
                  {`REGISTER PATIENT "${selectedPatient.name}" AGE ${selectedPatient.age} GENDER "${selectedPatient.gender}" PHONE "${selectedPatient.phone}";`}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white shadow-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#142B4A]">Confirm Patient Deletion</h2>
            <p className="text-xs text-slate-600">
              Delete patient record <strong>{deleteTarget.name}</strong> (PAT-{String(deleteTarget.patient_id).padStart(4, '0')})? Associated appointments will also be removed.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-md"
              >
                {deleting ? 'Deleting...' : 'Delete Record'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
