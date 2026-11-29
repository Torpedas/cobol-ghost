export interface CobolPreset {
  id: string;
  title: string;
  era: string;
  subtitle: string;
  source: string;
}

export const COBOL_PRESETS: CobolPreset[] = [
  {
    id: 'savings-1984',
    title: 'SAVINGS-INTEREST-1984',
    era: '1984 IBM 3090 Banking Batch',
    subtitle: 'Compound interest + VIP threshold + 12-month PERFORM loop',
    source: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. SAVINGS-LEDGER-84.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-PRINCIPAL      PIC 9(6)V99 VALUE 4850.00.
       01 WS-RATE           PIC 9V9999  VALUE 0.0045.
       01 WS-MONTHS         PIC 99      VALUE 12.
       01 WS-INTEREST       PIC 9(5)V99 VALUE 0.00.
       01 WS-VIP-BONUS      PIC 9(4)V99 VALUE 50.00.
       PROCEDURE DIVISION.
       MAIN-LOGIC.
           DISPLAY "=== IBM 3090 BATCH LEDGER START ===".
           PERFORM APPLY-MONTHLY-INTEREST WS-MONTHS TIMES.
           PERFORM CHECK-VIP-TIER.
           DISPLAY "FINAL BALANCE: $" WS-PRINCIPAL.
           STOP RUN.
       APPLY-MONTHLY-INTEREST.
           COMPUTE WS-INTEREST ROUNDED = WS-PRINCIPAL * WS-RATE.
           ADD WS-INTEREST TO WS-PRINCIPAL.
       CHECK-VIP-TIER.
           IF WS-PRINCIPAL >= 5000 THEN
               ADD WS-VIP-BONUS TO WS-PRINCIPAL
               DISPLAY "VIP BONUS APPLIED: +$" WS-VIP-BONUS
           ELSE
               DISPLAY "STANDARD TIER LEDGER"
           END-IF.`,
  },
  {
    id: 'payroll-1987',
    title: 'PAYROLL-WITHHOLD-1987',
    era: '1987 Municipal Payroll Cobol',
    subtitle: 'Progressive tax bracket & overtime multiplier batch',
    source: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. PAYROLL-ENGINE-87.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-BASE-SALARY    PIC 9(6)V99 VALUE 3200.00.
       01 WS-OT-HOURS       PIC 99      VALUE 8.
       01 WS-OT-RATE        PIC 9(3)V99 VALUE 45.50.
       01 WS-GROSS-PAY      PIC 9(6)V99 VALUE 0.00.
       01 WS-TAX-WITHHELD   PIC 9(5)V99 VALUE 0.00.
       01 WS-NET-PAY        PIC 9(6)V99 VALUE 0.00.
       PROCEDURE DIVISION.
       MAIN-LOGIC.
           DISPLAY "=== MUNICIPAL PAYROLL BATCH ===".
           PERFORM COMPUTE-GROSS.
           PERFORM COMPUTE-WITHHOLDING.
           DISPLAY "GROSS: $" WS-GROSS-PAY " TAX: $" WS-TAX-WITHHELD.
           DISPLAY "NET PAY DISBURSED: $" WS-NET-PAY.
           STOP RUN.
       COMPUTE-GROSS.
           COMPUTE WS-GROSS-PAY ROUNDED = WS-BASE-SALARY + (WS-OT-HOURS * WS-OT-RATE).
       COMPUTE-WITHHOLDING.
           IF WS-GROSS-PAY >= 3500 THEN
               COMPUTE WS-TAX-WITHHELD ROUNDED = WS-GROSS-PAY * 0.22
           ELSE
               COMPUTE WS-TAX-WITHHELD ROUNDED = WS-GROSS-PAY * 0.15
           END-IF.
           SUBTRACT WS-TAX-WITHHELD FROM WS-GROSS-PAY GIVING WS-NET-PAY.`,
  },
  {
    id: 'overflow-ghost',
    title: 'PIC-OVERFLOW-TRAP',
    era: 'Classic COBOL-85 Silent Bug',
    subtitle: 'Exposes PIC 9(4)V99 silent left-digit truncation ($11,500 -> $1,500!)',
    source: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. GHOST-TRUNC-BUG.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-BAL            PIC 9(4)V99 VALUE 6500.00.
       01 WS-WIRE-DEPOSIT   PIC 9(4)V99 VALUE 5000.00.
       PROCEDURE DIVISION.
       MAIN-LOGIC.
           DISPLAY "INITIAL BALANCE: $" WS-BAL.
           PERFORM POST-WIRE.
           DISPLAY "POST-WIRE BALANCE: $" WS-BAL.
           STOP RUN.
       POST-WIRE.
           ADD WS-WIRE-DEPOSIT TO WS-BAL.`,
  },
];
