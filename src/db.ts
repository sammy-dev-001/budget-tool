// ============================================================
// db.ts
// Zero-Friction Expense Tracker — SQLite Persistence Layer
// ============================================================
//
// Uses expo-sqlite v14+ (the modern async API).
// Call `initDatabase()` once at app startup (e.g. in App.tsx)
// before using any hook that writes to the DB.
// ============================================================

import * as SQLite from 'expo-sqlite';

// ─────────────────────────────────────────────────────────────
// DATABASE NAME
// ─────────────────────────────────────────────────────────────

const DB_NAME = 'budget_tool.db';

// ─────────────────────────────────────────────────────────────
// SINGLETON — reuse one connection across the app lifecycle
// ─────────────────────────────────────────────────────────────

let _db: SQLite.SQLiteDatabase | null = null;

/**
 * Returns the open database connection.
 * Throws if `initDatabase()` has not been called yet.
 */
export function getDatabase(): SQLite.SQLiteDatabase {
  if (!_db) {
    throw new Error(
      '[db] Database has not been initialized. ' +
        'Call initDatabase() before using any DB hook.'
    );
  }
  return _db;
}

// ─────────────────────────────────────────────────────────────
// SCHEMA
// ─────────────────────────────────────────────────────────────

/**
 * Table: transactions
 *
 * Columns mirror the Transaction interface from processTransaction.ts:
 *   id          – auto-incrementing primary key
 *   amount      – REAL (e.g. 5.50)
 *   type        – TEXT  'income' | 'expense'
 *   category    – TEXT  e.g. 'Food', 'Transport', 'Uncategorized'
 *   description – TEXT  cleaned description string
 *   raw         – TEXT  original user input (for audit / undo)
 *   date        – TEXT  ISO-8601 timestamp from processTransaction
 *   created_at  – TEXT  wall-clock time the row was inserted
 */
const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS transactions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    amount      REAL    NOT NULL,
    type        TEXT    NOT NULL CHECK(type IN ('income', 'expense')),
    category    TEXT    NOT NULL DEFAULT 'Uncategorized',
    description TEXT    NOT NULL DEFAULT '',
    raw         TEXT    NOT NULL DEFAULT '',
    date        TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`.trim();

// Optional: index for fast range queries by date
const CREATE_INDEX_SQL = `
  CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
`.trim();

// ─────────────────────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────────────────────

/**
 * Opens the SQLite database and runs the schema migrations.
 * Safe to call multiple times — idempotent.
 *
 * @example
 *   // App.tsx
 *   useEffect(() => { initDatabase(); }, []);
 */
export async function initDatabase(): Promise<void> {
  if (_db) return; // already initialized

  try {
    _db = await SQLite.openDatabaseAsync(DB_NAME);

    // Use WAL mode for better concurrent read performance
    await _db.execAsync('PRAGMA journal_mode = WAL;');

    // Create table + index inside a transaction for atomicity
    await _db.withTransactionAsync(async () => {
      await _db!.execAsync(CREATE_TABLE_SQL);
      await _db!.execAsync(CREATE_INDEX_SQL);
    });

    if (__DEV__) {
      console.log('[db] ✅ Database ready:', DB_NAME);
    }
  } catch (err) {
    console.error('[db] ❌ Failed to initialize database:', err);
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────
// TYPED ROW INTERFACE
// ─────────────────────────────────────────────────────────────

/** Shape of a row as returned by SELECT queries */
export interface TransactionRow {
  id: number;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  description: string;
  raw: string;
  date: string;
  created_at: string;
}

// ─────────────────────────────────────────────────────────────
// LOW-LEVEL HELPERS  (used by the hook — not for direct use)
// ─────────────────────────────────────────────────────────────

/**
 * Inserts one transaction row.
 * Returns the auto-generated `id`.
 */
export async function insertTransaction(params: {
  amount: number;
  type: 'income' | 'expense';
  category: string;
  description: string;
  raw: string;
  date: string;
}): Promise<number> {
  const db = getDatabase();
  const result = await db.runAsync(
    `INSERT INTO transactions (amount, type, category, description, raw, date)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [
      params.amount,
      params.type,
      params.category,
      params.description,
      params.raw,
      params.date,
    ]
  );
  return result.lastInsertRowId;
}

