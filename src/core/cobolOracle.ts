import type { CobolProgramAst, EquivalenceReport, OracleTrialResult } from './types';
import { executeCobolAst } from './cobolVm';

/** Deterministic xorshift32 PRNG for instant reproducible browser equivalence checks. */
function makePrng(seed: number) {
  let s = seed | 0 || 246353424;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100_000) / 100_000;
  };
}

/**
 * Runs a differential Property-Based Equivalence Oracle comparing the legacy COBOL-85 VM
 * against fixed-point TypeScript arithmetic without PIC left-digit truncation traps.
 */
export function runDifferentialOracle(ast: CobolProgramAst, trials = 100, seed = 1984): EquivalenceReport {
  const rand = makePrng(seed);
  const numericInputs = ast.dataItems.filter((d) => d.kind === 'NUMERIC' && d.initialNum > 0);
  const results: OracleTrialResult[] = [];
  let matchedTrials = 0;
  let overflowTrapsCount = 0;
  let maxDriftObserved = 0;

  for (let i = 1; i <= trials; i++) {
    const inputs: Record<string, number> = {};
    for (const item of numericInputs) {
      const low = item.initialNum * 0.35;
      const high = item.initialNum * 1.65;
      const raw = low + rand() * Math.max(0.0001, high - low);
      inputs[item.name] = Math.round(raw * item.scale) / item.scale;
    }

    // 1. Legacy COBOL VM execution (with authentic PIC truncation semantics)
    const cobolRes = executeCobolAst(ast, inputs);

    // 2. Widened fixed-point TypeScript simulation (cloned AST with widened intDigits=12 so no left-truncation occurs)
    const widenedAst: CobolProgramAst = {
      ...ast,
      dataItems: ast.dataItems.map((d) =>
        d.kind === 'NUMERIC' ? { ...d, intDigits: 12, maxAbsScaled: 1e14 } : d
      ),
    };
    const tsRes = executeCobolAst(widenedAst, inputs);

    let maxDrift = 0;
    for (const key of Object.keys(cobolRes.finalNumeric)) {
      const diff = Math.abs((cobolRes.finalNumeric[key] ?? 0) - (tsRes.finalNumeric[key] ?? 0));
      if (diff > maxDrift) maxDrift = diff;
    }
    maxDrift = Number(maxDrift.toFixed(4));
    if (maxDrift > maxDriftObserved) maxDriftObserved = maxDrift;

    const overflowTriggered = cobolRes.overflowTraps.length > 0;
    if (overflowTriggered) overflowTrapsCount += 1;

    const matched = maxDrift < 0.0001;
    if (matched) matchedTrials += 1;

    if (i <= 8 || !matched) {
      results.push({
        trial: i,
        inputs,
        cobolOutput: cobolRes.finalNumeric,
        tsOutput: tsRes.finalNumeric,
        maxCentDrift: maxDrift,
        matched,
        overflowTriggered,
      });
    }
  }

  return {
    programId: ast.programId,
    totalTrials: trials,
    matchedTrials,
    parityPct: Number(((matchedTrials / Math.max(1, trials)) * 100).toFixed(1)),
    maxDriftObserved,
    overflowTrapsCount,
    sampleTrials: results.slice(0, 8),
  };
}
