export type PicKind = 'NUMERIC' | 'ALPHANUMERIC';

export interface CobolDataItem {
  level: string;
  name: string;
  picRaw: string;
  kind: PicKind;
  signed: boolean;
  intDigits: number;
  decDigits: number;
  scale: number; // 10 ** decDigits
  maxAbsScaled: number; // 10**(intDigits + decDigits) - 1
  initialNum: number; // human float or string representation
  initialScaled: number; // scaled integer for NUMERIC
  initialStr: string;
  line: number;
}

export type CobolStmt =
  | { type: 'DISPLAY'; line: number; parts: string[] }
  | { type: 'MOVE'; line: number; from: string; to: string }
  | { type: 'ADD'; line: number; value: string; toVar: string; givingVar?: string }
  | { type: 'SUBTRACT'; line: number; value: string; fromVar: string; givingVar?: string }
  | { type: 'MULTIPLY'; line: number; left: string; byVar: string; givingVar?: string }
  | { type: 'DIVIDE'; line: number; intoValue: string; targetVar: string; givingVar?: string }
  | { type: 'COMPUTE'; line: number; targetVar: string; expr: string; rounded: boolean }
  | { type: 'PERFORM'; line: number; targetParagraph: string; timesExpr?: string }
  | {
      type: 'IF';
      line: number;
      condition: string;
      thenBranch: CobolStmt[];
      elseBranch: CobolStmt[];
    }
  | { type: 'STOP_RUN'; line: number };

export interface CobolParagraph {
  name: string;
  line: number;
  statements: CobolStmt[];
}

export interface CobolProgramAst {
  programId: string;
  dataItems: CobolDataItem[];
  paragraphs: CobolParagraph[];
  callEdges: { from: string; to: string; count: number }[];
  parseWarnings: string[];
}

export interface VmStep {
  step: number;
  line: number;
  paragraph: string;
  statement: string;
  snapshot: Record<string, string | number>;
}

export interface PicOverflowTrap {
  line: number;
  paragraph: string;
  variable: string;
  attemptedValue: number;
  maxAllowedValue: number;
  truncatedValue: number;
  detail: string;
}

export interface VmExecutionResult {
  programId: string;
  haltedNormally: boolean;
  stepsExecuted: number;
  displayLines: string[];
  finalNumeric: Record<string, number>;
  finalStrings: Record<string, string>;
  steps: VmStep[];
  overflowTraps: PicOverflowTrap[];
  paragraphCounts: Record<string, number>;
}

export interface LegacyHazard {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  line: number;
  code: 'PIC_TRUNCATION_RISK' | 'IMPLICIT_FIXED_POINT' | 'UNREFERENCED_PARAGRAPH' | 'NO_ROUNDED_COMPUTE';
  message: string;
}

export interface TranspileResult {
  typescriptCode: string;
  hazards: LegacyHazard[];
  healthScore: number;
}

export interface OracleTrialResult {
  trial: number;
  inputs: Record<string, number>;
  cobolOutput: Record<string, number>;
  tsOutput: Record<string, number>;
  maxCentDrift: number;
  matched: boolean;
  overflowTriggered: boolean;
}

export interface EquivalenceReport {
  programId: string;
  totalTrials: number;
  matchedTrials: number;
  parityPct: number;
  maxDriftObserved: number;
  overflowTrapsCount: number;
  sampleTrials: OracleTrialResult[];
}
