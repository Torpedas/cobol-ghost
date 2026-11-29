import type { CobolDataItem, CobolProgramAst, CobolStmt, LegacyHazard, TranspileResult } from './types';

function toCamelCase(cobolName: string): string {
  const parts = cobolName.toLowerCase().split('-').filter(Boolean);
  return parts
    .map((p, i) => (i === 0 ? p : p[0].toUpperCase() + p.slice(1)))
    .join('');
}

function exprToTs(expr: string, itemsMap: Map<string, CobolDataItem>): string {
  return expr
    .toUpperCase()
    .replace(/[A-Z][A-Z0-9-]*/g, (tok) => (itemsMap.has(tok) ? `state.${toCamelCase(tok)}` : tok));
}

function renderStmts(stmts: CobolStmt[], itemsMap: Map<string, CobolDataItem>, indent = '  '): string[] {
  const out: string[] = [];
  for (const s of stmts) {
    switch (s.type) {
      case 'DISPLAY': {
        const args = s.parts.map((p) => {
          if ((p.startsWith('"') && p.endsWith('"')) || (p.startsWith("'") && p.endsWith("'"))) {
            return p;
          }
          const up = p.toUpperCase();
          return itemsMap.has(up) ? `state.${toCamelCase(up)}` : JSON.stringify(p);
        });
        out.push(`${indent}logs.push(${args.join(' + ')});`);
        break;
      }
      case 'MOVE': {
        const dst = toCamelCase(s.to);
        const up = s.from.replace(/^['"]|['"]$/g, '').toUpperCase();
        const rhs = itemsMap.has(up) ? `state.${toCamelCase(up)}` : s.from;
        out.push(`${indent}state.${dst} = ${rhs};`);
        break;
      }
      case 'ADD': {
        const target = toCamelCase(s.givingVar ?? s.toVar);
        const base = toCamelCase(s.toVar);
        const val = exprToTs(s.value, itemsMap);
        const scale = itemsMap.get(s.givingVar ?? s.toVar)?.scale ?? 100;
        out.push(`${indent}state.${target} = fixedRound(state.${base} + ${val}, ${scale});`);
        break;
      }
      case 'SUBTRACT': {
        const target = toCamelCase(s.givingVar ?? s.fromVar);
        const base = toCamelCase(s.fromVar);
        const val = exprToTs(s.value, itemsMap);
        const scale = itemsMap.get(s.givingVar ?? s.fromVar)?.scale ?? 100;
        out.push(`${indent}state.${target} = fixedRound(state.${base} - ${val}, ${scale});`);
        break;
      }
      case 'MULTIPLY': {
        const target = toCamelCase(s.givingVar ?? s.byVar);
        const base = toCamelCase(s.byVar);
        const val = exprToTs(s.left, itemsMap);
        const scale = itemsMap.get(s.givingVar ?? s.byVar)?.scale ?? 100;
        out.push(`${indent}state.${target} = fixedRound(state.${base} * ${val}, ${scale});`);
        break;
      }
      case 'DIVIDE': {
        const target = toCamelCase(s.givingVar ?? s.targetVar);
        const base = toCamelCase(s.targetVar);
        const divisor = exprToTs(s.intoValue, itemsMap);
        const scale = itemsMap.get(s.givingVar ?? s.targetVar)?.scale ?? 100;
        out.push(`${indent}state.${target} = fixedRound(${divisor} === 0 ? 0 : state.${base} / ${divisor}, ${scale});`);
        break;
      }
      case 'COMPUTE': {
        const target = toCamelCase(s.targetVar);
        const scale = itemsMap.get(s.targetVar)?.scale ?? 100;
        const rhs = exprToTs(s.expr, itemsMap);
        const helper = s.rounded ? 'fixedRound' : 'fixedTrunc';
        out.push(`${indent}state.${target} = ${helper}(${rhs}, ${scale});`);
        break;
      }
      case 'IF': {
        const cond = exprToTs(
          s.condition
            .replace(/IS\s+GREATER\s+THAN/gi, '>')
            .replace(/IS\s+LESS\s+THAN/gi, '<')
            .replace(/IS\s+EQUAL\s+TO/gi, '===')
            .replace(/<>/g, '!==')
            .replace(/([^<>!])=([^=])/g, '$1 === $2'),
          itemsMap
        );
        out.push(`${indent}if (${cond}) {`);
        out.push(...renderStmts(s.thenBranch, itemsMap, indent + '  '));
        if (s.elseBranch.length > 0) {
          out.push(`${indent}} else {`);
          out.push(...renderStmts(s.elseBranch, itemsMap, indent + '  '));
        }
        out.push(`${indent}}`);
        break;
      }
      case 'PERFORM': {
        const fn = toCamelCase(s.targetParagraph);
        if (s.timesExpr) {
          const cnt = exprToTs(s.timesExpr, itemsMap);
          out.push(`${indent}for (let _i = 0; _i < ${cnt}; _i++) ${fn}();`);
        } else {
          out.push(`${indent}${fn}();`);
        }
        break;
      }
      case 'STOP_RUN':
        out.push(`${indent}return { state, logs };`);
        break;
    }
  }
  return out;
}

/**
 * Resurrects a parsed COBOL-85 AST into modern strictly-typed TypeScript
 * with explicit fixed-point decimal preservation + legacy hazard audit.
 */
export function transpileCobolToTypeScript(ast: CobolProgramAst): TranspileResult {
  const itemsMap = new Map(ast.dataItems.map((d) => [d.name, d]));
  const hazards: LegacyHazard[] = [];

  for (const item of ast.dataItems) {
    if (item.kind === 'NUMERIC' && item.intDigits <= 4) {
      hazards.push({
        id: `HAZ-TRUNC-${item.name}`,
        severity: 'CRITICAL',
        line: item.line,
        code: 'PIC_TRUNCATION_RISK',
        message: `${item.name} (${item.picRaw}) caps at ${(item.maxAbsScaled / item.scale).toFixed(item.decDigits)} before COBOL left-digit silent truncation! Widened cleanly in TypeScript.`,
      });
    }
    if (item.kind === 'NUMERIC' && item.decDigits > 0) {
      hazards.push({
        id: `HAZ-DEC-${item.name}`,
        severity: 'INFO',
        line: item.line,
        code: 'IMPLICIT_FIXED_POINT',
        message: `${item.name} uses implicit fixed-point (${item.picRaw}, scale=10^${item.decDigits}); guarded with fixedRound() in TypeScript.`,
      });
    }
  }

  // Detect unreferenced paragraphs & unrounded COMPUTE statements
  const calledSet = new Set(ast.callEdges.map((e) => e.to));
  ast.paragraphs.forEach((p, idx) => {
    if (idx > 0 && !calledSet.has(p.name)) {
      hazards.push({
        id: `HAZ-DEAD-${p.name}`,
        severity: 'WARNING',
        line: p.line,
        code: 'UNREFERENCED_PARAGRAPH',
        message: `Paragraph ${p.name} is never invoked via PERFORM (dead code or implicit fallthrough).`,
      });
    }
    for (const s of p.statements) {
      if (s.type === 'COMPUTE' && !s.rounded) {
        hazards.push({
          id: `HAZ-RND-${s.line}`,
          severity: 'WARNING',
          line: s.line,
          code: 'NO_ROUNDED_COMPUTE',
          message: `Line ${s.line}: COMPUTE ${s.targetVar} omits ROUNDED — COBOL truncates fractional tail instead of half-up rounding.`,
        });
      }
    }
  });

  const fnName = `run${toCamelCase(ast.programId).replace(/^[a-z]/, (c) => c.toUpperCase())}`;
  const stateFields = ast.dataItems
    .map((d) => `  ${toCamelCase(d.name)}: ${d.kind === 'NUMERIC' ? 'number' : 'string'}; // ${d.picRaw}`)
    .join('\n');
  const initialState = ast.dataItems
    .map(
      (d) =>
        `    ${toCamelCase(d.name)}: ${d.kind === 'NUMERIC' ? d.initialNum : JSON.stringify(d.initialStr)},`
    )
    .join('\n');

  const helperFns = ast.paragraphs
    .map((p) => {
      const pName = toCamelCase(p.name);
      const body = renderStmts(p.statements, itemsMap, '    ').join('\n');
      return `  function ${pName}() {\n${body}\n  }`;
    })
    .join('\n\n');

  const entryCall = ast.paragraphs[0] ? `  ${toCamelCase(ast.paragraphs[0].name)}();` : '';

  const typescriptCode = `// Resurrected from COBOL-85 Program: ${ast.programId} via COBOLGhost (Kiroween 2026)
export interface ${ast.programId.replace(/[^A-Z0-9]/gi, '')}State {
${stateFields}
}

const fixedRound = (v: number, scale = 100) => Math.round(v * scale) / scale;
const fixedTrunc = (v: number, scale = 100) => Math.trunc(v * scale) / scale;

export function ${fnName}(overrides: Partial<${ast.programId.replace(/[^A-Z0-9]/gi, '')}State> = {}) {
  const logs: string[] = [];
  const state = {
${initialState}
    ...overrides,
  };

${helperFns}

${entryCall}
  return { state, logs };
}
`;

  const crit = hazards.filter((h) => h.severity === 'CRITICAL').length;
  const warn = hazards.filter((h) => h.severity === 'WARNING').length;
  const healthScore = Math.max(15, 100 - crit * 24 - warn * 12);

  return { typescriptCode, hazards, healthScore };
}
