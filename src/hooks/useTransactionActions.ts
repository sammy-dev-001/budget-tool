// ============================================================
// hooks/useTransactionActions.ts
// Zero-Friction Expense Tracker — Persistence Hook
// ============================================================

import { useCallback, useState } from 'react';
import {
  insertTransaction,
  fetchRecentTransactions,
  deleteTransaction,
  clearAllTransactions,
  TransactionRow,
} from '../db';
import type { Transaction } from '../processTransaction';
import { syncWidgetBalance } from '../syncWidget';
import { emitDbUpdated } from '../events';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface UseTransactionActionsReturn {
  /** Persists a Transaction object to SQLite. Returns its new row id. */
  saveTransaction: (data: Transaction) => Promise<number>;
  /** Loads the N most recent rows from the DB (default 50). */
  loadRecent: (limit?: number) => Promise<TransactionRow[]>;
  /** Updates a single row. */
  editTransaction: (id: number, data: Partial<Pick<TransactionRow, 'amount' | 'type' | 'category' | 'description' | 'raw'>>) => Promise<void>;
  /** Removes a single row by id. */
  removeTransaction: (id: number) => Promise<void>;
  /** Deletes every row in the table. */
  clearAll: () => Promise<void>;
  /** Tracks the state of the last saveTransaction call. */
  saveStatus: SaveStatus;
  /** Set when saveStatus === 'error'. */
  saveError: string | null;
}

// ─────────────────────────────────────────────────────────────
// HOOK
// ─────────────────────────────────────────────────────────────

/**
 * Provides async CRUD actions for the local transactions table.
 *
 * @example
 *   const { saveTransaction, saveStatus } = useTransactionActions();
 *
 *   // On submit:
 *   const id = await saveTransaction(parsedTransaction);
 */
export function useTransactionActions(): UseTransactionActionsReturn {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  // ── Save ──────────────────────────────────────────────────
  const saveTransaction = useCallback(
    async (data: Transaction): Promise<number> => {
      setSaveStatus('saving');
      setSaveError(null);

      try {
        const id = await insertTransaction({
          amount:      data.amount,
          type:        data.type,
          category:    data.category,
          description: data.description,
          raw:         data.raw,
          date:        data.date,
        });

        setSaveStatus('saved');
        
        // Background syncs
        emitDbUpdated();
        syncWidgetBalance();

        // Auto-reset to 'idle' after 2 s so callers can re-save
        setTimeout(() => setSaveStatus('idle'), 2000);

        if (__DEV__) {
          console.log(
            `[useTransactionActions] ✅ Saved transaction id=${id}`,
            data
          );
        }

        return id;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unknown database error';
        setSaveStatus('error');
        setSaveError(message);
        console.error('[useTransactionActions] ❌ Save failed:', message);
        throw err; // re-throw so caller can react if needed
      }
    },
    []
  );

  // ── Edit ──────────────────────────────────────────────────
  const editTransaction = useCallback(
    async (
      id: number,
      data: Partial<Pick<TransactionRow, 'amount' | 'type' | 'category' | 'description' | 'raw'>>
    ): Promise<void> => {
      setSaveStatus('saving');
      setSaveError(null);

      try {
        const { updateTransaction } = await import('../db');
        await updateTransaction(id, data);

        setSaveStatus('saved');
        emitDbUpdated();
        syncWidgetBalance();

        setTimeout(() => setSaveStatus('idle'), 2000);

        if (__DEV__) {
          console.log(`[useTransactionActions] ✏️ Edited transaction id=${id}`);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown database error';
        setSaveStatus('error');
        setSaveError(message);
        console.error('[useTransactionActions] ❌ Edit failed:', message);
        throw err;
      }
    },
    []
  );

  // ── Load recent ───────────────────────────────────────────
  const loadRecent = useCallback(
    async (limit = 50): Promise<TransactionRow[]> => {
      try {
        return await fetchRecentTransactions(limit);
      } catch (err) {
        console.error('[useTransactionActions] ❌ Load failed:', err);
        return [];
      }
    },
    []
  );

  // ── Remove one ────────────────────────────────────────────
  const removeTransaction = useCallback(async (id: number): Promise<void> => {
    try {
      await deleteTransaction(id);
      
      // Background syncs
      emitDbUpdated();
      syncWidgetBalance();

      if (__DEV__) {
        console.log(`[useTransactionActions] 🗑 Removed transaction id=${id}`);
      }
    } catch (err) {
      console.error('[useTransactionActions] ❌ Remove failed:', err);
      throw err;
    }
  }, []);

  // ── Clear all ─────────────────────────────────────────────
  const clearAll = useCallback(async (): Promise<void> => {
    try {
      await clearAllTransactions();

      // Background syncs
      emitDbUpdated();
      syncWidgetBalance();

      if (__DEV__) {
        console.log('[useTransactionActions] 🗑 All transactions cleared');
      }
    } catch (err) {
      console.error('[useTransactionActions] ❌ Clear all failed:', err);
      throw err;
    }
  }, []);

  return {
    saveTransaction,
    editTransaction,
    loadRecent,
    removeTransaction,
    clearAll,
    saveStatus,
    saveError,
  };
}