/**
 * Fetches all transactions ordered by date descending.
 */
export async function fetchAllTransactions(): Promise<TransactionRow[]> {
  const db = getDatabase();
  return db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions ORDER BY date DESC;'
  );
}

/**
 * Fetches a single transaction by id.
 */
export async function fetchTransactionById(id: number): Promise<TransactionRow | null> {
  const db = getDatabase();
  const rows = await db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions WHERE id = ? LIMIT 1;',
    [id]
  );
  return rows[0] || null;
}

/**
 * Updates a transaction by id.
 */
export async function updateTransaction(
  id: number,
  data: Partial<Pick<TransactionRow, 'amount' | 'type' | 'category' | 'description' | 'raw'>>
): Promise<void> {
  const db = getDatabase();
  const fields: string[] = [];
  const values: any[] = [];
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields.push(`${k} = ?`);
      values.push(v);
    }
  }
  if (fields.length === 0) return;
  values.push(id);

  await db.runAsync(
    `UPDATE transactions SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

/**
 * Fetches the N most recent transactions.
 */
export async function fetchRecentTransactions(
  limit = 50
): Promise<TransactionRow[]> {
  const db = getDatabase();
  return db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions ORDER BY date DESC LIMIT ?;',
    [limit]
  );
}

/**
 * Deletes a transaction by id.
 */
export async function deleteTransaction(id: number): Promise<void> {
  const db = getDatabase();
  await db.runAsync('DELETE FROM transactions WHERE id = ?;', [id]);
}

/**
 * Wipes all rows (useful for testing / "clear all" feature).
 */
export async function clearAllTransactions(): Promise<void> {
  const db = getDatabase();
  await db.runAsync('DELETE FROM transactions;');
}

// ─────────────────────────────────────────────────────────────
// INBOX & ENTITY EXTENSIONS
// ─────────────────────────────────────────────────────────────

export interface InboxEntityRow {
  entityName: string;
  latestTransactionRaw: string;
  latestTransactionDate: string;
  netBalance: number;
}

/**
 * Fetches unique entities (descriptions) with their most recent transaction
 * and their net balance.
 *
 * The correlated subquery ensures `latestTransactionRaw` always comes from
 * the row whose date matches MAX(date) — avoiding SQLite's undefined-behaviour
 * when selecting non-aggregated columns in a GROUP BY query.
 */
export async function fetchInboxEntities(): Promise<InboxEntityRow[]> {
  const db = getDatabase();
  return db.getAllAsync<InboxEntityRow>(`
    SELECT
      description AS entityName,
      (
        SELECT raw FROM transactions t2
        WHERE t2.description = t1.description
        ORDER BY t2.date DESC
        LIMIT 1
      ) AS latestTransactionRaw,
      MAX(date) AS latestTransactionDate,
      SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END) AS netBalance
    FROM transactions t1
    WHERE description != '' AND description IS NOT NULL
    GROUP BY description
    ORDER BY latestTransactionDate DESC
  `);
}

/**
 * Fetches all transactions where description is empty (i.e. amount-only entries).
 * These are invisible in the entity inbox so we surface them separately.
 */
export async function fetchUncategorizedTransactions(): Promise<TransactionRow[]> {
  const db = getDatabase();
  return db.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions
     WHERE description = '' OR description IS NULL
     ORDER BY date DESC;`
  );
}

/**
 * Fetches all transactions for a specific entity.
 */
export async function fetchTransactionsByEntity(entityName: string): Promise<TransactionRow[]> {
  const db = getDatabase();
  return db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions WHERE description = ? ORDER BY date DESC;',
    [entityName]
  );
}

