# Implementation Plan & Task Graph

- [x] **T1 · Initialize Kiro steering, hooks, agent & MCP skeleton**
  - Create `.kiro/steering/{product,tech,structure}.md`, `.kiro/hooks/*.json`, `.kiro/agents/mainframe-archaeologist.json`, `.kiro/settings/mcp.json`.
- [x] **T2 · Build COBOL-85 Parser (`src/core/cobolParser.ts`)**
  - Parse `DATA DIVISION` (`PIC` widths, `V99` fixed-point scales, initial `VALUE`) and `PROCEDURE DIVISION` nested `IF/ELSE/END-IF` and `PERFORM ... VARYING`.
- [x] **T3 · Build Fixed-Point Mainframe Execution VM (`src/core/cobolVm.ts`)**
  - Execute parsed COBOL AST with scaled integer arithmetic, CRT `DISPLAY` output, call edge telemetry, and `PIC_OVERFLOW_TRAP` detection.
- [x] **T4 · Build COBOL-to-TypeScript Transpiler & Legacy Hazard Auditor (`src/core/cobolTranspiler.ts`)**
  - Generate runnable TypeScript code, static risk audit findings, and AST paragraph call graph.
- [x] **T5 · Build Property-Based Equivalence Oracle & `fast-check` PBT Suite (`src/core/cobol.pbt.test.ts`)**
  - Implement differential equivalence oracle + 100-run `fast-check` properties verifying zero rounding drift and 100% COBOL↔TS parity.
- [x] **T6 · Build Local Stdio MCP Server (`mcp/cobol-ghost-mcp.mjs`)**
  - Expose `parse_cobol_ast`, `run_cobol_vm`, `transpile_to_ts`, and `verify_equivalence` over MCP JSON-RPC.
- [x] **T7 · Build Retro-Modern Resurrection UI & CRT Console (`src/App.tsx`, `src/components/CallGraphSvg.tsx`)**
  - Deliver live editable CRT terminal, AST Call Graph SVG, TypeScript Transpiler diff, Equivalence Oracle runner, and `.kiro` Architecture inspector.
