import type { CobolDataItem, CobolParagraph, CobolProgramAst, CobolStmt } from './types';

function stripCol7AndSeq(rawLine: string): string {
  // Handle fixed-format 6-digit sequence numbers & col-7 * comments cleanly
  let line = rawLine.replace(/\r/g, '');
  if (/^\d{6}\*/.test(line) || /^\s*\*/.test(line)) return '';
  if (/^\d{6}\s/.test(line)) line = line.slice(7);
  return line.trim();
}

export function parsePicClause(picRaw: string): {
  kind: 'NUMERIC' | 'ALPHANUMERIC';
  signed: boolean;
  intDigits: number;
  decDigits: number;
} {
  const clean = picRaw.toUpperCase().replace(/\./g, '').trim();
  if (clean.includes('X') || clean.includes('A')) {
    return { kind: 'ALPHANUMERIC', signed: false, intDigits: 32, decDigits: 0 };
  }
  const signed = clean.startsWith('S');
  const body = signed ? clean.slice(1) : clean;
  const [intPart = '', decPart = ''] = body.split('V');

  const countDigits = (seg: string): number => {
    let total = 0;
    let i = 0;
    while (i < seg.length) {
      if (seg[i] === '9') {
        const paren = seg.slice(i + 1).match(/^\((\d+)\)/);
        if (paren) {
          total += Number(paren[1]);
          i += 1 + paren[0].length;
        } else {
          total += 1;
          i += 1;
        }
      } else {
        i += 1;
      }
    }
    return total;
  };

  const intDigits = countDigits(intPart);
  const decDigits = countDigits(decPart);
  return { kind: 'NUMERIC', signed, intDigits, decDigits };
}

