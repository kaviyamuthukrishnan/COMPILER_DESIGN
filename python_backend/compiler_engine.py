import re
import sqlite3
from datetime import datetime
from lexer import tokenize_source
from parser import parse_source

DB_PATH = 'medicompiler.db'
ALLOWED_GENDERS = {'male': 'Male', 'female': 'Female', 'other': 'Other'}


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON;')
    return conn


def init_db():
    with get_connection() as conn:
        conn.executescript('''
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
        ''')


def validate_date(date_str: str) -> bool:
    try:
        datetime.strptime(date_str, '%Y-%m-%d')
        return True
    except ValueError:
        return False


def validate_time(time_str: str) -> bool:
    return bool(re.fullmatch(r'([01]\d|2[0-3]):[0-5]\d', time_str))


def analyze_semantics(ast):
    errors = []
    checks = []
    with get_connection() as conn:
        existing_patients = {
            row['name'].strip().lower(): row['patient_id']
            for row in conn.execute('SELECT patient_id, name FROM patients').fetchall()
        }
        existing_phones = {
            re.sub(r'[\s-]', '', row['phone'])
            for row in conn.execute('SELECT phone FROM patients').fetchall()
        }

    for idx, stmt in enumerate(ast, start=1):
        line = stmt['line']
        if stmt['kind'] == 'REGISTER_PATIENT':
            name = stmt['name'].strip()
            age = stmt['age']
            gender = ALLOWED_GENDERS.get(stmt['gender'].strip().lower())
            phone = re.sub(r'[\s-]', '', stmt['phone'])

            if not name:
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'EmptyPatientNameError', 'line': line, 'message': 'Patient name cannot be empty.'})
            if not isinstance(age, int) or age <= 0 or age > 120:
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'InvalidAgeError', 'line': line, 'message': f'Invalid age {age}. Must be 1..120.'})
            if not gender:
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'InvalidGenderError', 'line': line, 'message': f"Unsupported gender '{stmt['gender']}'."})
            if not re.fullmatch(r'\d{10,15}', phone):
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'InvalidPhoneError', 'line': line, 'message': f"Invalid phone '{stmt['phone']}'."})
            if name.lower() in existing_patients or phone in existing_phones:
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'DuplicatePatientError', 'line': line, 'message': f'Patient "{name}" or phone already exists.'})
            else:
                existing_patients[name.lower()] = -1
                existing_phones.add(phone)
            stmt['gender'] = gender or stmt['gender']
            stmt['phone'] = phone
        elif stmt['kind'] == 'BOOK_APPOINTMENT':
            patient = stmt['patientName'].strip()
            doctor = stmt['doctorName'].strip()
            if patient.lower() not in existing_patients:
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'PatientNotFoundError', 'line': line, 'message': f'Patient "{patient}" does not exist.'})
            if not doctor:
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'EmptyDoctorNameError', 'line': line, 'message': 'Doctor name cannot be empty.'})
            if not validate_date(stmt['date']):
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'InvalidDateError', 'line': line, 'message': f"Invalid date '{stmt['date']}'."})
            if not validate_time(stmt['time']):
                errors.append({'stage': 'Semantic Analysis', 'errorType': 'InvalidTimeError', 'line': line, 'message': f"Invalid time '{stmt['time']}'."})

    return errors


def generate_ir(ast):
    ir = []
    for idx, stmt in enumerate(ast, start=1):
        if stmt['kind'] == 'REGISTER_PATIENT':
            ir.append({
                'index': idx,
                'op': 'CREATE_PATIENT',
                'callText': f'CREATE_PATIENT(name="{stmt["name"].strip()}", age={stmt["age"]}, gender="{stmt["gender"]}", phone="{stmt["phone"]}")',
                'args': stmt,
            })
        else:
            ir.append({
                'index': idx,
                'op': 'CREATE_APPOINTMENT',
                'callText': f'CREATE_APPOINTMENT(patient="{stmt["patientName"].strip()}", doctor="{stmt["doctorName"].strip()}", date="{stmt["date"]}", time="{stmt["time"]}")',
                'args': stmt,
            })
    return ir


def compile_and_execute(source: str, execute: bool = False):
    tokens, lex_errors = tokenize_source(source)
    ast, syntax_errors = parse_source(source) if not lex_errors else ([], [])
    semantic_errors = analyze_semantics(ast) if not (lex_errors or syntax_errors) else []
    all_errors = lex_errors + syntax_errors + semantic_errors
    ir = generate_ir(ast) if not all_errors else []
    results = []

    if execute and not all_errors and ir:
        conn = get_connection()
        try:
            conn.execute('BEGIN IMMEDIATE')
            for item in ir:
                stmt = item['args']
                if item['op'] == 'CREATE_PATIENT':
                    cur = conn.execute(
                        'INSERT INTO patients (name, age, gender, phone) VALUES (?, ?, ?, ?)',
                        (stmt['name'].strip(), stmt['age'], stmt['gender'], stmt['phone']),
                    )
                    results.append({'op': 'CREATE_PATIENT', 'recordId': cur.lastrowid})
                else:
                    row = conn.execute(
                        'SELECT patient_id FROM patients WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1',
                        (stmt['patientName'],),
                    ).fetchone()
                    if not row:
                        raise ValueError(f'Patient "{stmt["patientName"]}" not found.')
                    cur = conn.execute(
                        "INSERT INTO appointments (patient_id, doctor_name, appointment_date, appointment_time, status) VALUES (?, ?, ?, ?, 'Scheduled')",
                        (row['patient_id'], stmt['doctorName'].strip(), stmt['date'], stmt['time']),
                    )
                    results.append({'op': 'CREATE_APPOINTMENT', 'recordId': cur.lastrowid})
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    return {
        'success': len(all_errors) == 0,
        'tokens': tokens,
        'ast': ast,
        'intermediateCode': ir,
        'errors': all_errors,
        'executionResults': results,
    }
