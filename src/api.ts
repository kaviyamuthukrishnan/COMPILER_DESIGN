import type {
  AppointmentRecord,
  CompilationHistoryRecord,
  CompilationResponse,
  DashboardData,
  PatientRecord,
} from './types';

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export async function fetchDashboard(): Promise<DashboardData> {
  const res = await fetch('/api/dashboard');
  return parseJson<DashboardData>(res);
}

export async function fetchPatients(q = ''): Promise<PatientRecord[]> {
  const url = q ? `/api/patients?q=${encodeURIComponent(q)}` : '/api/patients';
  const res = await fetch(url);
  const data = await parseJson<{ patients: PatientRecord[] }>(res);
  return data.patients;
}

export async function createPatient(payload: {
  name: string;
  age: number;
  gender: string;
  phone: string;
}): Promise<PatientRecord> {
  const res = await fetch('/api/patients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ patient: PatientRecord }>(res);
  return data.patient;
}

export async function deletePatient(patientId: number): Promise<void> {
  const res = await fetch(`/api/patients/${patientId}`, { method: 'DELETE' });
  await parseJson<{ deleted: boolean }>(res);
}

export async function fetchAppointments(filters?: {
  q?: string;
  doctor?: string;
  date?: string;
  status?: string;
}): Promise<{ appointments: AppointmentRecord[]; doctors: string[] }> {
  const params = new URLSearchParams();
  if (filters?.q) params.set('q', filters.q);
  if (filters?.doctor) params.set('doctor', filters.doctor);
  if (filters?.date) params.set('date', filters.date);
  if (filters?.status) params.set('status', filters.status);
  const qs = params.toString();
  const res = await fetch(qs ? `/api/appointments?${qs}` : '/api/appointments');
  return parseJson<{ appointments: AppointmentRecord[]; doctors: string[] }>(res);
}

export async function createAppointment(payload: {
  patient_id: number;
  doctor_name: string;
  appointment_date: string;
  appointment_time: string;
}): Promise<AppointmentRecord> {
  const res = await fetch('/api/appointments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ appointment: AppointmentRecord }>(res);
  return data.appointment;
}

export async function updateAppointmentStatus(
  appointmentId: number,
  status: 'Scheduled' | 'Completed' | 'Cancelled'
): Promise<void> {
  const res = await fetch(`/api/appointments/${appointmentId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  await parseJson<{ updated: boolean }>(res);
}

export async function cancelAppointment(appointmentId: number): Promise<void> {
  const res = await fetch(`/api/appointments/${appointmentId}`, { method: 'DELETE' });
  await parseJson<{ cancelled: boolean }>(res);
}

export async function compileDsl(
  sourceCode: string,
  live = false
): Promise<CompilationResponse> {
  const res = await fetch('/api/compiler/compile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceCode, live }),
  });
  const data = await res.json();
  if (res.status >= 500) {
    throw new Error(data?.error || 'Compiler server error');
  }
  return data as CompilationResponse;
}

export async function executeDsl(sourceCode: string): Promise<CompilationResponse> {
  const res = await fetch('/api/compiler/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceCode }),
  });
  const data = await res.json();
  if (res.status >= 500) {
    throw new Error(data?.error || 'Execution engine server error');
  }
  return data as CompilationResponse;
}

export async function fetchCompilerHistory(): Promise<CompilationHistoryRecord[]> {
  const res = await fetch('/api/compiler/history');
  const data = await parseJson<{ history: CompilationHistoryRecord[] }>(res);
  return data.history;
}

export async function fetchDatabaseTables(): Promise<{
  engine: string;
  tables: {
    patients: PatientRecord[];
    appointments: AppointmentRecord[];
    compilation_history: CompilationHistoryRecord[];
  };
}> {
  const res = await fetch('/api/database/tables');
  return parseJson(res);
}

export async function resetDemoDb(): Promise<void> {
  const res = await fetch('/api/database/reset-demo', { method: 'POST' });
  await parseJson<{ reset: boolean }>(res);
}
