# COBOLGhost Requirements Specification (EARS Notation)

> **Kiroween 2026 Category:** Resurrection  
> **Spec Workflow:** Kiro Spec-Driven Development (`requirements.md` → `design.md` → `tasks.md`)

## 1. Problem Statement
Over 220 billion lines of 1970s–1980s COBOL still run global banking ledgers, insurance claims, and municipal payroll batch jobs. Modernization teams fail when rewriting COBOL by hand because hidden `PIC 9(n)V99` fixed-point scaling, implicit left-digit truncation, and `PERFORM` paragraph call hierarchies silently alter financial cents.

## 2. Functional Requirements (EARS Format)

### FR-1: COBOL-85 AST Parsing & Data Division Extraction
- **WHEN** a user provides a COBOL-85 source program, **THE SYSTEM SHALL** tokenize and parse `IDENTIFICATION DIVISION`, `DATA DIVISION` (`WORKING-STORAGE SECTION` `01`/`05`/`77` fields with `PIC` specs and `VALUE` literals), and `PROCEDURE DIVISION` paragraphs into a structured typed AST (`CobolProgramAst`).
- **WHEN** parsing `PIC` clauses (e.g., `PIC 9(6)V99`, `PIC S9(5)V99`, `PIC X(24)`), **THE SYSTEM SHALL** compute exact integer digits, decimal scale (`V99` → `100`), signedness, and maximum storable value before overflow/truncation occurs.

### FR-2: Deterministic CRT Mainframe Execution VM
- **WHEN** the user executes a parsed COBOL program with optional runtime overrides, **THE SYSTEM SHALL** execute `MOVE`, `ADD`, `SUBTRACT`, `MULTIPLY`, `DIVIDE`, `COMPUTE`, `IF/ELSE/END-IF`, `PERFORM <para>`, `PERFORM ... VARYING ... UNTIL`, `DISPLAY`, and `STOP RUN` deterministically step-by-step and emit authentic IBM-3270 / VT100 CRT console lines plus variable mutation trace snapshots.
- **IF** an arithmetic result exceeds the target variable's `PIC` integer digit capacity, **THE SYSTEM SHALL** record a `PIC_OVERFLOW_TRAP` diagnostic rather than silently ignoring the mainframe behavior.

### FR-3: COBOL-to-TypeScript Resurrection Transpiler & Risk Auditor
- **WHEN** compiling a COBOL AST into modern TypeScript, **THE SYSTEM SHALL** emit idiomatic, strictly typed TypeScript using scaled integer/fixed-point arithmetic (`roundToScale` / explicit precision guards) and preserve paragraph call semantics as pure async/sync helper functions.
- **THE SYSTEM SHALL** classify legacy hazards (`TRUNCATION_RISK`, `IMPLICIT_FIXED_POINT`, `DEAD_PARAGRAPH`, `GOTO_FALLTHROUGH`, `UNBOUNDED_LOOP`) with exact line/paragraph provenance.

### FR-4: Differential Property-Based Equivalence Oracle (`fast-check`)
- **WHEN** the Equivalence Oracle runs against any numeric COBOL-85 financial program, **THE SYSTEM SHALL** evaluate both the COBOL Execution VM and the resurrected TypeScript engine across 100+ property-based randomized/edge inputs (`fast-check` in Node tests + seeded browser oracle) and report **bit-exact parity percentage**, mean cent delta (`0.00`), and any counterexamples.

### FR-5: Kiro MCP Server Exposure
- **WHEN** connected via `.kiro/settings/mcp.json`, **THE SYSTEM SHALL** expose local stdio MCP tools (`parse_cobol_ast`, `run_cobol_vm`, `transpile_to_typescript`, `verify_equivalence`) returning structured JSON results.
