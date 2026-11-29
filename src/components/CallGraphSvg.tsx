import React from 'react';
import type { CobolProgramAst, VmExecutionResult } from '../core/types';

interface Props {
  ast: CobolProgramAst;
  vmResult: VmExecutionResult;
}

export const CallGraphSvg: React.FC<Props> = ({ ast, vmResult }) => {
  const nodes = ast.paragraphs;
  const w = 620;
  const h = 155;
  const count = Math.max(1, nodes.length);
  const padX = 95;
  const spanX = w - padX * 2;

  const coords = new Map<string, { x: number; y: number }>();
  nodes.forEach((p, idx) => {
    const x = count === 1 ? w / 2 : padX + (idx / (count - 1)) * spanX;
    const y = idx === 0 ? 78 : idx % 2 === 1 ? 42 : 114;
    coords.set(p.name, { x, y });
  });

  return (
    <div className="rounded-2xl border border-amber-500/25 bg-[#090b10] p-3">
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="font-mono font-bold uppercase tracking-wider text-amber-300">
          COBOL-85 PERFORM CALL GRAPH (AST SPECTROGRAM)
        </span>
        <span className="font-mono text-[10px] text-slate-400">
          {nodes.length} Paragraphs · {ast.callEdges.length} PERFORM Edges
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        <defs>
          <marker id="ghostArrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#22d3ee" />
          </marker>
        </defs>

        {ast.callEdges.map((edge, i) => {
          const a = coords.get(edge.from);
          const b = coords.get(edge.to);
          if (!a || !b) return null;
          const midX = (a.x + b.x) / 2;
          const midY = (a.y + b.y) / 2 - 18;
          return (
            <g key={i}>
              <path
                d={`M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}`}
                fill="none"
                stroke="#22d3ee"
                strokeWidth={2}
                strokeOpacity={0.75}
                markerEnd="url(#ghostArrow)"
              />
            </g>
          );
        })}

        {nodes.map((p, idx) => {
          const pos = coords.get(p.name)!;
          const calls = vmResult.paragraphCounts[p.name] ?? 0;
          const isEntry = idx === 0;
          return (
            <g key={p.name}>
              <rect
                x={pos.x - 74}
                y={pos.y - 20}
                width={148}
                height={40}
                rx={10}
                fill={isEntry ? '#2a1d0b' : calls > 0 ? '#0b222a' : '#111827'}
                stroke={isEntry ? '#f59e0b' : calls > 0 ? '#22d3ee' : '#475569'}
                strokeWidth={1.8}
              />
              <text
                x={pos.x}
                y={pos.y - 2}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="700"
              >
                {p.name.slice(0, 20)}
              </text>
              <text
                x={pos.x}
                y={pos.y + 12}
                textAnchor="middle"
                fill={isEntry ? '#fbbf24' : '#67e8f9'}
                fontSize="9"
                fontFamily="monospace"
              >
                {isEntry ? 'ENTRY POINT' : `${calls}× executed`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