function tokenizeDisplayArgs(rest: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let inQuote: string | null = null;
  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (inQuote) {
      cur += ch;
      if (ch === inQuote) {
        parts.push(cur.trim());
        cur = '';
        inQuote = null;
      }
    } else if (ch === '"' || ch === "'") {
      if (cur.trim()) parts.push(cur.trim());
      cur = ch;
      inQuote = ch;
    } else if (/\s/.test(ch)) {
      if (cur.trim()) {
        parts.push(cur.trim());
        cur = '';
      }
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

export function parseCobolProgram(source: string): CobolProgramAst {
  const rawLines = source.split('\n');
  let programId = 'COBOL-PROG';
  let section: 'NONE' | 'DATA' | 'PROCEDURE' = 'NONE';

  const dataItems: CobolDataItem[] = [];
  const paragraphs: CobolParagraph[] = [];
  const parseWarnings: string[] = [];

  let currentPara: CobolParagraph | null = null;
  const ifStack: { stmt: Extract<CobolStmt, { type: 'IF' }>; inElse: boolean }[] = [];

  const pushStmt = (stmt: CobolStmt) => {
    if (ifStack.length > 0) {
      const top = ifStack[ifStack.length - 1];
      if (top.inElse) top.stmt.elseBranch.push(stmt);
      else top.stmt.thenBranch.push(stmt);
      return;
    }
    if (!currentPara) {
      currentPara = { name: 'MAIN-ENTRY', line: stmt.line, statements: [] };
      paragraphs.push(currentPara);
    }
    currentPara.statements.push(stmt);
  };

  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNo = idx + 1;
    const line = stripCol7AndSeq(rawLines[idx]);
    if (!line) continue;

    const upper = line.toUpperCase();
    const progMatch = upper.match(/^PROGRAM-ID\.\s*([A-Z0-9_-]+)/);
    if (progMatch) {
      programId = progMatch[1];
      continue;
    }

    if (upper.startsWith('DATA DIVISION') || upper.startsWith('WORKING-STORAGE SECTION')) {
      section = 'DATA';
      continue;
    }
    if (upper.startsWith('PROCEDURE DIVISION')) {
      section = 'PROCEDURE';
      continue;
    }
    if (upper.startsWith('IDENTIFICATION DIVISION') || upper.startsWith('ENVIRONMENT DIVISION')) {
      section = 'NONE';
      continue;
    }

    if (section === 'DATA') {
      const dm = line.match(
        /^(01|05|10|77)\s+([A-Z0-9-]+)\s+PIC(?:TURE)?(?:\s+IS)?\s+([^\s.]+)(?:\s+VALUE\s+(.+?))?\.?$/i
      );
      if (dm) {
        const [, level, rawName, picRaw, valRaw] = dm;
        const name = rawName.toUpperCase();
        const { kind, signed, intDigits, decDigits } = parsePicClause(picRaw);
        const scale = Math.pow(10, decDigits);
        const maxAbsScaled = Math.pow(10, intDigits + decDigits) - 1;

        let initialNum = 0;
        let initialStr = '';
        if (valRaw) {
          const cleanVal = valRaw.trim().replace(/^['"]|['"]$/g, '');
          if (kind === 'NUMERIC') {
            initialNum = Number(cleanVal) || 0;
          } else {
            initialStr = cleanVal;
          }
        }
        dataItems.push({
          level,
          name,
          picRaw: picRaw.toUpperCase(),
          kind,
          signed,
          intDigits,
          decDigits,
          scale,
          maxAbsScaled,
          initialNum,
          initialScaled: Math.round(initialNum * scale),
          initialStr,
          line: lineNo,
        });
      }
      continue;
    }

    if (section === 'PROCEDURE') {
      // Paragraph label: e.g. MAIN-LOGIC. or CALC-INTEREST.
      const paraMatch = line.match(/^([A-Z][A-Z0-9-]+)\.$/i);
      if (paraMatch && !/^(STOP|EXIT|END-IF|ELSE)\b/i.test(paraMatch[1])) {
        currentPara = { name: paraMatch[1].toUpperCase(), line: lineNo, statements: [] };
        paragraphs.push(currentPara);
        continue;
      }

      const stmtLine = line.replace(/\.$/, '').trim();
      const stmtUpper = stmtLine.toUpperCase();

      if (stmtUpper === 'ELSE') {
        if (ifStack.length > 0) ifStack[ifStack.length - 1].inElse = true;
        continue;
      }
      if (stmtUpper === 'END-IF') {
        if (ifStack.length > 0) ifStack.pop();
        continue;
      }
      if (stmtUpper.startsWith('IF ')) {
        const cond = stmtLine.slice(3).replace(/\s+THEN$/i, '').trim();
        const ifStmt: Extract<CobolStmt, { type: 'IF' }> = {
          type: 'IF',
          line: lineNo,
          condition: cond,
          thenBranch: [],
          elseBranch: [],
        };
        pushStmt(ifStmt);
        ifStack.push({ stmt: ifStmt, inElse: false });
        continue;
      }
      if (stmtUpper === 'STOP RUN' || stmtUpper === 'GOBACK') {
        pushStmt({ type: 'STOP_RUN', line: lineNo });
        continue;
      }
      if (stmtUpper.startsWith('DISPLAY ')) {
        pushStmt({
          type: 'DISPLAY',
          line: lineNo,
          parts: tokenizeDisplayArgs(stmtLine.slice(8).trim()),
        });
        continue;
      }

      const moveM = stmtLine.match(/^MOVE\s+(.+?)\s+TO\s+([A-Z0-9-]+)$/i);
      if (moveM) {
        pushStmt({ type: 'MOVE', line: lineNo, from: moveM[1].trim(), to: moveM[2].toUpperCase() });
        continue;
      }

      const addM = stmtLine.match(/^ADD\s+(.+?)\s+TO\s+([A-Z0-9-]+)(?:\s+GIVING\s+([A-Z0-9-]+))?$/i);
      if (addM) {
        pushStmt({
          type: 'ADD',
          line: lineNo,
          value: addM[1].trim(),
          toVar: addM[2].toUpperCase(),
          givingVar: addM[3]?.toUpperCase(),
        });
        continue;
      }

      const subM = stmtLine.match(/^SUBTRACT\s+(.+?)\s+FROM\s+([A-Z0-9-]+)(?:\s+GIVING\s+([A-Z0-9-]+))?$/i);
      if (subM) {
        pushStmt({
          type: 'SUBTRACT',
          line: lineNo,
          value: subM[1].trim(),
          fromVar: subM[2].toUpperCase(),
          givingVar: subM[3]?.toUpperCase(),
        });
        continue;
      }

      const mulM = stmtLine.match(/^MULTIPLY\s+(.+?)\s+BY\s+([A-Z0-9-]+)(?:\s+GIVING\s+([A-Z0-9-]+))?$/i);
      if (mulM) {
        pushStmt({
          type: 'MULTIPLY',
          line: lineNo,
          left: mulM[1].trim(),
          byVar: mulM[2].toUpperCase(),
          givingVar: mulM[3]?.toUpperCase(),
        });
        continue;
      }

      const divM = stmtLine.match(/^DIVIDE\s+(.+?)\s+INTO\s+([A-Z0-9-]+)(?:\s+GIVING\s+([A-Z0-9-]+))?$/i);
      if (divM) {
        pushStmt({
          type: 'DIVIDE',
          line: lineNo,
          intoValue: divM[1].trim(),
          targetVar: divM[2].toUpperCase(),
          givingVar: divM[3]?.toUpperCase(),
        });
        continue;
      }

      const compM = stmtLine.match(/^COMPUTE\s+([A-Z0-9-]+)(\s+ROUNDED)?\s*=\s*(.+)$/i);
      if (compM) {
        pushStmt({
          type: 'COMPUTE',
          line: lineNo,
          targetVar: compM[1].toUpperCase(),
          rounded: Boolean(compM[2]),
          expr: compM[3].trim(),
        });
        continue;
      }

      const perfM = stmtLine.match(/^PERFORM\s+([A-Z0-9-]+)(?:\s+(.+?)\s+TIMES)?$/i);
      if (perfM) {
        pushStmt({
          type: 'PERFORM',
          line: lineNo,
          targetParagraph: perfM[1].toUpperCase(),
          timesExpr: perfM[2]?.trim(),
        });
        continue;
      }

      if (!/^EXIT\b/i.test(stmtUpper)) {
        parseWarnings.push(`Line ${lineNo}: Unrecognized statement "${stmtLine}" skipped.`);
      }
    }
  }

  // Extract directed paragraph call graph edges
  const edgeCounts = new Map<string, number>();
  const walkStmts = (fromPara: string, stmts: CobolStmt[]) => {
    for (const s of stmts) {
      if (s.type === 'PERFORM') {
        const key = `${fromPara}->${s.targetParagraph}`;
        edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
      } else if (s.type === 'IF') {
        walkStmts(fromPara, s.thenBranch);
        walkStmts(fromPara, s.elseBranch);
      }
    }
  };
  for (const p of paragraphs) walkStmts(p.name, p.statements);

  const callEdges = [...edgeCounts.entries()].map(([k, count]) => {
    const [from, to] = k.split('->');
    return { from, to, count };
  });

  return { programId, dataItems, paragraphs, callEdges, parseWarnings };
}
