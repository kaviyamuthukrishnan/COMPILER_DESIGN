import type { IntermediateInstruction, StatementAstNode } from './types.ts';

function escapeQuotes(value: string): string {
  return value.replace(/"/g, '\\"');
}

export function generateIntermediateCode(ast: StatementAstNode[]): IntermediateInstruction[] {
  return ast.map((stmt, idx): IntermediateInstruction => {
    const tempReg = `t${idx + 1}`;
    if (stmt.kind === 'REGISTER_PATIENT') {
      const name = stmt.name.trim();
      const gender = stmt.gender.trim();
      const phone = stmt.phone.trim();
      const callText = `CREATE_PATIENT(name="${escapeQuotes(name)}", age=${stmt.age}, gender="${escapeQuotes(gender)}", phone="${escapeQuotes(phone)}")`;
      return {
        index: idx + 1,
        line: stmt.line,
        op: 'CREATE_PATIENT',
        targetRegister: tempReg,
        args: { name, age: stmt.age, gender, phone },
        callText,
        threeAddressCode: `${tempReg} = CALL ${callText}`,
      };
    }

    const patient = stmt.patientName.trim();
    const doctor = stmt.doctorName.trim();
    const callText = `CREATE_APPOINTMENT(patient="${escapeQuotes(patient)}", doctor="${escapeQuotes(doctor)}", date="${stmt.date}", time="${stmt.time}")`;
    return {
      index: idx + 1,
      line: stmt.line,
      op: 'CREATE_APPOINTMENT',
      targetRegister: tempReg,
      args: { patient, doctor, date: stmt.date, time: stmt.time },
      callText,
      threeAddressCode: `${tempReg} = CALL ${callText}`,
    };
  });
}
