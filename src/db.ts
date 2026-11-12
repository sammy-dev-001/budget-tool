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
// SCHEMA & TYPED INTERFACES
// ─────────────────────────────────────────────────────────────

export interface CategoryRow {
  id: number;
  name: string;
  icon: string | null;
  color: string | null;
  created_at: string;
}

/** Shape of a row as returned by SELECT queries */
export interface TransactionRow {
  id: number;
  amount: number;
  type: 'income' | 'expense';
  category: string; // Legacy text field (backward compat)
  category_id: number | null;
  category_name?: string;
  category_icon?: string | null;
  category_color?: string | null;
  description: string;
  raw: string;
  date: string;
  created_at: string;
}

const CREATE_CATEGORIES_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS categories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL UNIQUE,
    icon        TEXT,
    color       TEXT,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`.trim();

/**
 * Table: transactions
 *
 * Columns mirror the Transaction interface from processTransaction.ts:
 *   id          – auto-incrementing primary key
 *   amount      – REAL (e.g. 5.50)
 *   type        – TEXT  'income' | 'expense'
 *   category    – TEXT  legacy column (e.g. 'Food', 'Transport')
 *   category_id – INTEGER foreign key referencing categories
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
    category_id INTEGER,
    description TEXT    NOT NULL DEFAULT '',
    raw         TEXT    NOT NULL DEFAULT '',
    date        TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE SET NULL
  );
`.trim();

const CREATE_WIDGET_CONFIG_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS widget_config (
    widget_id     INTEGER PRIMARY KEY,
    category_name TEXT NOT NULL
  );
`.trim();

// Optional: index for fast range queries by date
const CREATE_INDEX_SQL = `
  CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
`.trim();

// ─────────────────────────────────────────────────────────────
// INIT & MIGRATION
// ─────────────────────────────────────────────────────────────

/**
 * Runs migration check to add Category support to existing database schemas.
 */
async function migrateDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  // Ensure categories table exists
  await db.execAsync(CREATE_CATEGORIES_TABLE_SQL);
  
  // Ensure widget config table exists
  await db.execAsync(CREATE_WIDGET_CONFIG_TABLE_SQL);

  // Check if category_id column exists in transactions
  const tableInfo = await db.getAllAsync<{ name: string }>('PRAGMA table_info(transactions);');
  const hasCategoryId = tableInfo.some((col) => col.name === 'category_id');

  // Insert default categories if none exist
  const existingCount = await db.getAllAsync<{ count: number }>('SELECT COUNT(*) as count FROM categories;');
  if (existingCount[0].count === 0) {
    const defaultCategories = [
      { name: 'Food', icon: 'coffee', color: '#EF4444' },
      { name: 'Transport', icon: 'truck', color: '#3B82F6' },
      { name: 'Utilities', icon: 'zap', color: '#F59E0B' },
      { name: 'Entertainment', icon: 'film', color: '#10B981' },
      { name: 'Salary', icon: 'dollar-sign', color: '#10B981' },
      { name: 'Uncategorized', icon: 'tag', color: '#6B7280' },
    ];
    for (const cat of defaultCategories) {
      await db.runAsync(
        'INSERT OR IGNORE INTO categories (name, icon, color) VALUES (?, ?, ?);',
        [cat.name, cat.icon, cat.color]
      );
    }
  }

  if (!hasCategoryId) {
    await db.withTransactionAsync(async () => {
      // Add category_id column
      await db.execAsync('ALTER TABLE transactions ADD COLUMN category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL;');

      // Map existing category strings to category IDs
      const categories = await db.getAllAsync<{ id: number; name: string }>('SELECT id, name FROM categories;');
      for (const cat of categories) {
        await db.runAsync(
          'UPDATE transactions SET category_id = ? WHERE category = ?;',
          [cat.id, cat.name]
        );
      }

      // Default the remaining to Uncategorized category ID
      const uncategorized = categories.find((c) => c.name === 'Uncategorized');
      if (uncategorized) {
        await db.runAsync(
          'UPDATE transactions SET category_id = ? WHERE category_id IS NULL;',
          [uncategorized.id]
        );
      }
    });
  }

  // MIGRATION 3: Convert emojis to Feather icons
  const emojiMap: Record<string, string> = {
    '🍔': 'coffee', '🚗': 'truck', '💡': 'zap', '🎮': 'film', '💰': 'dollar-sign',
    '🏷️': 'tag', '🛍': 'shopping-cart', '🎬': 'film', '💊': 'activity', '📚': 'book'
  };
  const allCats = await db.getAllAsync<{ id: number; icon: string }>('SELECT id, icon FROM categories;');
  for (const cat of allCats) {
    if (cat.icon && emojiMap[cat.icon]) {
      await db.runAsync('UPDATE categories SET icon = ? WHERE id = ?;', [emojiMap[cat.icon], cat.id]);
    } else if (cat.icon && cat.icon.length <= 4) { // likely an emoji
      await db.runAsync('UPDATE categories SET icon = ? WHERE id = ?;', ['tag', cat.id]);
    }
  }
}

/**
 * Opens the SQLite database and runs the schema migrations.
 * Safe to call multiple times — idempotent.
 */
export async function initDatabase(): Promise<void> {
  if (_db) return; // already initialized

  try {
    _db = await SQLite.openDatabaseAsync(DB_NAME);

    // Use WAL mode for better concurrent read performance
    await _db.execAsync('PRAGMA journal_mode = WAL;');
    await _db.execAsync('PRAGMA foreign_keys = ON;');

    // Create tables + run migration
    await migrateDatabase(_db);

    // Ensure index exists
    await _db.execAsync(CREATE_INDEX_SQL);

    if (__DEV__) {
      console.log('[db] ✅ Database ready:', DB_NAME);
    }
  } catch (err) {
    console.error('[db] ❌ Failed to initialize database:', err);
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────
// LOW-LEVEL HELPERS & REPOSITORIES
// ─────────────────────────────────────────────────────────────

const SELECT_TRANSACTIONS_JOIN = `
  SELECT 
    t.id, t.amount, t.type, t.description, t.raw, t.date, t.created_at, t.category_id,
    COALESCE(c.name, t.category) AS category,
    c.name AS category_name,
    c.icon AS category_icon,
    c.color AS category_color
  FROM transactions t
  LEFT JOIN categories c ON t.category_id = c.id
