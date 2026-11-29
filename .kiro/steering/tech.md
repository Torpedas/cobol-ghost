# Technical Steering & Code Standards

- **Zero Floating-Point Money Math:** All COBOL `PIC 9(n)V99` computations inside `src/core/` MUST use scaled integer arithmetic (`Math.round(val * 10**scale)`) rather than raw IEEE-754 floats.
- **Strict TypeScript:** `tsc --noEmit` must pass with zero errors under `"strict": true`.
- **Property-Based Testing Policy:** Every parser, VM arithmetic rule, and transpiler invariant must have a corresponding `fast-check` property in `src/core/cobol.pbt.test.ts` running at least 100 randomized cases per verification gate.
- **Repository Hygiene:** NEVER add `.kiro/` or its subdirectories to `.gitignore`.
