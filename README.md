# MediCompiler — Domain-Specific Compiler for Hospital Workflow Automation

MediCompiler is a full-stack Compiler Design and Healthcare Workflow Automation application. It implements a custom **Hospital Workflow Domain-Specific Language (HDSL)** with a complete 5-stage compiler pipeline backed by a persistent SQLite database.

## Compiler Pipeline Architecture

```
SOURCE CODE
  → 1. Lexical Analysis (Tokens + Unknown Keyword / Invalid Character Detection)
  → 2. Syntax Analysis (Context-Free Grammar Parser + AST + Error Recovery)
  → 3. Semantic Analysis (Symbol Table + SQLite Patient & Constraint Validation)
  → 4. Intermediate Code Generation (CREATE_PATIENT / CREATE_APPOINTMENT + 3AC)
  → 5. Workflow Execution Engine (Atomic SQLite Transactions)
  → DATABASE STORAGE & OUTPUT
```

## Runtime & Architecture Note

- **Live Preview & Node.js Runtime (Active Application):**
  Because this hosted preview environment runs Node.js v22 without Python `pip`, `flask`, or `ply` installed, the live running backend executes an authentic server-side **TypeScript compiler (`src/compiler/`) + Express API (`server.ts`) + native SQLite (`node:sqlite`, stored in `medicompiler.db`)**. All compilation, parsing, semantic checks, IR generation, and SQLite transactions run on the server—nothing is mocked on the frontend.
- **Python + Flask + PLY Reference Backend (`python_backend/`):**
  For local academic submission requiring Python/Flask/PLY, a complete PLY (`ply.lex` & `ply.yacc`) + Flask + `sqlite3` implementation is provided in `python_backend/`.

## Supported DSL Grammar (BNF)

```bnf
<program>        ::= <statement>* EOF
<statement>      ::= <register_stmt> ";" | <book_stmt> ";"
<register_stmt>  ::= "REGISTER" "PATIENT" STRING "AGE" NUMBER "GENDER" STRING "PHONE" STRING
<book_stmt>      ::= "BOOK" "APPOINTMENT" "PATIENT" STRING "DOCTOR" STRING "DATE" STRING "TIME" STRING
```

### Example Programs

```text
REGISTER PATIENT "Arun Kumar" AGE 25 GENDER "Male" PHONE "9876543210";
BOOK APPOINTMENT PATIENT "Arun Kumar" DOCTOR "Dr. Karthik Pandi" DATE "2026-12-10" TIME "10:30";
```

## Running Locally

### Option A: Node.js + Express + Native SQLite (Full Stack)
Requires **Node.js 22+**:
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

### Option B: Python + Flask + PLY Backend
Requires **Python 3.10+**:
```bash
cd python_backend
pip install -r requirements.txt
python app.py
```
Flask API starts on `http://localhost:5000`.