`;

/**
 * Resolves a category name to its corresponding database ID.
 * Creates the category if it does not already exist.
 */
async function resolveCategoryId(name: string): Promise<number> {
  const db = getDatabase();
  const rows = await db.getAllAsync<{ id: number }>('SELECT id FROM categories WHERE name = ? COLLATE NOCASE LIMIT 1;', [name]);
  if (rows.length > 0) {
    return rows[0].id;
  }
  // Guess emoji icon based on common names
  let icon = '🏷️';
  let color = '#6B7280';
  const lowerName = name.toLowerCase();
  if (lowerName.includes('food') || lowerName.includes('eat')) {
    icon = '🍔';
    color = '#EF4444';
  } else if (lowerName.includes('transport') || lowerName.includes('car')) {
    icon = '🚗';
    color = '#3B82F6';
  } else if (lowerName.includes('utility') || lowerName.includes('bill')) {
    icon = '💡';
    color = '#F59E0B';
  } else if (lowerName.includes('play') || lowerName.includes('game') || lowerName.includes('entertain')) {
    icon = '🎮';
    color = '#10B981';
  } else if (lowerName.includes('salary') || lowerName.includes('income')) {
    icon = '💰';
    color = '#10B981';
  }

  const result = await db.runAsync('INSERT OR IGNORE INTO categories (name, icon, color) VALUES (?, ?, ?);', [name, icon, color]);
  return result.lastInsertRowId;
}

/**
 * Inserts one transaction row.
 * Returns the auto-generated `id`.
 */
export async function insertTransaction(params: {
  amount: number;
  type: 'income' | 'expense';
  category: string;
  category_id?: number | null;
  description: string;
  raw: string;
  date: string;
}): Promise<number> {
  const db = getDatabase();
  let categoryId = params.category_id;
  if (!categoryId) {
    categoryId = await resolveCategoryId(params.category);
  }
  const result = await db.runAsync(
    `INSERT INTO transactions (amount, type, category, category_id, description, raw, date)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      params.amount,
      params.type,
      params.category,
      categoryId,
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
    `${SELECT_TRANSACTIONS_JOIN} ORDER BY t.date DESC;`
  );
}

/**
 * Fetches a single transaction by id.
 */
