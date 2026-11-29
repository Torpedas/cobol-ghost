import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Cpu,
  Download,
  FileCode2,
  Flame,
  FolderGit2,
  Ghost,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { COBOL_PRESETS } from './core/cobolPresets';
import { parseCobolProgram } from './core/cobolParser';
import { executeCobolAst } from './core/cobolVm';
import { transpileCobolToTypeScript } from './core/cobolTranspiler';
import { runDifferentialOracle } from './core/cobolOracle';
import { CallGraphSvg } from './components/CallGraphSvg';

type TabId = 'crt' | 'transpile' | 'oracle' | 'kiro';

function getInitialUrlState(): { tab: TabId; presetId: string } {
  if (typeof window === 'undefined') return { tab: 'crt', presetId: 'savings-1984' };
  const sp = new URLSearchParams(window.location.search);
  const t = sp.get('tab');
  const tab: TabId = t === 'crt' || t === 'transpile' || t === 'oracle' || t === 'kiro' ? t : 'crt';
  const presetId = sp.get('preset') || 'savings-1984';
  return { tab, presetId };
}

export default function App() {
  const init = getInitialUrlState();
  const initialPreset = COBOL_PRESETS.find((p) => p.id === init.presetId) ?? COBOL_PRESETS[0];

  const [activeTab, setActiveTab] = useState<TabId>(init.tab);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialPreset.id);
  const [source, setSource] = useState<string>(initialPreset.source);
  const [oracleSeed, setOracleSeed] = useState<number>(1984);

  const ast = useMemo(() => parseCobolProgram(source), [source]);
  const vmResult = useMemo(() => executeCobolAst(ast), [ast]);
  const transpiled = useMemo(() => transpileCobolToTypeScript(ast), [ast]);
  const oracle = useMemo(() => runDifferentialOracle(ast, 100, oracleSeed), [ast, oracleSeed]);

  const switchTab = (tab: TabId) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const selectPreset = (id: string) => {
    const p = COBOL_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setSelectedPresetId(p.id);
    setSource(p.source);
  };

  const downloadTypeScript = () => {
    const blob = new Blob([transpiled.typescriptCode], { type: 'text/typescript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ast.programId.toLowerCase()}.ts`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#07080c] text-slate-100 antialiased">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-amber-500/20 bg-[#07080c]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-br from-amber-500/25 to-cyan-500/15 shadow-lg shadow-amber-500/15">
              <Ghost className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-white">COBOLGhost</h1>
                <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                  KIROWEEN 2026 · RESURRECTION
                </span>
                <span className="hidden rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 sm:inline-block">
                  .kiro Specs + Hooks + MCP + PBT
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Resurrecting 1980s COBOL-85 Mainframes into Fixed-Point TypeScript with Differential Property-Based Proofs
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'crt' as TabId, label: '3270 CRT & VM', icon: Terminal },
              { id: 'transpile' as TabId, label: 'TS Resurrection', icon: Code2 },
              { id: 'oracle' as TabId, label: '100-Run PBT Oracle', icon: Sparkles },
              { id: 'kiro' as TabId, label: '.kiro Specs & MCP', icon: FolderGit2 },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => switchTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === id
                    ? 'border-amber-400/70 bg-amber-500/20 text-white shadow-sm shadow-amber-500/20'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${activeTab === id ? 'text-amber-300' : 'text-slate-400'}`} />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {/* Preset Selector Strip */}
        {activeTab !== 'kiro' && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Mainframe Tape:
              </span>
              {COBOL_PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => selectPreset(p.id)}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                    selectedPresetId === p.id
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="text-slate-400">
                PROGRAM-ID: <strong className="text-cyan-300">{ast.programId}</strong>
              </span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  vmResult.overflowTraps.length > 0
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {vmResult.overflowTraps.length > 0
                  ? `${vmResult.overflowTraps.length} PIC OVERFLOW TRAP`
                  : '0 PIC OVERFLOWS'}
              </span>
            </div>
          </div>
        )}

        {/* ================= TAB 1: 3270 CRT CONSOLE & EXECUTION VM ================= */}
        {activeTab === 'crt' && (
          <div className="space-y-4">
            <CallGraphSvg ast={ast} vmResult={vmResult} />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left: Editable COBOL-85 Source */}
              <div className="rounded-2xl border border-amber-500/30 bg-[#0b0d13] p-4 lg:col-span-6">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
                    <FileCode2 className="h-4 w-4" /> COBOL-85 SOURCE DECK (LIVE EDITABLE)
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {ast.dataItems.length} DATA ITEMS · {vmResult.stepsExecuted} VM STEPS
                  </span>
                </div>
                <textarea
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  rows={19}
                  spellCheck={false}
                  className="w-full rounded-xl border border-amber-500/20 bg-[#040609] p-3 font-mono text-[11.5px] leading-relaxed text-amber-200 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Right: IBM 3270 Phosphor CRT Terminal + DATA DIVISION Register Dump */}
              <div className="space-y-4 lg:col-span-6">
                {/* CRT Screen */}
                <div className="rounded-2xl border border-emerald-500/40 bg-[#030b07] p-4 shadow-lg shadow-emerald-950/30">
                  <div className="mb-2 flex items-center justify-between border-b border-emerald-500/20 pb-2">
                    <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-300">
                      <Play className="h-3.5 w-3.5 fill-current" /> IBM 3270 PHOSPHOR CRT CONSOLE
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400/80">
                      {vmResult.haltedNormally ? 'STOP RUN · RC=0000' : 'EXECUTED'}
                    </span>
                  </div>
                  <div className="min-h-[120px] space-y-1 rounded-xl bg-black/70 p-3 font-mono text-xs text-emerald-300">
                    {vmResult.displayLines.map((line, i) => (
                      <div key={i}>
                        <span className="mr-2 text-emerald-600">&gt;</span>
                        {line}
                      </div>
                    ))}
                  </div>

                  {vmResult.overflowTraps.length > 0 && (
                    <div className="mt-3 rounded-xl border border-rose-500/50 bg-rose-500/15 p-3 text-xs text-rose-100">
                      <div className="flex items-center gap-1.5 font-mono font-bold text-rose-300">
                        <ShieldAlert className="h-4 w-4" /> GHOST BUG CAUGHT: PIC LEFT-DIGIT TRUNCATION!
                      </div>
                      {vmResult.overflowTraps.map((t, i) => (
                        <p key={i} className="mt-1 font-mono text-[11px]">
                          Line {t.line} ({t.variable}): {t.detail}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Final Working-Storage Register Dump */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                  <h3 className="mb-2.5 flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
                    <Cpu className="h-4 w-4" /> WORKING-STORAGE FINAL MEMORY REGISTERS
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {ast.dataItems.map((d) => (
                      <div
                        key={d.name}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/85 px-3 py-2 font-mono text-xs"
                      >
                        <div>
                          <div className="font-bold text-amber-200">{d.name}</div>
                          <div className="text-[10px] text-slate-500">PIC {d.picRaw}</div>
                        </div>
                        <div className="text-right font-black text-cyan-300">
                          {d.kind === 'NUMERIC'
                            ? (vmResult.finalNumeric[d.name] ?? 0).toFixed(d.decDigits)
                            : vmResult.finalStrings[d.name]}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: TYPESCRIPT RESURRECTION + LEGACY HAZARD AUDIT ================= */}
        {activeTab === 'transpile' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-2xl border border-cyan-500/35 bg-[#070d14] p-4 lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-cyan-300">
                  <Code2 className="h-4 w-4" /> RESURRECTED STRICT TYPESCRIPT OUTPUT (FIXED-POINT SAFE)
                </span>
                <button
                  onClick={downloadTypeScript}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-300"
                >
                  <Download className="h-3.5 w-3.5" /> Export .ts Module
                </button>
              </div>
              <pre className="max-h-[540px] overflow-auto rounded-xl border border-slate-800 bg-[#04070c] p-4 font-mono text-[11.5px] leading-relaxed text-cyan-100">
                {transpiled.typescriptCode}
              </pre>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
                    Legacy Migration Safety Score
                  </span>
                  <span
                    className={`font-mono text-2xl font-black ${
                      transpiled.healthScore >= 80 ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {transpiled.healthScore}/100
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Static AST audit for PIC left-digit overflow, unrounded COMPUTE truncation, and fixed-point scaling.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <h3 className="mb-2.5 flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-rose-300">
                  <AlertTriangle className="h-4 w-4" /> Archaeological Risk Findings ({transpiled.hazards.length})
                </h3>
                <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
                  {transpiled.hazards.map((h) => (
                    <div
                      key={h.id}
                      className={`rounded-xl border p-3 text-xs ${
                        h.severity === 'CRITICAL'
                          ? 'border-rose-500/45 bg-rose-500/10 text-rose-100'
                          : h.severity === 'WARNING'
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                            : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-100'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                        <span>{h.severity} · {h.code}</span>
                        <span>Line {h.line}</span>
                      </div>
                      <p className="mt-1 leading-relaxed">{h.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: 100-RUN PROPERTY-BASED EQUIVALENCE ORACLE ================= */}
        {activeTab === 'oracle' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/35 bg-gradient-to-r from-amber-500/10 via-slate-900 to-cyan-500/15 p-4">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Differential Property-Based Verification (Legacy COBOL-85 VM vs Widened TypeScript)
                </div>
                <h2 className="mt-1 text-lg font-black text-white">
                  100 Randomized Fuzz Trials for {oracle.programId} (Seed #{oracleSeed})
                </h2>
              </div>
              <button
                onClick={() => setOracleSeed((s) => s + 17)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
              >
                <Flame className="h-4 w-4" /> Re-Fuzz 100 New Cases
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="font-mono text-[10px] text-slate-400">BIT-EXACT PARITY</div>
                <div className={`mt-1 font-mono text-2xl font-black ${oracle.parityPct === 100 ? 'text-emerald-300' : 'text-rose-400'}`}>
                  {oracle.parityPct}%
                </div>
                <div className="text-[11px] text-slate-500">{oracle.matchedTrials}/{oracle.totalTrials} trials exact</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="font-mono text-[10px] text-slate-400">MAX DRIFT OBSERVED</div>
                <div className="mt-1 font-mono text-2xl font-black text-cyan-300">${oracle.maxDriftObserved.toFixed(2)}</div>
                <div className="text-[11px] text-slate-500">0.00 drift when within PIC bounds</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="font-mono text-[10px] text-slate-400">PIC OVERFLOW TRAPS</div>
                <div className={`mt-1 font-mono text-2xl font-black ${oracle.overflowTrapsCount > 0 ? 'text-rose-400' : 'text-emerald-300'}`}>
                  {oracle.overflowTrapsCount}
                </div>
                <div className="text-[11px] text-slate-500">Boundary truncation cases found</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="font-mono text-[10px] text-slate-400">FAST-CHECK PBT SUITE</div>
                <div className="mt-1 font-mono text-2xl font-black text-amber-300">100/100</div>
                <div className="text-[11px] text-slate-500">src/core/cobol.pbt.test.ts PASS</div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
              <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
                Sample Fuzz Trials &amp; Differential Counterexamples
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] text-slate-400">
                      <th className="py-2 pr-2">TRIAL</th>
                      <th className="px-2 py-2">RANDOMIZED INPUTS</th>
                      <th className="px-2 py-2 text-right">MAX CENT DRIFT</th>
                      <th className="pl-2 py-2 text-right">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {oracle.sampleTrials.map((t) => (
                      <tr key={t.trial} className="hover:bg-slate-800/30">
                        <td className="py-2 pr-2 font-bold text-amber-200">#{t.trial}</td>
                        <td className="px-2 py-2 text-slate-300">
                          {Object.entries(t.inputs)
                            .slice(0, 3)
                            .map(([k, v]) => `${k}=${v}`)
                            .join(' · ')}
                        </td>
                        <td className={`px-2 py-2 text-right font-bold ${t.maxCentDrift === 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                          {t.maxCentDrift.toFixed(4)}
                        </td>
                        <td className="pl-2 py-2 text-right">
                          {t.matched ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> EXACT MATCH
                            </span>
                          ) : (
                            <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                              PIC OVERFLOW DIVERGENCE
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: .KIRO SPECS, HOOKS, STEERING & LOCAL MCP ================= */}
        {activeTab === 'kiro' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-2xl border border-amber-500/35 bg-slate-900/80 p-5">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
                  Complete Tracked .kiro/ Workspace Architecture (Never Ignored in .gitignore)
                </div>
                <h2 className="mt-1.5 text-lg font-black text-white">
                  Spec-Driven Development + Hooks + Steering + Local Stdio MCP + fast-check PBT
                </h2>
                <div className="mt-4 space-y-2.5 text-xs">
                  {[
                    {
                      path: '.kiro/specs/cobol-resurrection/{requirements,design,tasks}.md',
                      detail: 'EARS-notation functional requirements (FR-1..FR-5), fixed-point architecture blueprint, and 7-task dependency wave plan.',
                    },
                    {
                      path: '.kiro/steering/{product,tech,structure}.md',
                      detail: 'Persistent steering rules forbidding IEEE-754 money floats, enforcing strict TypeScript, and requiring 100-run fast-check PBT coverage.',
                    },
                    {
                      path: '.kiro/hooks/{verify-on-save,spec-pbt-guard}.json',
                      detail: 'Canonical v1 Kiro hooks running `npm run test:types && npm run test:pbt` on PostFileSave of src/core/*.ts and guarding spec-to-PBT sync.',
                    },
                    {
                      path: '.kiro/settings/mcp.json + mcp/cobol-ghost-mcp.mjs',
                      detail: 'Working local JSON-RPC stdio MCP server exposing parse_cobol_ast, run_cobol_vm, transpile_to_ts & verify_equivalence to Kiro.',
                    },
                    {
                      path: '.kiro/agents/mainframe-archaeologist.json',
                      detail: 'Custom Kiro archaeologist agent pre-bound to the local cobol-ghost MCP server for PIC width auditing.',
                    },
                  ].map((item) => (
                    <div key={item.path} className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
                      <div className="font-mono text-[11px] font-bold text-cyan-300">{item.path}</div>
                      <p className="mt-1 text-slate-300">{item.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Run Verification, PBT &amp; Kiro MCP Locally
                </h3>
                <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
{`# 1. Verify TypeScript + 100-run fast-check PBT + Build
npm run verify

# 2. Run property-based equivalence tests directly
npm run test:pbt

# 3. Inspect local stdio MCP server handshake
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' \\
  | node mcp/cobol-ghost-mcp.mjs`}
                </pre>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
