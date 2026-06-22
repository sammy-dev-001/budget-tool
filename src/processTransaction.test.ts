// ============================================================
// processTransaction.test.ts
// Zero-Friction Expense Tracker — Unit Tests
// Run with: npx ts-node -e "require('./processTransaction.test')"
//       or: npx jest  (after adding jest + ts-jest)
// ============================================================

import { processTransaction } from './processTransaction';

interface TestCase {
  label: string;
  input: string;
  toggle?: 'income' | 'expense' | 'auto';
  expect: {
    amount?: number;
    type?: 'income' | 'expense';
    category?: string;
    descriptionContains?: string;
  };
}

const TESTS: TestCase[] = [
  // ── 1. Plain amount ────────────────────────────────────────
  {
    label: '01 | Plain "Coffee 5" → expense, Food, amount 5',
    input: 'Coffee 5',
    expect: { amount: 5, type: 'expense', category: 'Food' },
  },
  // ── 2. Currency symbol ─────────────────────────────────────
  {
    label: '02 | "₦5500 chicken republic" → expense, Food, amount 5500',
    input: '₦5500 chicken republic',
    expect: { amount: 5500, type: 'expense', category: 'Food' },
  },
  // ── 3. "Naira" suffix ──────────────────────────────────────
  {
    label: '03 | "10000 naira for nepa" → expense, Utilities, amount 10000',
    input: '10000 naira for nepa',
    expect: { amount: 10000, type: 'expense', category: 'Utilities' },
  },
  // ── 4. Income keyword "salary" ─────────────────────────────
  {
    label: '04 | "Salary 3000" → income, Income, amount 3000',
    input: 'Salary 3000',
    expect: { amount: 3000, type: 'income', category: 'Income' },
  },
  // ── 5. Income keyword "got" ────────────────────────────────
  {
    label: '05 | "got 200 from client" → income, amount 200',
    input: 'got 200 from client',
    expect: { amount: 200, type: 'income' },
  },
  // ── 6. Transport keyword ───────────────────────────────────
  {
    label: '06 | "50 for gas" → expense, Transport, desc "gas"',
    input: '50 for gas',
    expect: { amount: 50, type: 'expense', category: 'Transport', descriptionContains: 'gas' },
  },
  // ── 7. Math expression ─────────────────────────────────────
  {
    label: '07 | "10+5 lunch" → expense, Food, amount 15',
    input: '10+5 lunch',
    expect: { amount: 15, type: 'expense', category: 'Food' },
  },
  // ── 8. Toggle override (force expense on an income string) ─
  {
    label: '08 | "received 500" with toggle=expense → expense',
    input: 'received 500',
    toggle: 'expense',
    expect: { amount: 500, type: 'expense' },
  },
  // ── 9. Toggle override (force income on a plain string) ────
  {
    label: '09 | "pizza 20" with toggle=income → income, Food',
    input: 'pizza 20',
    toggle: 'income',
    expect: { amount: 20, type: 'income', category: 'Food' },
  },
  // ── 10. Uncategorized fallback ─────────────────────────────
  {
    label: '10 | "random stuff 99" → expense, Uncategorized',
    input: 'random stuff 99',
    expect: { amount: 99, type: 'expense', category: 'Uncategorized' },
  },
];

// ── Runner ──────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function assertEqual<T>(actual: T, expected: T, field: string, label: string): boolean {
  if (actual === expected) return true;
  console.error(`  ✗ ${field}: expected "${expected}", got "${actual}" [${label}]`);
  return false;
}

for (const tc of TESTS) {
  const result = processTransaction(tc.input, tc.toggle ?? 'auto');
  let ok = true;

  if (tc.expect.amount !== undefined) {
    ok = assertEqual(result.amount, tc.expect.amount, 'amount', tc.label) && ok;
  }
  if (tc.expect.type !== undefined) {
    ok = assertEqual(result.type, tc.expect.type, 'type', tc.label) && ok;
  }
  if (tc.expect.category !== undefined) {
    ok = assertEqual(result.category, tc.expect.category, 'category', tc.label) && ok;
  }
  if (tc.expect.descriptionContains !== undefined) {
    const includes = result.description.includes(tc.expect.descriptionContains);
    if (!includes) {
      console.error(`  ✗ description: expected to contain "${tc.expect.descriptionContains}", got "${result.description}" [${tc.label}]`);
      ok = false;
    }
  }

  if (ok) {
    console.log(`  ✔ ${tc.label}`);
    passed++;
  } else {
    failed++;
  }
}

console.log(`\n  Results: ${passed} passed, ${failed} failed out of ${TESTS.length} tests`);
if (failed > 0) process.exit(1);