export async function fetchTransactionById(id: number): Promise<TransactionRow | null> {
  const db = getDatabase();
  const rows = await db.getAllAsync<TransactionRow>(
    `${SELECT_TRANSACTIONS_JOIN} WHERE t.id = ? LIMIT 1;`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Updates a transaction by id.
 */
export async function updateTransaction(
  id: number,
  data: Partial<Pick<TransactionRow, 'amount' | 'type' | 'category' | 'category_id' | 'description' | 'raw'>>
): Promise<void> {
  const db = getDatabase();
  const fields: string[] = [];
  const values: any[] = [];
  
  let categoryId = data.category_id;
  if (data.category !== undefined && categoryId === undefined) {
    categoryId = await resolveCategoryId(data.category);
  }

  const updatedData = { ...data };
  if (categoryId !== undefined) {
    updatedData.category_id = categoryId;
  }

  for (const [k, v] of Object.entries(updatedData)) {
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
    `${SELECT_TRANSACTIONS_JOIN} ORDER BY t.date DESC LIMIT ?;`,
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
    `${SELECT_TRANSACTIONS_JOIN}
     WHERE t.description = '' OR t.description IS NULL
     ORDER BY t.date DESC;`
  );
}

/**
 * Fetches all transactions for a specific entity.
 */
export async function fetchTransactionsByEntity(entityName: string): Promise<TransactionRow[]> {
  const db = getDatabase();
  return db.getAllAsync<TransactionRow>(
    `${SELECT_TRANSACTIONS_JOIN} WHERE t.description = ? ORDER BY t.date DESC;`,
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
      ? `AND t.date >= '${fromDate}' AND t.date <= '${toDate}'`
      : '';

  // Totals
  const [totals] = await db.getAllAsync<{
    totalIncome: number;
    totalExpenses: number;
    transactionCount: number;
  }>(`
    SELECT
      SUM(CASE WHEN t.type = 'income'  THEN t.amount ELSE 0 END) AS totalIncome,
      SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END) AS totalExpenses,
      COUNT(*) AS transactionCount
    FROM transactions t
    WHERE 1=1 ${dateFilter}
  `);

  // Per-category breakdown (expenses only)
  const categoryBreakdown = await db.getAllAsync<CategoryStat>(`
    SELECT
      COALESCE(c.name, t.category) AS category,
      SUM(t.amount) AS total,
      COUNT(*)    AS count
    FROM transactions t
    LEFT JOIN categories c ON t.category_id = c.id
    WHERE t.type = 'expense' ${dateFilter}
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
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return db.getAllAsync<TransactionRow>(
    `${SELECT_TRANSACTIONS_JOIN} WHERE t.date >= ? ORDER BY t.date DESC;`,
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
 * Paginated fetch of transactions, optionally filtered by type or category.
 * @param limit  rows per page
 * @param offset skip N rows
 * @param filter 'all', 'income', 'expense', or a category name
 */
export async function fetchTransactionsPaginated(
  limit = 50,
  offset = 0,
  filter = 'all'
): Promise<TransactionRow[]> {
  const db = getDatabase();
  
  let whereClause = '';
  const params: any[] = [];

  if (filter === 'income' || filter === 'expense') {
    whereClause = 'WHERE t.type = ?';
    params.push(filter);
  } else if (filter !== 'all') {
    // If not 'all', 'income', or 'expense', assume it's a category name
    whereClause = 'WHERE COALESCE(c.name, t.category) = ?';
    params.push(filter);
  }

  params.push(limit, offset);

  return db.getAllAsync<TransactionRow>(
    `${SELECT_TRANSACTIONS_JOIN} ${whereClause} ORDER BY t.date DESC LIMIT ? OFFSET ?;`,
    params
  );
}

// ─────────────────────────────────────────────────────────────
// CATEGORY CRUD REPOSITORY
// ─────────────────────────────────────────────────────────────

export async function createCategory(name: string, icon?: string | null, color?: string | null): Promise<number> {
  const db = getDatabase();
  const result = await db.runAsync(
    'INSERT INTO categories (name, icon, color) VALUES (?, ?, ?);',
    [name, icon || null, color || null]
  );
  return result.lastInsertRowId;
}

export async function fetchAllCategories(): Promise<CategoryRow[]> {
  const db = getDatabase();
  return db.getAllAsync<CategoryRow>('SELECT * FROM categories ORDER BY name ASC;');
}

export async function updateCategory(
  id: number,
  name: string,
  icon?: string | null,
  color?: string | null
): Promise<void> {
  const db = getDatabase();
  await db.runAsync(
    'UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ?;',
    [name, icon || null, color || null, id]
  );
}

export async function deleteCategory(id: number): Promise<void> {
  const db = getDatabase();
  await db.withTransactionAsync(async () => {
    // Dissociate transactions of this category
    await db.runAsync('UPDATE transactions SET category_id = NULL WHERE category_id = ?;', [id]);
    await db.runAsync('DELETE FROM categories WHERE id = ?;', [id]);
  });
}

// ─────────────────────────────────────────────────────────────
// CATEGORY AGGREGATIONS REPOSITORY
// ─────────────────────────────────────────────────────────────

export interface CategoryTotal {
  categoryId: number;
  categoryName: string;
  categoryIcon: string | null;
  categoryColor: string | null;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
}

export async function fetchAggregatedTotalsByCategory(): Promise<CategoryTotal[]> {
  const db = getDatabase();
  return db.getAllAsync<CategoryTotal>(`
    SELECT 
      c.id AS categoryId,
      c.name AS categoryName,
      c.icon AS categoryIcon,
      c.color AS categoryColor,
      SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END) AS totalIncome,
      SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END) AS totalExpense,
      SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE -t.amount END) AS netBalance
    FROM categories c
    LEFT JOIN transactions t ON t.category_id = c.id
    GROUP BY c.id
    ORDER BY totalExpense DESC, categoryName ASC;
  `);
}

// ─────────────────────────────────────────────────────────────
// WIDGET CONFIGURATION REPOSITORY
// ─────────────────────────────────────────────────────────────

export async function setWidgetCategory(widgetId: number, categoryName: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync(
    'INSERT OR REPLACE INTO widget_config (widget_id, category_name) VALUES (?, ?);',
    [widgetId, categoryName]
  );
}

export async function getWidgetCategory(widgetId: number): Promise<string | null> {
  const db = getDatabase();
  const rows = await db.getAllAsync<{ category_name: string }>(
    'SELECT category_name FROM widget_config WHERE widget_id = ? LIMIT 1;',
    [widgetId]
  );
  return rows.length > 0 ? rows[0].category_name : null;
}

