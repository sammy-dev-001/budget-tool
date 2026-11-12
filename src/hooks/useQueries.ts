import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import {
  fetchSummaryStats,
  fetchDailySpending,
  fetchTodayTransactions,
  fetchAggregatedTotalsByCategory,
  fetchTransactionsPaginated,
  fetchAllCategories,
  fetchRecentTransactions,
  fetchInboxEntities,
  fetchUncategorizedTransactions,
  fetchNetBalance,
  fetchTransactionsByEntity,
} from '../db';

export function useSummaryStats(from?: string, to?: string) {
  return useQuery({
    queryKey: ['summaryStats', from, to],
    queryFn: () => fetchSummaryStats(from, to),
  });
}

export function useDailySpending(days: number = 7) {
  return useQuery({
    queryKey: ['dailySpending', days],
    queryFn: () => fetchDailySpending(days),
  });
}

export function useTodayTransactions() {
  return useQuery({
    queryKey: ['todayTransactions'],
    queryFn: () => fetchTodayTransactions(),
  });
}

export function useAggregatedTotalsByCategory() {
  return useQuery({
    queryKey: ['categoryAggregates'],
    queryFn: () => fetchAggregatedTotalsByCategory(),
  });
}

export function usePaginatedTransactions(limit: number, offset: number, filter: 'all' | 'income' | 'expense') {
  return useQuery({
    queryKey: ['transactions', limit, offset, filter],
    queryFn: () => fetchTransactionsPaginated(limit, offset, filter),
  });
}

export function useInfiniteTransactions(limit: number, filter: 'all' | 'income' | 'expense') {
  return useInfiniteQuery({
    queryKey: ['transactions', 'infinite', limit, filter],
    queryFn: async ({ pageParam = 0 }) => {
      const data = await fetchTransactionsPaginated(limit, pageParam, filter);
      return {
        data,
        nextCursor: data.length === limit ? pageParam + limit : undefined,
      };
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useAllCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => fetchAllCategories(),
  });
}

export function useRecentTransactions(limit: number = 3) {
  return useQuery({
    queryKey: ['recentTransactions', limit],
    queryFn: () => fetchRecentTransactions(limit),
  });
}

export function useInboxEntities() {
  return useQuery({
    queryKey: ['inboxEntities'],
    queryFn: () => fetchInboxEntities(),
  });
}

export function useUncategorizedTransactions() {
  return useQuery({
    queryKey: ['uncategorized'],
    queryFn: () => fetchUncategorizedTransactions(),
  });
}

export function useNetBalance() {
  return useQuery({
    queryKey: ['netBalance'],
    queryFn: () => fetchNetBalance(),
  });
}

export function useEntityTransactions(entityName: string) {
  return useQuery({
    queryKey: ['entityTransactions', entityName],
    queryFn: () => fetchTransactionsByEntity(entityName),
    enabled: !!entityName,
  });
}