// ─────────────────────────────────────────────────────────────
// DASHBOARD / ANALYTICS HELPERS
// ─────────────────────────────────────────────────────────────

export interface CategoryStat {
  category: string;
  total: number;
  count: number;
}

export interface SummaryStats {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  categoryBreakdown: CategoryStat[];
  transactionCount: number;
}

/**
 * Returns high-level summary stats for the Dashboard screen.
 * All figures are all-time unless a date range is provided.
 */
export async function fetchSummaryStats(
  fromDate?: string,
  toDate?: string
): Promise<SummaryStats> {
  const db = getDatabase();

  const dateFilter =
    fromDate && toDate
      ? `AND date >= '${fromDate}' AND date <= '${toDate}'`
      : '';

  // Totals
  const [totals] = await db.getAllAsync<{
    totalIncome: number;
    totalExpenses: number;
    transactionCount: number;
  }>(`
    SELECT
      SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) AS totalIncome,
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS totalExpenses,
      COUNT(*) AS transactionCount
    FROM transactions
    WHERE 1=1 ${dateFilter}
  `);

  // Per-category breakdown (expenses only)
  const categoryBreakdown = await db.getAllAsync<CategoryStat>(`
    SELECT
      category,
      SUM(amount) AS total,
      COUNT(*)    AS count
    FROM transactions
    WHERE type = 'expense' ${dateFilter}
    GROUP BY category
    ORDER BY total DESC
  `);

  return {
    totalIncome:      totals?.totalIncome    ?? 0,
    totalExpenses:    totals?.totalExpenses  ?? 0,
    netBalance:       (totals?.totalIncome ?? 0) - (totals?.totalExpenses ?? 0),
    transactionCount: totals?.transactionCount ?? 0,
    categoryBreakdown,
  };
}

/**
 * Returns all-time net balance as a single number.
 * Used by the widget SharedPreferences writer.
 */
export async function fetchNetBalance(): Promise<number> {
  const db = getDatabase();
  const [row] = await db.getAllAsync<{ net: number }>(`
    SELECT SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END) AS net
    FROM transactions
  `);
  return row?.net ?? 0;
}

/**
 * Returns all transactions from today (local calendar day), newest first.
 */
export async function fetchTodayTransactions(): Promise<TransactionRow[]> {
  const db = getDatabase();
  // SQLite date() uses UTC; we use a JS-built midnight string for local compat
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return db.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions WHERE date >= ? ORDER BY date DESC;`,
    [todayStart.toISOString()]
  );
}

export interface DailySpend {
  day: string;   // 'YYYY-MM-DD'
  total: number;
}

/**
 * Returns daily expense totals for the last N calendar days.
 * Used for the 7-day sparkline on the Dashboard.
 */
export async function fetchDailySpending(days = 7): Promise<DailySpend[]> {
  const db = getDatabase();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  from.setHours(0, 0, 0, 0);

  const rows = await db.getAllAsync<{ day: string; total: number }>(`
    SELECT strftime('%Y-%m-%d', date, 'localtime') AS day,
           SUM(amount)               AS total
    FROM   transactions
    WHERE  type = 'expense'
      AND  date >= ?
    GROUP  BY day
    ORDER  BY day ASC;
  `, [from.toISOString()]);

  // Fill in any missing days with 0 so the sparkline is always N points
  const map: Record<string, number> = {};
  for (const r of rows) map[r.day] = r.total;

  const result: DailySpend[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (days - 1 - i));
    const key = d.toISOString().slice(0, 10);
    result.push({ day: key, total: map[key] ?? 0 });
  }
  return result;
}

/**
 * Paginated fetch of ALL transactions, newest first.
 * @param limit  rows per page
 * @param offset skip N rows
 */
export async function fetchTransactionsPaginated(
  limit = 50,
  offset = 0
): Promise<TransactionRow[]> {
  const db = getDatabase();
  return db.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions ORDER BY date DESC LIMIT ? OFFSET ?;`,
    [limit, offset]
  );
}
