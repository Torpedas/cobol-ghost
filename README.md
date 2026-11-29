# COBOLGhost — Resurrecting 1980s COBOL-85 Mainframes with Live CRT Execution, TypeScript Transpilation & Property-Based Proofs

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Kiroween 2026: Resurrection](https://img.shields.io/badge/Kiroween_2026-Resurrection-f59e0b.svg)](#)
[![Built with Kiro: Specs + Hooks + MCP + PBT](https://img.shields.io/badge/.kiro-Specs_%7C_Hooks_%7C_MCP_%7C_PBT-22d3ee.svg)](#how-kiro-powered-this-build)

**COBOLGhost** resurrects 1970s–1980s **COBOL-85** financial batch programs into provably equivalent modern **TypeScript** — pairing an authentic **IBM 3270 Amber/Green CRT Execution VM**, **AST Call Graph Spectrogram**, **Fixed-Point TypeScript Transpiler**, **`fast-check` 100-Run Property-Based Equivalence Oracle**, and a **local Kiro MCP Server**.

- **Live Web App (GitHub Pages):** https://torpedas.github.io/cobol-ghost/
- **License:** MIT ([`LICENSE`](./LICENSE))
- **Tracked `.kiro/` Workspace:** [`/.kiro`](./.kiro) (Specs, Steering, `v1` Hooks, Custom Agent & MCP Server Config)

---

## Why Resurrect COBOL Now?

Over **220 billion lines** of legacy COBOL still power banking ledgers, municipal payroll, and insurance settlements. Manual rewrites routinely fail because:
1. COBOL `PIC 9(n)V99` fields store implicit fixed-point decimals, whereas naive JavaScript/TypeScript floats suffer IEEE-754 cent drift (`0.1 + 0.2 !== 0.3`).
2. Tight `PIC 9(4)V99` fields silently truncate left digits on overflow (`$6,500 + $5,000 = $11,500` becomes **`$1,500.00`** on a mainframe!).

**COBOLGhost** executes both the legacy COBOL semantics and the resurrected TypeScript output side-by-side — catching silent truncation ghosts (`PIC-OVERFLOW-TRAP`) and proving `100.0%` bit-exact cent parity across 100+ randomized `fast-check` property trials.

---

## Screenshots

| 3270 CRT Console & Call Graph | Fixed-Point TS Resurrection & Audit |
| --- | --- |
| ![CRT Console](./docs/cobol-crt.png) | ![TS Transpiler](./docs/cobol-transpile.png) |

| 100-Run `fast-check` Differential Oracle | Tracked `.kiro/` Specs, Hooks & MCP |
| --- | --- |
| ![Equivalence Oracle](./docs/cobol-oracle.png) | ![Kiro Workspace](./docs/cobol-kiro.png) |

---

## How Kiro Powered This Build

All Kiro artifacts are tracked cleanly at [`/.kiro`](./.kiro) (never ignored in `.gitignore`):

- **Spec-Driven Development ([`.kiro/specs/cobol-resurrection/`](./.kiro/specs/cobol-resurrection/)):** `requirements.md` (5 EARS-notation specs `FR-1..FR-5`), `design.md` (fixed-point scaled-integer VM architecture), and `tasks.md` (`T1..T7`).
- **Steering Docs ([`.kiro/steering/`](./.kiro/steering/)):** `product.md`, `tech.md` (banning raw IEEE-754 money math & requiring `fast-check` PBT), and `structure.md`.
- **Agent Hooks ([`.kiro/hooks/`](./.kiro/hooks/)):**
  - `verify-on-save.json` (`PostFileSave` matching `src/core/.*\.ts$` → runs `npm run test:types && npm run test:pbt`).
  - `spec-pbt-guard.json` (`PostFileSave` matching `\.kiro/specs/.*\.md$` → keeps EARS specs synced with `fast-check` properties).
- **Local Kiro MCP Server ([`.kiro/settings/mcp.json`](./.kiro/settings/mcp.json) + [`mcp/cobol-ghost-mcp.mjs`](./mcp/cobol-ghost-mcp.mjs)):** Exposes `parse_cobol_ast`, `run_cobol_vm`, `transpile_to_ts`, and `verify_equivalence` over JSON-RPC stdio, wired to our custom agent [`mainframe-archaeologist.json`](./.kiro/agents/mainframe-archaeologist.json).
- **Property-Based Testing (`fast-check`):** [`src/core/cobol.pbt.test.ts`](./src/core/cobol.pbt.test.ts) runs 100 randomized fuzz cases proving fixed-point COBOL↔TypeScript parity and payroll `gross - tax === net` conservation.

---

## Quick Start & Verification

```bash
git clone https://github.com/Torpedas/cobol-ghost.git
cd cobol-ghost
npm install
npm run verify   # tsc --noEmit + 100-run fast-check PBT suite + Vite production build
npm run dev      # Opens http://localhost:5173
```

Test the local Kiro MCP server directly:
```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | node mcp/cobol-ghost-mcp.mjs
```

---

## License

MIT License — see [`LICENSE`](./LICENSE).
