import type {
  CobolDataItem,
  CobolParagraph,
  CobolProgramAst,
  CobolStmt,
  PicOverflowTrap,
  VmExecutionResult,
  VmStep,
} from './types';

function evalNumericToken(token: string, vars: Record<string, number>): number {
  const clean = token.trim().replace(/^['"]|['"]$/g, '');
  if (/^[+-]?\d+(?:\.\d+)?$/.test(clean)) return Number(clean);
  const up = clean.toUpperCase();
  if (up === 'ZERO' || up === 'ZEROS' || up === 'ZEROES') return 0;
  return vars[up] ?? 0;
}

/** Safe recursive-descent arithmetic evaluator (never uses eval/Function). */
function evalArithmeticExpr(expr: string, vars: Record<string, number>): number {
  const tokens =
    expr
      .toUpperCase()
      .match(/\d+(?:\.\d+)?|[A-Z][A-Z0-9-]*|[+\-*/()]/g) ?? [];
  let pos = 0;

  const parseExpr = (): number => {
    let left = parseTerm();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      const op = tokens[pos++];
      const right = parseFactor();
      left = op === '*' ? left * right : right === 0 ? 0 : left / right;
    }
    return left;
  };

  const parseFactor = (): number => {
    const tok = tokens[pos];
    if (!tok) return 0;
    if (tok === '(') {
      pos++;
      const val = parseExpr();
      if (tokens[pos] === ')') pos++;
      return val;
    }
    if (tok === '-') {
      pos++;
      return -parseFactor();
    }
    pos++;
    if (/^\d/.test(tok)) return Number(tok);
    return vars[tok] ?? 0;
  };

  return parseExpr();
}

function evalCondition(cond: string, vars: Record<string, number>, strVars: Record<string, string>): boolean {
  const m = cond.match(/^(.+?)\s*(IS\s+GREATER\s+THAN|IS\s+LESS\s+THAN|IS\s+EQUAL\s+TO|>=|<=|<>|!=|>|<|=)\s*(.+)$/i);
  if (!m) return false;
  const [, lhsRaw, opRaw, rhsRaw] = m;
  const lhsUp = lhsRaw.trim().toUpperCase();
  const rhsClean = rhsRaw.trim();
  const op = opRaw.toUpperCase().replace(/\s+/g, ' ');

  if (lhsUp in strVars && /^['"]/.test(rhsClean)) {
    const lv = strVars[lhsUp];
    const rv = rhsClean.slice(1, -1);
    return op === '=' || op === 'IS EQUAL TO' ? lv === rv : lv !== rv;
  }

  const lv = evalArithmeticExpr(lhsRaw, vars);
  const rv = evalArithmeticExpr(rhsRaw, vars);

  if (op === '>' || op === 'IS GREATER THAN') return lv > rv;
  if (op === '<' || op === 'IS LESS THAN') return lv < rv;
  if (op === '>=') return lv >= rv;
  if (op === '<=') return lv <= rv;
  if (op === '<>' || op === '!=') return lv !== rv;
  return Math.abs(lv - rv) < 1e-9;
}

export function executeCobolAst(
  ast: CobolProgramAst,
  overrides: Record<string, number | string> = {},
  maxSteps = 4000
): VmExecutionResult {
  const schemaMap = new Map<string, CobolDataItem>();
  const numVars: Record<string, number> = {};
  const strVars: Record<string, string> = {};

  for (const item of ast.dataItems) {
    schemaMap.set(item.name, item);
    if (item.kind === 'NUMERIC') {
      const ov = overrides[item.name];
      const baseVal = typeof ov === 'number' && Number.isFinite(ov) ? ov : item.initialNum;
      numVars[item.name] = Math.round(baseVal * item.scale) / item.scale;
    } else {
      const ov = overrides[item.name];
      strVars[item.name] = typeof ov === 'string' ? ov : item.initialStr;
    }
  }

  const paraMap = new Map<string, CobolParagraph>();
  for (const p of ast.paragraphs) paraMap.set(p.name, p);

  const displayLines: string[] = [];
  const steps: VmStep[] = [];
  const overflowTraps: PicOverflowTrap[] = [];
  const paragraphCounts: Record<string, number> = {};
  let haltedNormally = false;
  let stepCount = 0;

  const assignNumeric = (varName: string, rawVal: number, rounded: boolean, line: number, paraName: string) => {
    const schema = schemaMap.get(varName);
    const scale = schema?.scale ?? 100;
    const rawScaled = rounded ? Math.round(rawVal * scale) : Math.trunc(rawVal * scale + (rawVal >= 0 ? 1e-7 : -1e-7));
    const maxAbs = schema?.maxAbsScaled ?? 99999999;

    let finalScaled = rawScaled;
    if (!schema?.signed && finalScaled < 0) finalScaled = Math.abs(finalScaled);

    // Classic COBOL mainframe left-digit truncation modulo behavior!
    if (Math.abs(rawScaled) > maxAbs) {
      const mod = maxAbs + 1;
      finalScaled = rawScaled % mod;
      const attempted = Number((rawScaled / scale).toFixed(schema?.decDigits ?? 2));
      const maxAllowed = Number((maxAbs / scale).toFixed(schema?.decDigits ?? 2));
      const truncated = Number((finalScaled / scale).toFixed(schema?.decDigits ?? 2));
      overflowTraps.push({
        line,
        paragraph: paraName,
        variable: varName,
        attemptedValue: attempted,
        maxAllowedValue: maxAllowed,
        truncatedValue: truncated,
        detail: `PIC ${schema?.picRaw ?? ''} max is ${maxAllowed}: attempted ${attempted}, COBOL silently left-truncated to ${truncated}!`,
      });
    }

    numVars[varName] = finalScaled / scale;
  };

  const execBlock = (paraName: string, stmts: CobolStmt[]) => {
    for (const stmt of stmts) {
      if (haltedNormally || stepCount >= maxSteps) return;
      stepCount++;

      let summary = stmt.type as string;
      switch (stmt.type) {
        case 'STOP_RUN':
          haltedNormally = true;
          summary = 'STOP RUN';
          break;
        case 'DISPLAY': {
          const rendered = stmt.parts
            .map((p) => {
              if ((p.startsWith('"') && p.endsWith('"')) || (p.startsWith("'") && p.endsWith("'"))) {
                return p.slice(1, -1);
              }
              const up = p.toUpperCase();
              if (up in strVars) return strVars[up];
              if (up in numVars) {
                const dec = schemaMap.get(up)?.decDigits ?? 2;
                return numVars[up].toFixed(dec);
              }
              return p;
            })
            .join('');
          displayLines.push(rendered);
          summary = `DISPLAY ${rendered}`;
          break;
        }
        case 'MOVE': {
          if (stmt.to in strVars) {
            const clean = stmt.from.replace(/^['"]|['"]$/g, '');
            strVars[stmt.to] = clean in strVars ? strVars[clean] : clean;
          } else {
            assignNumeric(stmt.to, evalNumericToken(stmt.from, numVars), false, stmt.line, paraName);
          }
          summary = `MOVE ${stmt.from} TO ${stmt.to}`;
          break;
        }
        case 'ADD': {
          const val = evalNumericToken(stmt.value, numVars);
          const target = stmt.givingVar ?? stmt.toVar;
          const base = numVars[stmt.toVar] ?? 0;
          assignNumeric(target, base + val, false, stmt.line, paraName);
          summary = `ADD ${stmt.value} TO ${stmt.toVar}`;
          break;
        }
        case 'SUBTRACT': {
          const val = evalNumericToken(stmt.value, numVars);
          const target = stmt.givingVar ?? stmt.fromVar;
          const base = numVars[stmt.fromVar] ?? 0;
          assignNumeric(target, base - val, false, stmt.line, paraName);
          summary = `SUBTRACT ${stmt.value} FROM ${stmt.fromVar}`;
          break;
        }
        case 'MULTIPLY': {
          const val = evalNumericToken(stmt.left, numVars);
          const target = stmt.givingVar ?? stmt.byVar;
          const base = numVars[stmt.byVar] ?? 0;
          assignNumeric(target, base * val, false, stmt.line, paraName);
          summary = `MULTIPLY ${stmt.left} BY ${stmt.byVar}`;
          break;
        }
        case 'DIVIDE': {
          const divisor = evalNumericToken(stmt.intoValue, numVars);
          const target = stmt.givingVar ?? stmt.targetVar;
          const dividend = numVars[stmt.targetVar] ?? 0;
          assignNumeric(target, divisor === 0 ? 0 : dividend / divisor, false, stmt.line, paraName);
          summary = `DIVIDE ${stmt.intoValue} INTO ${stmt.targetVar}`;
          break;
        }
        case 'COMPUTE': {
          const val = evalArithmeticExpr(stmt.expr, numVars);
          assignNumeric(stmt.targetVar, val, stmt.rounded, stmt.line, paraName);
          summary = `COMPUTE ${stmt.targetVar} = ${stmt.expr}`;
          break;
        }
        case 'IF': {
          const matched = evalCondition(stmt.condition, numVars, strVars);
          summary = `IF ${stmt.condition} (${matched ? 'TRUE' : 'FALSE'})`;
          steps.push({
            step: stepCount,
            line: stmt.line,
            paragraph: paraName,
            statement: summary,
            snapshot: { ...numVars },
          });
          execBlock(paraName, matched ? stmt.thenBranch : stmt.elseBranch);
          continue;
        }
        case 'PERFORM': {
          const times = stmt.timesExpr ? Math.min(200, Math.max(0, Math.round(evalNumericToken(stmt.timesExpr, numVars)))) : 1;
          const targetPara = paraMap.get(stmt.targetParagraph);
          summary = `PERFORM ${stmt.targetParagraph}${stmt.timesExpr ? ` ${times} TIMES` : ''}`;
          if (targetPara) {
            for (let i = 0; i < times; i++) {
              if (haltedNormally || stepCount >= maxSteps) break;
              paragraphCounts[targetPara.name] = (paragraphCounts[targetPara.name] ?? 0) + 1;
              execBlock(targetPara.name, targetPara.statements);
            }
          }
          break;
        }
      }

      if (steps.length < 180) {
        steps.push({
          step: stepCount,
          line: stmt.line,
          paragraph: paraName,
          statement: summary,
          snapshot: { ...numVars },
        });
      }
    }
  };

  if (ast.paragraphs.length > 0) {
    const entry = ast.paragraphs[0];
    paragraphCounts[entry.name] = 1;
    execBlock(entry.name, entry.statements);
  }

  return {
    programId: ast.programId,
    haltedNormally,
    stepsExecuted: stepCount,
    displayLines,
    finalNumeric: numVars,
    finalStrings: strVars,
    steps,
    overflowTraps,
    paragraphCounts,
  };
}
