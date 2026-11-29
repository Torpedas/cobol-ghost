# Project Structure Steering

- `.kiro/` — Specs (`specs/cobol-resurrection/`), steering docs (`steering/`), automation hooks (`hooks/`), custom agent (`agents/`), and MCP config (`settings/mcp.json`).
- `src/core/` — Pure framework-free COBOL-85 parser, fixed-point VM, TypeScript transpiler, differential oracle, and `fast-check` PBT tests.
- `src/components/` — Reusable visualizers (`CallGraphSvg.tsx`).
- `mcp/` — Local Node stdio MCP server (`cobol-ghost-mcp.mjs`) exposing COBOL analysis tools directly to Kiro.
- `scripts/` — Headless preview capture and 1080p demo video builder.
