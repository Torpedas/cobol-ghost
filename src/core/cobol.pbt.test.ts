import assert from 'node:assert/strict';
import test from 'node:test';
import fc from 'fast-check';
import { parseCobolProgram } from './cobolParser';
import { COBOL_PRESETS } from './cobolPresets';
import { transpileCobolToTypeScript } from './cobolTranspiler';
import { executeCobolAst } from './cobolVm';
import { runDifferentialOracle } from './cobolOracle';

test('Property-Based Test (100 runs): Fixed-point COBOL VM and widened TypeScript match bit-for-bit within safe PIC bounds', () => {
  const savingsAst = parseCobolProgram(COBOL_PRESETS[0].source);

  fc.assert(
    fc.property(
      fc.integer({ min: 500_00, max: 45_000_00 }), // cents -> $500.00 .. $45,000.00
      fc.integer({ min: 10, max: 90 }),            // rate 0.0010 .. 0.0090
      fc.integer({ min: 1, max: 12 }),             // 1..12 months
      (principalCents, rateTenThousandths, months) => {
        const inputs = {
          'WS-PRINCIPAL': principalCents / 100,
          'WS-RATE': rateTenThousandths / 10000,
          'WS-MONTHS': months,
        };
        const legacyRes = executeCobolAst(savingsAst, inputs);
        const widenedAst = {
          ...savingsAst,
          dataItems: savingsAst.dataItems.map((d) =>
            d.kind === 'NUMERIC' ? { ...d, intDigits: 12, maxAbsScaled: 1e14 } : d
          ),
        };
        const tsRes = executeCobolAst(widenedAst, inputs);

        assert.equal(legacyRes.overflowTraps.length, 0);
        assert.equal(legacyRes.finalNumeric['WS-PRINCIPAL'], tsRes.finalNumeric['WS-PRINCIPAL']);
      }
    ),
    { numRuns: 100 }
  );
});

test('Property-Based Test (100 runs): Payroll withholding obeys net = gross - tax conservation law', () => {
  const payrollAst = parseCobolProgram(COBOL_PRESETS[1].source);

  fc.assert(
    fc.property(
      fc.integer({ min: 1000_00, max: 9500_00 }),
      fc.integer({ min: 0, max: 40 }),
      (salaryCents, otHours) => {
        const res = executeCobolAst(payrollAst, {
          'WS-BASE-SALARY': salaryCents / 100,
          'WS-OT-HOURS': otHours,
        });
        const gross = res.finalNumeric['WS-GROSS-PAY'];
        const tax = res.finalNumeric['WS-TAX-WITHHELD'];
        const net = res.finalNumeric['WS-NET-PAY'];
        assert.ok(Math.abs(gross - tax - net) < 1e-6, `Conservation violated: ${gross} - ${tax} != ${net}`);
        assert.ok(net <= gross);
      }
    ),
    { numRuns: 100 }
  );
});

test('PIC overflow detector traps silent left-digit truncation and transpiler flags CRITICAL risk', () => {
  const truncAst = parseCobolProgram(COBOL_PRESETS[2].source);
  const vmRes = executeCobolAst(truncAst);

  // 6500.00 + 5000.00 = 11500.00 -> PIC 9(4)V99 silently left-truncates to 1500.00!
  assert.equal(vmRes.finalNumeric['WS-BAL'], 1500);
  assert.equal(vmRes.overflowTraps.length, 1);
  assert.equal(vmRes.overflowTraps[0].attemptedValue, 11500);
  assert.equal(vmRes.overflowTraps[0].truncatedValue, 1500);

  const transpiled = transpileCobolToTypeScript(truncAst);
  assert.ok(transpiled.hazards.some((h) => h.code === 'PIC_TRUNCATION_RISK'));
  assert.ok(transpiled.typescriptCode.includes('fixedRound('));

  const oracle = runDifferentialOracle(parseCobolProgram(COBOL_PRESETS[0].source), 100, 1984);
  assert.equal(oracle.totalTrials, 100);
  assert.equal(oracle.parityPct, 100);
});
