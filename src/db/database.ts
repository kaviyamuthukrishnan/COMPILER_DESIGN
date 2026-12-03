import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface PatientRecord {
  patient_id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  created_at: string;
}

export interface AppointmentRecord {
  appointment_id: number;
  patient_id: number;
  patient_name?: string;
  doctor_name: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  created_at: string;
}

export interface CompilationHistoryRecord {
  compilation_id: number;
  source_code: string;
  compilation_status: string;
  execution_status: string;
  summary: string | null;
  created_at: string;
}

const DB_PATH = path.resolve(process.cwd(), 'medicompiler.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    dbInstance.exec('PRAGMA journal_mode = WAL;');
    initializeSchema(dbInstance);
  }
  return dbInstance;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS patients (
      patient_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      age INTEGER NOT NULL CHECK (age > 0),
      gender TEXT NOT NULL,
      phone TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS appointments (
      appointment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      doctor_name TEXT NOT NULL,
      appointment_date TEXT NOT NULL,
      appointment_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Scheduled',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS compilation_history (
      compilation_id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_code TEXT NOT NULL,
      compilation_status TEXT NOT NULL,
      execution_status TEXT NOT NULL,
      summary TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM patients').get() as { count: number };
  const historyRow = db.prepare('SELECT COUNT(*) AS count FROM compilation_history').get() as { count: number };

  if (countRow.count === 0 && historyRow.count === 0) {
    seedDemoRecords(db);
  } else {
    // If existing DB still has initial 3-row legacy demo seed, refresh to updated Dr. Karthik Pandi dataset
    const legacyCheck = db
      .prepare("SELECT COUNT(*) AS count FROM appointments WHERE doctor_name IN ('Dr. Ananya Rao', 'Dr. Siddharth Verma')")
      .get() as { count: number };
    if (legacyCheck.count > 0 && countRow.count <= 3) {
      db.exec('DELETE FROM appointments; DELETE FROM patients; DELETE FROM compilation_history;');
      db.exec("DELETE FROM sqlite_sequence WHERE name IN ('patients', 'appointments', 'compilation_history');");
      seedDemoRecords(db);
    }
  }
}

export function seedDemoRecords(db: DatabaseSync): void {
  const insertPatient = db.prepare(
    'INSERT INTO patients (name, age, gender, phone, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  const insertAppointment = db.prepare(
    'INSERT INTO appointments (patient_id, doctor_name, appointment_date, appointment_time, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertHistory = db.prepare(
    'INSERT INTO compilation_history (source_code, compilation_status, execution_status, summary, created_at) VALUES (?, ?, ?, ?, ?)'
  );

  db.exec('BEGIN IMMEDIATE');
  try {
    const p1 = insertPatient.run('Vikram Nair (Demo)', 42, 'Male', '9845011223', '2026-12-01 09:15:00');
    const p2 = insertPatient.run('Sneha Reddy (Demo)', 29, 'Female', '9845022334', '2026-12-01 10:40:00');
    const p3 = insertPatient.run('Karthik Menon (Demo)', 54, 'Male', '9845033445', '2026-12-02 14:20:00');
    const p4 = insertPatient.run('Meenakshi Sundaram (Demo)', 36, 'Female', '9845044556', '2026-12-02 16:05:00');
    const p5 = insertPatient.run('Rohan Deshmukh (Demo)', 31, 'Male', '9845055667', '2026-12-03 08:10:00');
    const p6 = insertPatient.run('Divya Krishnan (Demo)', 24, 'Female', '9845066778', '2026-12-03 08:30:00');
    const p7 = insertPatient.run('Senthil Nathan (Demo)', 61, 'Male', '9845077889', '2026-12-03 08:45:00');
    const p8 = insertPatient.run('Lakshmi Narayanan (Demo)', 48, 'Female', '9845088990', '2026-12-03 09:00:00');

    insertAppointment.run(Number(p1.lastInsertRowid), 'Dr. Karthik Pandi', '2026-12-04', '09:30', 'Scheduled', '2026-12-01 09:20:00');
    insertAppointment.run(Number(p2.lastInsertRowid), 'Dr. Karthik Pandi', '2026-12-05', '11:15', 'Scheduled', '2026-12-01 10:45:00');
    insertAppointment.run(Number(p3.lastInsertRowid), 'Dr. Karthik Pandi', '2026-12-02', '16:00', 'Completed', '2026-12-02 14:25:00');
    insertAppointment.run(Number(p4.lastInsertRowid), 'Dr. Karthik Pandi', '2026-12-06', '10:00', 'Scheduled', '2026-12-02 16:10:00');
    insertAppointment.run(Number(p5.lastInsertRowid), 'Dr. Karthik Pandi', '2026-12-03', '14:30', 'Completed', '2026-12-03 08:15:00');
    insertAppointment.run(Number(p6.lastInsertRowid), 'Dr. Karthik Pandi', '2026-12-07', '15:45', 'Scheduled', '2026-12-03 08:35:00');
    insertAppointment.run(Number(p7.lastInsertRowid), 'Dr. Karthik Pandi', '2026-12-08', '12:00', 'Cancelled', '2026-12-03 08:50:00');
    insertAppointment.run(Number(p8.lastInsertRowid), 'Dr. Karthik Pandi', '2026-12-09', '17:00', 'Scheduled', '2026-12-03 09:05:00');

    insertHistory.run(
      'REGISTER PATIENT "Vikram Nair (Demo)" AGE 42 GENDER "Male" PHONE "9845011223";\nBOOK APPOINTMENT PATIENT "Vikram Nair (Demo)" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-04" TIME "09:30";',
      'SUCCESS',
      'EXECUTED',
      '2 statements compiled and executed cleanly',
      '2026-12-01 09:20:00'
    );
    insertHistory.run(
      'REGISTER PATIENT "Meenakshi Sundaram (Demo)" AGE 36 GENDER "Female" PHONE "9845044556";\nBOOK APPOINTMENT PATIENT "Meenakshi Sundaram (Demo)" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-06" TIME "10:00";',
      'SUCCESS',
      'EXECUTED',
      '2 statements compiled and executed cleanly',
      '2026-12-02 16:10:00'
    );
    insertHistory.run(
      'REGISTER PATIENT "Test Invalid" AGE -5 GENDER "Male" PHONE "123";',
      'FAILED',
      'BLOCKED',
      'Execution blocked: 2 compiler error(s) detected.',
      '2026-12-03 08:05:00'
    );
    insertHistory.run(
      'REGISTER PATIENT "Divya Krishnan (Demo)" AGE 24 GENDER "Female" PHONE "9845066778";\nBOOK APPOINTMENT PATIENT "Divya Krishnan (Demo)" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-07" TIME "15:45";',
      'SUCCESS',
      'EXECUTED',
      '2 statements compiled and executed cleanly',
      '2026-12-03 08:35:00'
    );
    insertHistory.run(
      'BOOK APPOINTMENT PATIENT "Unregistered Patient" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-10" TIME "10:30";',
      'FAILED',
      'BLOCKED',
      'Execution blocked: PatientNotFoundError at line 1.',
      '2026-12-03 08:55:00'
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function resetDemoDatabase(): void {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DELETE FROM appointments;');
    db.exec('DELETE FROM patients;');
    db.exec('DELETE FROM compilation_history;');
    db.exec("DELETE FROM sqlite_sequence WHERE name IN ('patients', 'appointments', 'compilation_history');");
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  seedDemoRecords(db);
}
