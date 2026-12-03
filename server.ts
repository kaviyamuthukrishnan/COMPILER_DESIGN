import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { compileAndExecuteProgram, compileProgram } from './src/compiler/index.ts';
import {
  isValidIsoDate,
  isValidPhone,
  isValidTime24h,
  normalizePhone,
  SUPPORTED_GENDERS,
} from './src/compiler/semantic.ts';
import {
  getDb,
  resetDemoDatabase,
  type AppointmentRecord,
  type CompilationHistoryRecord,
  type PatientRecord,
} from './src/db/database.ts';

const PORT = Number(process.env.PORT || 3000);

async function startServer(): Promise<void> {
  // Initialize SQLite schema & demo seed on startup
  const db = getDb();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Real-time Server-Sent Events (SSE) clients for live dashboard sync
  const sseClients = new Set<express.Response>();

  const broadcastUpdate = (reason: string): void => {
    const payload = JSON.stringify({ reason, timestamp: new Date().toISOString() });
    for (const client of sseClients) {
      client.write(`event: db-update\ndata: ${payload}\n\n`);
    }
  };

  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // =========================================================
  // DASHBOARD API
  // =========================================================
  app.get('/api/dashboard', (_req, res) => {
    try {
      const patientCount = (
        db.prepare('SELECT COUNT(*) AS count FROM patients').get() as { count: number }
      ).count;
      const appointmentCount = (
        db.prepare('SELECT COUNT(*) AS count FROM appointments').get() as { count: number }
      ).count;
      const scheduledAppointments = (
        db
          .prepare("SELECT COUNT(*) AS count FROM appointments WHERE status = 'Scheduled'")
          .get() as { count: number }
      ).count;
      const completedAppointments = (
        db
          .prepare("SELECT COUNT(*) AS count FROM appointments WHERE status = 'Completed'")
          .get() as { count: number }
      ).count;
      const cancelledAppointments = (
        db
          .prepare("SELECT COUNT(*) AS count FROM appointments WHERE status = 'Cancelled'")
          .get() as { count: number }
      ).count;
      const successfulCompilations = (
        db
          .prepare("SELECT COUNT(*) AS count FROM compilation_history WHERE compilation_status = 'SUCCESS'")
          .get() as { count: number }
      ).count;
      const compilationErrors = (
        db
          .prepare("SELECT COUNT(*) AS count FROM compilation_history WHERE compilation_status = 'FAILED'")
          .get() as { count: number }
      ).count;

      const recentPatients = db
        .prepare(
          'SELECT patient_id, name, age, gender, phone, created_at FROM patients ORDER BY patient_id DESC LIMIT 5'
        )
        .all() as unknown as PatientRecord[];

      const upcomingAppointments = db
        .prepare(
          `SELECT a.appointment_id, a.patient_id, p.name AS patient_name, a.doctor_name,
                  a.appointment_date, a.appointment_time, a.status, a.created_at
           FROM appointments a
           JOIN patients p ON a.patient_id = p.patient_id
           WHERE a.status != 'Cancelled'
           ORDER BY a.appointment_date ASC, a.appointment_time ASC
           LIMIT 6`
        )
        .all() as unknown as AppointmentRecord[];

      const recentCompilations = db
        .prepare(
          'SELECT compilation_id, source_code, compilation_status, execution_status, summary, created_at FROM compilation_history ORDER BY compilation_id DESC LIMIT 6'
        )
        .all() as unknown as CompilationHistoryRecord[];

      res.json({
        stats: {
          totalPatients: patientCount,
          totalAppointments: appointmentCount,
          scheduledAppointments,
          completedAppointments,
          cancelledAppointments,
          successfulCompilations,
          compilationErrors,
        },
        recentPatients,
        upcomingAppointments,
        recentCompilations,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load dashboard data.',
      });
    }
  });

  // =========================================================
  // PATIENTS API
  // =========================================================
  app.get('/api/patients', (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      let rows: PatientRecord[];

      if (q.length > 0) {
        const numericId = Number(q.replace(/^PAT-/i, ''));
        const pattern = `%${q}%`;
        if (Number.isInteger(numericId) && numericId > 0) {
          rows = db
            .prepare(
              'SELECT patient_id, name, age, gender, phone, created_at FROM patients WHERE name LIKE ? OR phone LIKE ? OR patient_id = ? ORDER BY patient_id DESC'
            )
            .all(pattern, pattern, numericId) as unknown as PatientRecord[];
        } else {
          rows = db
            .prepare(
              'SELECT patient_id, name, age, gender, phone, created_at FROM patients WHERE name LIKE ? OR phone LIKE ? ORDER BY patient_id DESC'
            )
            .all(pattern, pattern) as unknown as PatientRecord[];
        }
      } else {
        rows = db
          .prepare(
            'SELECT patient_id, name, age, gender, phone, created_at FROM patients ORDER BY patient_id DESC'
          )
          .all() as unknown as PatientRecord[];
      }

      res.json({ patients: rows });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch patients.',
      });
    }
  });

  app.post('/api/patients', (req, res) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const age = Number(req.body?.age);
      const genderRaw = typeof req.body?.gender === 'string' ? req.body.gender.trim() : '';
      const phoneRaw = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';

      if (!name) {
        res.status(400).json({ error: 'Patient name is required.' });
        return;
      }
      if (!Number.isInteger(age) || age <= 0 || age > 120) {
        res.status(400).json({ error: 'Age must be an integer between 1 and 120.' });
        return;
      }
      const gender = SUPPORTED_GENDERS.get(genderRaw.toLowerCase());
      if (!gender) {
        res.status(400).json({ error: 'Gender must be Male, Female, or Other.' });
        return;
      }
      if (!isValidPhone(phoneRaw)) {
        res.status(400).json({ error: 'Phone number must contain 10 to 15 numeric digits.' });
        return;
      }
      const phone = normalizePhone(phoneRaw);

      const dup = db
        .prepare(
          'SELECT patient_id FROM patients WHERE LOWER(TRIM(name)) = LOWER(?) OR phone = ? LIMIT 1'
        )
        .get(name, phone) as { patient_id: number } | undefined;

      if (dup) {
        res.status(409).json({
          error: `A patient with the same name or phone already exists (PAT-${String(dup.patient_id).padStart(4, '0')}).`,
        });
        return;
      }

      const info = db
        .prepare('INSERT INTO patients (name, age, gender, phone) VALUES (?, ?, ?, ?)')
        .run(name, age, gender, phone);
      const created = db
        .prepare('SELECT patient_id, name, age, gender, phone, created_at FROM patients WHERE patient_id = ?')
        .get(Number(info.lastInsertRowid)) as unknown as PatientRecord;

      broadcastUpdate('patient-created');
      res.status(201).json({ patient: created });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create patient.',
      });
    }
  });

  app.delete('/api/patients/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid patient ID.' });
        return;
      }
      const existing = db
        .prepare('SELECT patient_id, name FROM patients WHERE patient_id = ?')
        .get(id) as { patient_id: number; name: string } | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Patient record not found.' });
        return;
      }

      db.prepare('DELETE FROM patients WHERE patient_id = ?').run(id);
      broadcastUpdate('patient-deleted');
      res.json({ deleted: true, patient_id: id });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete patient.',
      });
    }
  });

  // =========================================================
  // APPOINTMENTS API
  // =========================================================
  app.get('/api/appointments', (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const doctor = typeof req.query.doctor === 'string' ? req.query.doctor.trim() : '';
      const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

      const clauses: string[] = [];
      const params: Array<string | number> = [];

      if (q) {
        const numericId = Number(q.replace(/^APT-/i, ''));
        if (Number.isInteger(numericId) && numericId > 0) {
          clauses.push('(p.name LIKE ? OR a.doctor_name LIKE ? OR a.appointment_id = ?)');
          params.push(`%${q}%`, `%${q}%`, numericId);
        } else {
          clauses.push('(p.name LIKE ? OR a.doctor_name LIKE ?)');
          params.push(`%${q}%`, `%${q}%`);
        }
      }
      if (doctor) {
        clauses.push('a.doctor_name = ?');
        params.push(doctor);
      }
      if (date) {
        clauses.push('a.appointment_date = ?');
        params.push(date);
      }
      if (status) {
        clauses.push('a.status = ?');
        params.push(status);
      }

      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = db
        .prepare(
          `SELECT a.appointment_id, a.patient_id, p.name AS patient_name, a.doctor_name,
                  a.appointment_date, a.appointment_time, a.status, a.created_at
           FROM appointments a
           JOIN patients p ON a.patient_id = p.patient_id
           ${whereSql}
           ORDER BY a.appointment_date DESC, a.appointment_time DESC, a.appointment_id DESC`
        )
        .all(...params) as unknown as AppointmentRecord[];

      const doctors = db
        .prepare('SELECT DISTINCT doctor_name FROM appointments ORDER BY doctor_name ASC')
        .all() as Array<{ doctor_name: string }>;

      res.json({
        appointments: rows,
        doctors: doctors.map((d) => d.doctor_name),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch appointments.',
      });
    }
  });

  app.post('/api/appointments', (req, res) => {
    try {
      const patientId = Number(req.body?.patient_id);
      const doctorName = typeof req.body?.doctor_name === 'string' ? req.body.doctor_name.trim() : '';
      const appointmentDate = typeof req.body?.appointment_date === 'string' ? req.body.appointment_date.trim() : '';
      const appointmentTime = typeof req.body?.appointment_time === 'string' ? req.body.appointment_time.trim() : '';

      if (!Number.isInteger(patientId) || patientId <= 0) {
        res.status(400).json({ error: 'A valid patient must be selected.' });
        return;
      }
      const patient = db
        .prepare('SELECT patient_id, name FROM patients WHERE patient_id = ?')
        .get(patientId) as { patient_id: number; name: string } | undefined;

      if (!patient) {
        res.status(404).json({ error: 'Referenced patient does not exist.' });
        return;
      }
      if (!doctorName) {
        res.status(400).json({ error: 'Doctor name is required.' });
        return;
      }
      if (!isValidIsoDate(appointmentDate)) {
        res.status(400).json({ error: 'Appointment date must be a valid YYYY-MM-DD date.' });
        return;
      }
      if (!isValidTime24h(appointmentTime)) {
        res.status(400).json({ error: 'Appointment time must be in 24-hour HH:MM format.' });
        return;
      }

      const duplicate = db
        .prepare(
          "SELECT appointment_id FROM appointments WHERE patient_id = ? AND LOWER(doctor_name) = LOWER(?) AND appointment_date = ? AND appointment_time = ? AND status != 'Cancelled'"
        )
        .get(patientId, doctorName, appointmentDate, appointmentTime) as { appointment_id: number } | undefined;

      if (duplicate) {
        res.status(409).json({ error: 'This patient already has an appointment for the same doctor and time slot.' });
        return;
      }

      const info = db
        .prepare(
          "INSERT INTO appointments (patient_id, doctor_name, appointment_date, appointment_time, status) VALUES (?, ?, ?, ?, 'Scheduled')"
        )
        .run(patientId, doctorName, appointmentDate, appointmentTime);

      const created = db
        .prepare(
          `SELECT a.appointment_id, a.patient_id, p.name AS patient_name, a.doctor_name,
                  a.appointment_date, a.appointment_time, a.status, a.created_at
           FROM appointments a
           JOIN patients p ON a.patient_id = p.patient_id
           WHERE a.appointment_id = ?`
        )
        .get(Number(info.lastInsertRowid)) as unknown as AppointmentRecord;

      broadcastUpdate('appointment-created');
      res.status(201).json({ appointment: created });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create appointment.',
      });
    }
  });

  app.patch('/api/appointments/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid appointment ID.' });
        return;
      }
      if (!['Scheduled', 'Completed', 'Cancelled'].includes(status)) {
        res.status(400).json({ error: 'Status must be Scheduled, Completed, or Cancelled.' });
        return;
      }
      const info = db.prepare('UPDATE appointments SET status = ? WHERE appointment_id = ?').run(status, id);
      if (info.changes === 0) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }
      broadcastUpdate('appointment-updated');
      res.json({ updated: true, appointment_id: id, status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update appointment.',
      });
    }
  });

  app.delete('/api/appointments/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid appointment ID.' });
        return;
      }
      const existing = db
        .prepare('SELECT appointment_id FROM appointments WHERE appointment_id = ?')
        .get(id) as { appointment_id: number } | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }

      db.prepare("UPDATE appointments SET status = 'Cancelled' WHERE appointment_id = ?").run(id);
      broadcastUpdate('appointment-cancelled');
      res.json({ cancelled: true, appointment_id: id });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to cancel appointment.',
      });
    }
  });

  // =========================================================
  // COMPILER PIPELINE API
  // =========================================================
  app.post('/api/compiler/compile', (req, res) => {
    try {
      const sourceCode = typeof req.body?.sourceCode === 'string' ? req.body.sourceCode : '';
      const saveHistory = req.body?.live !== true;
      const result = compileProgram(sourceCode, { saveHistory });
      if (saveHistory) {
        broadcastUpdate('compiler-compile');
      }

      res.status(result.status === 'COMPILATION_FAILED' && saveHistory ? 422 : 200).json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Internal compiler error.',
      });
    }
  });

  app.post('/api/compiler/execute', (req, res) => {
    try {
      const sourceCode = typeof req.body?.sourceCode === 'string' ? req.body.sourceCode : '';
      const result = compileAndExecuteProgram(sourceCode);
      broadcastUpdate(result.executed ? 'compiler-executed' : 'compiler-blocked');

      if (!result.executed) {
        res.status(result.status === 'EMPTY' ? 400 : 422).json(result);
        return;
      }
      res.status(200).json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Internal execution engine error.',
      });
    }
  });

  app.get('/api/compiler/history', (_req, res) => {
    try {
      const history = db
        .prepare(
          'SELECT compilation_id, source_code, compilation_status, execution_status, summary, created_at FROM compilation_history ORDER BY compilation_id DESC LIMIT 100'
        )
        .all() as unknown as CompilationHistoryRecord[];
      res.json({ history });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch compilation history.',
      });
    }
  });

  // =========================================================
  // DATABASE INSPECTOR & DEMO RESET API
  // =========================================================
  app.get('/api/database/tables', (_req, res) => {
    try {
      const patients = db
        .prepare('SELECT * FROM patients ORDER BY patient_id DESC')
        .all() as unknown as PatientRecord[];
      const appointments = db
        .prepare(
          `SELECT a.*, p.name AS patient_name
           FROM appointments a
           JOIN patients p ON a.patient_id = p.patient_id
           ORDER BY a.appointment_id DESC`
        )
        .all() as unknown as AppointmentRecord[];
      const compilation_history = db
        .prepare('SELECT * FROM compilation_history ORDER BY compilation_id DESC')
        .all() as unknown as CompilationHistoryRecord[];

      res.json({
        engine: 'SQLite 3 (Persistent Disk Storage: medicompiler.db)',
        tables: {
          patients,
          appointments,
          compilation_history,
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to inspect SQLite tables.',
      });
    }
  });

  app.post('/api/database/reset-demo', (_req, res) => {
    try {
      resetDemoDatabase();
      broadcastUpdate('demo-reset');
      res.json({ reset: true, message: 'Database reset to clean initial demo dataset.' });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to reset database.',
      });
    }
  });

  // =========================================================
  // VITE / STATIC FRONTEND SERVING
  // =========================================================
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediCompiler server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MediCompiler server:', err);
  process.exit(1);
});
