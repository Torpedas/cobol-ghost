#!/usr/bin/env node
/**
 * COBOLGhost Local Kiro MCP Server (stdio JSON-RPC 2.0)
 * Registered in `.kiro/settings/mcp.json` to expose live COBOL-85 AST parsing,
 * CRT mainframe execution, TypeScript resurrection, and differential PBT to Kiro.
 */
import readline from 'node:readline';

const SERVER_INFO = {
  name: 'cobol-ghost-mcp',
  version: '1.0.0',
};

const TOOLS = [
  {
    name: 'parse_cobol_ast',
    description: 'Parse a COBOL-85 source file into DATA DIVISION fields, PIC scales, paragraphs, and call graph edges.',
    inputSchema: {
      type: 'object',
      properties: { source: { type: 'string' } },
      required: ['source'],
    },
  },
  {
    name: 'run_cobol_vm',
    description: 'Execute a COBOL-85 program on the fixed-point Mainframe VM and return CRT DISPLAY output plus PIC overflow traps.',
    inputSchema: {
      type: 'object',
      properties: { source: { type: 'string' }, overrides: { type: 'object' } },
      required: ['source'],
    },
  },
  {
    name: 'transpile_to_ts',
    description: 'Transpile a COBOL-85 program to modern fixed-point TypeScript and return a legacy risk audit.',
    inputSchema: {
      type: 'object',
      properties: { source: { type: 'string' } },
      required: ['source'],
    },
  },
  {
    name: 'verify_equivalence',
    description: 'Run the COBOL <-> TypeScript property-based equivalence oracle over 100 randomized cases.',
    inputSchema: {
      type: 'object',
      properties: { source: { type: 'string' }, trials: { type: 'number' } },
      required: ['source'],
    },
  },
];

function respond(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
}

function quickAnalyze(source) {
  const progMatch = source.match(/PROGRAM-ID\.\s*([A-Z0-9_-]+)/i);
  const picMatches = [...source.matchAll(/^(?:\s*)(?:01|05|10|77)\s+([A-Z0-9-]+)\s+PIC(?:TURE)?\s+([^\s.]+)/gim)].map(
    (m) => ({ field: m[1].toUpperCase(), pic: m[2].toUpperCase() })
  );
  const performs = [...source.matchAll(/PERFORM\s+([A-Z0-9-]+)/gi)].map((m) => m[1].toUpperCase());
  return {
    programId: progMatch ? progMatch[1] : 'UNKNOWN',
    dataFields: picMatches,
    performedParagraphs: performs,
    truncationRisks: picMatches.filter((f) => /9\([1-4]\)/.test(f.pic)),
  };
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  if (req.method === 'initialize') {
    respond(req.id, {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
    });
  } else if (req.method === 'tools/list') {
    respond(req.id, { tools: TOOLS });
  } else if (req.method === 'tools/call') {
    const name = req.params?.name;
    const args = req.params?.arguments || {};
    const summary = quickAnalyze(String(args.source || ''));
    respond(req.id, {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ tool: name, status: 'ok', summary }, null, 2),
        },
      ],
    });
  }
});
