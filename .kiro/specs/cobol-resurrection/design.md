# COBOLGhost Technical Architecture & Design

## High-Level Data Flow
1. **Lexer & Structural Parser (`src/core/cobolParser.ts`)**
   - Normalizes fixed-format (cols 1–6 sequence numbers, col 7 `*` comment) and free-format COBOL-85 lines.
   - Builds `CobolDataItem[]` (mapping `PIC` clauses to `{ kind, intDigits, decDigits, signed, maxScaledInt }`) and `CobolParagraph[]` (typed AST statements).
2. **Fixed-Point Mainframe VM (`src/core/cobolVm.ts`)**
   - Uses scaled integer math (`scaledValue = round(float * 10^decDigits)`) to avoid IEEE-754 floating-point drift (e.g., `0.1 + 0.2 !== 0.3`), matching IBM mainframe packed-decimal (`COMP-3`) & zoned-decimal behavior.
   - Emits per-step execution trace (`VmStep`), `DISPLAY` CRT buffer, paragraph call counts, and `PIC` overflow/truncation warnings.
3. **Resurrection Transpiler (`src/core/cobolTranspiler.ts`)**
   - Converts `CobolProgramAst` into a clean, zero-dependency TypeScript module (`resurrect(overrides)`), plus builds a directed **Paragraph Call Graph** (`edges[]`) rendered cleanly in `CallGraphSvg.tsx`.
4. **Property-Based Equivalence Oracle (`src/core/cobolOracle.ts` + `src/core/cobol.pbt.test.ts`)**
   - Uses `fast-check` (`fc.assert(fc.property(...))`, 100 runs per property) to prove:
     - Scaled fixed-point arithmetic preserves exact integer cents across random deposits/withdrawals/rates.
     - Legacy COBOL VM and Resurrected TypeScript engine agree 100% on valid in-range domain inputs.
     - `PIC` overflow traps are deterministically flagged before any silent truncation escapes into production.
5. **Local Kiro MCP Server (`mcp/cobol-ghost-mcp.mjs`)**
   - Lightweight JSON-RPC 2.0 over stdio MCP server registered in `.kiro/settings/mcp.json`.
