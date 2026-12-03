from flask import Flask, jsonify, request
from flask_cors import CORS
from compiler_engine import compile_and_execute, get_connection, init_db

app = Flask(__name__)
@app.route("/")
def home():
    return "MediCompiler is running!"
CORS(app)
init_db()


@app.get('/api/dashboard')
def dashboard():
    with get_connection() as conn:
        total_patients = conn.execute('SELECT COUNT(*) FROM patients').fetchone()[0]
        total_appointments = conn.execute('SELECT COUNT(*) FROM appointments').fetchone()[0]
        success_runs = conn.execute("SELECT COUNT(*) FROM compilation_history WHERE compilation_status = 'SUCCESS'").fetchone()[0]
        failed_runs = conn.execute("SELECT COUNT(*) FROM compilation_history WHERE compilation_status = 'FAILED'").fetchone()[0]
        return jsonify({
            'stats': {
                'totalPatients': total_patients,
                'totalAppointments': total_appointments,
                'successfulCompilations': success_runs,
                'compilationErrors': failed_runs,
            }
        })


@app.get('/api/patients')
def list_patients():
    with get_connection() as conn:
        rows = conn.execute('SELECT * FROM patients ORDER BY patient_id DESC').fetchall()
        return jsonify({'patients': [dict(r) for r in rows]})


@app.get('/api/appointments')
def list_appointments():
    with get_connection() as conn:
        rows = conn.execute('''
            SELECT a.*, p.name AS patient_name
            FROM appointments a
            JOIN patients p ON a.patient_id = p.patient_id
            ORDER BY a.appointment_id DESC
        ''').fetchall()
        return jsonify({'appointments': [dict(r) for r in rows]})


@app.post('/api/compiler/compile')
def compile_endpoint():
    payload = request.get_json(silent=True) or {}
    source = payload.get('sourceCode', '')
    res = compile_and_execute(source, execute=False)
    return jsonify(res), (200 if res['success'] else 422)


@app.post('/api/compiler/execute')
def execute_endpoint():
    payload = request.get_json(silent=True) or {}
    source = payload.get('sourceCode', '')
    res = compile_and_execute(source, execute=True)
    return jsonify(res), (200 if res['success'] else 422)


@app.get('/api/compiler/history')
def compiler_history():
    with get_connection() as conn:
        rows = conn.execute('SELECT * FROM compilation_history ORDER BY compilation_id DESC').fetchall()
        return jsonify({'history': [dict(r) for r in rows]})


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
