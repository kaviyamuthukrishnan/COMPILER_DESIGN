import { getDb } from '../db/database.ts';
import type {
  CompilerDiagnostic,
  SemanticAnalysisResult,
  SemanticCheckItem,
  StatementAstNode,
} from './types.ts';

export const SUPPORTED_GENDERS = new Map<string, string>([
  ['male', 'Male'],
  ['female', 'Female'],
  ['other', 'Other'],
]);

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [yStr, mStr, dStr] = dateStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function isValidTime24h(timeStr: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return false;
  const [hStr, mStr] = timeStr.split(':');
  const hours = Number(hStr);
  const minutes = Number(mStr);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s-]/g, '');
}

export function isValidPhone(phone: string): boolean {
  const cleaned = normalizePhone(phone);
  return /^\d{10,15}$/.test(cleaned);
}

export function analyzeSemantics(ast: StatementAstNode[], hasEarlierErrors: boolean): SemanticAnalysisResult {
  if (ast.length === 0) {
    return {
      status: hasEarlierErrors ? 'SKIPPED' : 'VALID',
      checks: [],
      errors: [],
    };
  }

  const db = getDb();

  // Build symbol table from persisted SQLite patients
  const existingPatients = db
    .prepare('SELECT patient_id, name, phone FROM patients')
    .all() as Array<{ patient_id: number; name: string; phone: string }>;

  const existingAppointments = db
    .prepare(
      "SELECT a.appointment_id, p.name AS patient_name, a.doctor_name, a.appointment_date, a.appointment_time FROM appointments a JOIN patients p ON a.patient_id = p.patient_id WHERE a.status != 'Cancelled'"
    )
    .all() as Array<{
    appointment_id: number;
    patient_name: string;
    doctor_name: string;
    appointment_date: string;
    appointment_time: string;
  }>;

  const knownPatientsByName = new Map<string, { id?: number; phone: string }>();
  const knownPhones = new Set<string>();

  for (const p of existingPatients) {
    knownPatientsByName.set(p.name.trim().toLowerCase(), {
      id: p.patient_id,
      phone: normalizePhone(p.phone),
    });
    knownPhones.add(normalizePhone(p.phone));
  }

  const knownAppointments = new Set<string>(
    existingAppointments.map(
      (a) =>
        `${a.patient_name.trim().toLowerCase()}|${a.doctor_name.trim().toLowerCase()}|${a.appointment_date}|${a.appointment_time}`
    )
  );

  const checks: SemanticCheckItem[] = [];
  const errors: CompilerDiagnostic[] = [];

  ast.forEach((stmt, idx) => {
    const statementNumber = idx + 1;
    const ruleResults: Array<{ rule: string; passed: boolean; detail: string }> = [];

    if (stmt.kind === 'REGISTER_PATIENT') {
      const trimmedName = stmt.name.trim();
      const nameKey = trimmedName.toLowerCase();
      const cleanedPhone = normalizePhone(stmt.phone);
      const genderNormalized = SUPPORTED_GENDERS.get(stmt.gender.trim().toLowerCase());

      // 1. Patient name non-empty
      if (trimmedName.length === 0) {
        ruleResults.push({ rule: 'Patient Name', passed: false, detail: 'Patient name cannot be empty.' });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'EmptyPatientNameError',
          line: stmt.line,
          column: stmt.column,
          message: `Patient name cannot be empty on line ${stmt.line}.`,
          suggestion: 'Provide a non-empty patient full name, e.g. "Arun Kumar".',
        });
      } else {
        ruleResults.push({ rule: 'Patient Name', passed: true, detail: `Valid name "${trimmedName}"` });
      }

      // 2. Age validation (positive integer 1..120)
      if (!Number.isInteger(stmt.age) || stmt.age <= 0 || stmt.age > 120) {
        ruleResults.push({
          rule: 'Patient Age',
          passed: false,
          detail: `Invalid age ${stmt.ageRaw} (must be integer between 1 and 120).`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'InvalidAgeError',
          line: stmt.line,
          column: stmt.column,
          message: `Invalid patient age '${stmt.ageRaw}' on line ${stmt.line}. Age must be a positive integer between 1 and 120.`,
          suggestion: 'Replace with a valid positive age such as AGE 25.',
        });
      } else {
        ruleResults.push({ rule: 'Patient Age', passed: true, detail: `Age ${stmt.age} within valid range [1..120]` });
      }

      // 3. Gender validation
      if (!genderNormalized) {
        ruleResults.push({
          rule: 'Gender Enum',
          passed: false,
          detail: `Unsupported gender "${stmt.gender}" (expected Male, Female, or Other).`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'InvalidGenderError',
          line: stmt.line,
          column: stmt.column,
          message: `Unsupported gender '${stmt.gender}' on line ${stmt.line}. Allowed values are Male, Female, Other.`,
          suggestion: 'Use GENDER "Male", GENDER "Female", or GENDER "Other".',
        });
      } else {
        stmt.gender = genderNormalized;
        ruleResults.push({ rule: 'Gender Enum', passed: true, detail: `Supported gender "${genderNormalized}"` });
      }

      // 4. Phone validation
      if (!isValidPhone(stmt.phone)) {
        ruleResults.push({
          rule: 'Phone Number',
          passed: false,
          detail: `Invalid phone "${stmt.phone}" (requires 10-15 digits).`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'InvalidPhoneError',
          line: stmt.line,
          column: stmt.column,
          message: `Invalid phone number '${stmt.phone}' on line ${stmt.line}. Phone numbers must contain 10 to 15 numeric digits.`,
          suggestion: 'Provide a 10-digit phone number such as PHONE "9876543210".',
        });
      } else {
        stmt.phone = cleanedPhone;
        ruleResults.push({ rule: 'Phone Number', passed: true, detail: `Valid 10-15 digit phone (${cleanedPhone})` });
      }

      // 5. Duplicate patient check
      const existingByName = trimmedName.length > 0 ? knownPatientsByName.get(nameKey) : undefined;
      const duplicatePhone = isValidPhone(stmt.phone) && knownPhones.has(cleanedPhone);

      if (existingByName) {
        ruleResults.push({
          rule: 'Unique Patient',
          passed: false,
          detail: `Patient "${trimmedName}" already exists in registry.`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'DuplicatePatientError',
          line: stmt.line,
          column: stmt.column,
          message: `Duplicate patient registration: "${trimmedName}" is already registered${existingByName.id ? ` (PAT-${String(existingByName.id).padStart(4, '0')})` : ''}.`,
          suggestion: 'Use a distinct patient name or book an appointment directly using BOOK APPOINTMENT.',
        });
      } else if (duplicatePhone) {
        ruleResults.push({
          rule: 'Unique Phone',
          passed: false,
          detail: `Phone "${cleanedPhone}" is already assigned to another patient.`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'DuplicatePhoneError',
          line: stmt.line,
          column: stmt.column,
          message: `Phone number '${cleanedPhone}' on line ${stmt.line} is already registered to an existing patient.`,
          suggestion: 'Verify the patient phone number before registering.',
        });
      } else {
        ruleResults.push({ rule: 'Unique Patient', passed: true, detail: 'No duplicate patient or phone conflict' });
        if (trimmedName.length > 0) {
          knownPatientsByName.set(nameKey, { phone: cleanedPhone });
        }
        if (isValidPhone(stmt.phone)) {
          knownPhones.add(cleanedPhone);
        }
      }

      checks.push({
        statementNumber,
        line: stmt.line,
        operation: `REGISTER PATIENT "${trimmedName || '<empty>'}"`,
        valid: ruleResults.every((r) => r.passed),
        checks: ruleResults,
      });
    } else if (stmt.kind === 'BOOK_APPOINTMENT') {
      const trimmedPatient = stmt.patientName.trim();
      const trimmedDoctor = stmt.doctorName.trim();
      const patientKey = trimmedPatient.toLowerCase();

      // 1. Patient name non-empty & exists in Symbol Table / DB
      if (trimmedPatient.length === 0) {
        ruleResults.push({ rule: 'Patient Reference', passed: false, detail: 'Patient name cannot be empty.' });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'EmptyPatientNameError',
          line: stmt.line,
          column: stmt.column,
          message: `Patient name cannot be empty in BOOK APPOINTMENT on line ${stmt.line}.`,
          suggestion: 'Specify an existing registered patient name.',
        });
      } else if (!knownPatientsByName.has(patientKey)) {
        ruleResults.push({
          rule: 'Patient Existence',
          passed: false,
          detail: `Patient "${trimmedPatient}" not found in database or earlier statements.`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'PatientNotFoundError',
          line: stmt.line,
          column: stmt.column,
          message: `Undefined patient reference "${trimmedPatient}" on line ${stmt.line}. Appointments require an existing registered patient.`,
          suggestion: `Add REGISTER PATIENT "${trimmedPatient}" AGE <age> GENDER "<gender>" PHONE "<phone>"; before booking.`,
        });
      } else {
        ruleResults.push({
          rule: 'Patient Existence',
          passed: true,
          detail: `Patient "${trimmedPatient}" verified in symbol table`,
        });
      }

      // 2. Doctor name non-empty
      if (trimmedDoctor.length === 0) {
        ruleResults.push({ rule: 'Doctor Name', passed: false, detail: 'Doctor name cannot be empty.' });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'EmptyDoctorNameError',
          line: stmt.line,
          column: stmt.column,
          message: `Doctor name cannot be empty on line ${stmt.line}.`,
          suggestion: 'Specify a doctor name such as DOCTOR "Dr. Karthik Pandi".',
        });
      } else {
        ruleResults.push({ rule: 'Doctor Name', passed: true, detail: `Valid doctor "${trimmedDoctor}"` });
      }

      // 3. Date format YYYY-MM-DD
      if (!isValidIsoDate(stmt.date)) {
        ruleResults.push({
          rule: 'Appointment Date',
          passed: false,
          detail: `Invalid date "${stmt.date}" (expected YYYY-MM-DD).`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'InvalidDateError',
          line: stmt.line,
          column: stmt.column,
          message: `Invalid date '${stmt.date}' on line ${stmt.line}. Expected a valid calendar date in YYYY-MM-DD format.`,
          suggestion: 'Use ISO date format such as DATE "2026-12-10".',
        });
      } else {
        ruleResults.push({ rule: 'Appointment Date', passed: true, detail: `Valid calendar date ${stmt.date}` });
      }

      // 4. Time format HH:MM
      if (!isValidTime24h(stmt.time)) {
        ruleResults.push({
          rule: 'Appointment Time',
          passed: false,
          detail: `Invalid time "${stmt.time}" (expected 24h HH:MM).`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'InvalidTimeError',
          line: stmt.line,
          column: stmt.column,
          message: `Invalid time '${stmt.time}' on line ${stmt.line}. Expected 24-hour HH:MM format (00:00 - 23:59).`,
          suggestion: 'Use 24-hour time format such as TIME "10:30".',
        });
      } else {
        ruleResults.push({ rule: 'Appointment Time', passed: true, detail: `Valid 24h time ${stmt.time}` });
      }

      // 5. Duplicate appointment check
      const apptKey = `${patientKey}|${trimmedDoctor.toLowerCase()}|${stmt.date}|${stmt.time}`;
      if (knownAppointments.has(apptKey)) {
        ruleResults.push({
          rule: 'Slot Conflict',
          passed: false,
          detail: `Duplicate appointment for "${trimmedPatient}" with ${trimmedDoctor} at ${stmt.date} ${stmt.time}.`,
        });
        errors.push({
          stage: 'Semantic Analysis',
          errorType: 'DuplicateAppointmentError',
          line: stmt.line,
          column: stmt.column,
          message: `Duplicate appointment detected on line ${stmt.line}: "${trimmedPatient}" already has an active appointment with ${trimmedDoctor} on ${stmt.date} at ${stmt.time}.`,
          suggestion: 'Choose a different time slot or date.',
        });
      } else {
        ruleResults.push({ rule: 'Slot Conflict', passed: true, detail: 'Appointment slot available' });
        knownAppointments.add(apptKey);
      }

      checks.push({
        statementNumber,
        line: stmt.line,
        operation: `BOOK APPOINTMENT "${trimmedPatient || '<empty>'}"`,
        valid: ruleResults.every((r) => r.passed),
        checks: ruleResults,
      });
    }
  });

  return {
    status: errors.length === 0 ? 'VALID' : 'INVALID',
    checks,
    errors,
  };
}
