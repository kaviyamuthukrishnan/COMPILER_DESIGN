import { getDb } from '../db/database.ts';
import type { ExecutionOperationResult, IntermediateInstruction } from './types.ts';

export function executeIntermediateCode(
  instructions: IntermediateInstruction[]
): ExecutionOperationResult[] {
  const db = getDb();
  const results: ExecutionOperationResult[] = [];

  const findPatientByNameStmt = db.prepare(
    'SELECT patient_id, name FROM patients WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1'
  );
  const insertPatientStmt = db.prepare(
    'INSERT INTO patients (name, age, gender, phone) VALUES (?, ?, ?, ?)'
  );
  const insertAppointmentStmt = db.prepare(
    "INSERT INTO appointments (patient_id, doctor_name, appointment_date, appointment_time, status) VALUES (?, ?, ?, ?, 'Scheduled')"
  );

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const instr of instructions) {
      if (instr.op === 'CREATE_PATIENT') {
        const name = String(instr.args.name);
        const age = Number(instr.args.age);
        const gender = String(instr.args.gender);
        const phone = String(instr.args.phone);

        const info = insertPatientStmt.run(name, age, gender, phone);
        const patientId = Number(info.lastInsertRowid);
        const displayId = `PAT-${String(patientId).padStart(4, '0')}`;

        results.push({
          index: instr.index,
          line: instr.line,
          op: 'CREATE_PATIENT',
          status: 'SUCCESS',
          recordId: patientId,
          displayId,
          message: `Registered patient "${name}" (${displayId})`,
          data: { patient_id: patientId, display_id: displayId, name, age, gender, phone },
        });
      } else if (instr.op === 'CREATE_APPOINTMENT') {
        const patientName = String(instr.args.patient);
        const doctor = String(instr.args.doctor);
        const date = String(instr.args.date);
        const time = String(instr.args.time);

        const patientRow = findPatientByNameStmt.get(patientName) as
          | { patient_id: number; name: string }
          | undefined;

        if (!patientRow) {
          throw new Error(`Execution aborted: Patient "${patientName}" not found in database.`);
        }

        const info = insertAppointmentStmt.run(patientRow.patient_id, doctor, date, time);
        const appointmentId = Number(info.lastInsertRowid);
        const displayId = `APT-${String(appointmentId).padStart(4, '0')}`;

        results.push({
          index: instr.index,
          line: instr.line,
          op: 'CREATE_APPOINTMENT',
          status: 'SUCCESS',
          recordId: appointmentId,
          displayId,
          message: `Booked appointment ${displayId} for "${patientRow.name}" with ${doctor} on ${date} at ${time}`,
          data: {
            appointment_id: appointmentId,
            display_id: displayId,
            patient_id: patientRow.patient_id,
            patient_name: patientRow.name,
            doctor_name: doctor,
            appointment_date: date,
            appointment_time: time,
            status: 'Scheduled',
          },
        });
      }
    }

    db.exec('COMMIT');
    return results;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
