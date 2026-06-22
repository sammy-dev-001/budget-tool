// ============================================================
// screens/AllTransactionsScreen.tsx
// Budget Tool — Full chronological transaction history
// ============================================================
//
// Features:
//  • Grouped by date (Today / Yesterday / date)
//  • Pull-to-refresh with infinite scroll (pagination)
//  • Per-row category badge + direction indicator
//  • Swipe-to-delete (reuse SwipeableTransaction)
//  • Sticky date headers
//  • Filter strip: All | Income | Expense
// ============================================================

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Animated,
  PanResponder,
  DeviceEventEmitter,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../types/navigation';
import { fetchTransactionsPaginated, TransactionRow } from '../db';
import { useTransactionActions } from '../hooks/useTransactionActions';
import { EVENTS } from '../events';
import { Colors, Typography, Radius, CATEGORY_ICONS, categoryColor, formatNGN } from '../theme';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

type FilterType = 'all' | 'income' | 'expense';

interface DateSection {
  title: string;
  data: TransactionRow[];
}

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

function dateLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function groupByDate(rows: TransactionRow[]): DateSection[] {
  const map = new Map<string, TransactionRow[]>();
  for (const row of rows) {
    const label = dateLabel(row.date);
    if (!map.has(label)) map.set(label, []);
    map.get(label)!.push(row);
  }
  return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
}

// ─────────────────────────────────────────────────────────────
// SWIPEABLE ROW
// ─────────────────────────────────────────────────────────────

const SWIPE_THRESHOLD = 90;

function SwipeableRow({
  item,
  onDelete,
  onEdit,
}: {
  item: TransactionRow;
  onDelete: (id: number) => void;
  onEdit: (id: number) => void;
}) {
  const isExpense = item.type === 'expense';
  const translateX = useRef(new Animated.Value(0)).current;
  const revealOpacity = useRef(new Animated.Value(0)).current;
  const catColor = categoryColor(item.category);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dy) < 20,
      onPanResponderMove: (_, g) => {
        // Allow swipe left only
        const dx = Math.min(g.dx, 0);
        translateX.setValue(dx);
        revealOpacity.setValue(Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1));
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx < -SWIPE_THRESHOLD) {
          Animated.timing(translateX, { toValue: -350, duration: 200, useNativeDriver: true }).start(() =>
            onDelete(item.id)
          );
        } else {
          Animated.parallel([
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true }),
            Animated.timing(revealOpacity, { toValue: 0, duration: 150, useNativeDriver: true }),
          ]).start();
        }
      },
    })
  ).current;

  return (
    <View style={styles.rowOuter}>
      {/* Delete reveal */}
      <Animated.View style={[styles.deleteReveal, { opacity: revealOpacity }]}>
        <Text style={styles.deleteRevealText}>🗑</Text>
      </Animated.View>

      {/* Swipeable card */}
      <Animated.View style={{ transform: [{ translateX }] }} {...pan.panHandlers}>
        <TouchableOpacity activeOpacity={0.7} onPress={() => onEdit(item.id)}>
          <View style={styles.transactionRow}>
            {/* Category accent bar */}
            <View style={[styles.accentBar, { backgroundColor: catColor }]} />

            {/* Icon */}
            <View style={[styles.iconBadge, { backgroundColor: catColor + '20' }]}>
              <Text style={styles.iconText}>{CATEGORY_ICONS[item.category] ?? '📌'}</Text>
            </View>

            {/* Middle */}
            <View style={styles.rowMiddle}>
              <Text style={styles.rowDesc} numberOfLines={1}>
                {item.raw || item.category}
              </Text>
              <Text style={styles.rowMeta}>
                {item.category}
                {'  ·  '}
                {new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>

            {/* Amount */}
            <View style={styles.rowRight}>
              <Text
                style={[
                  styles.rowAmount,
                  { color: isExpense ? Colors.expense : Colors.income },
                ]}
              >
                {isExpense ? '−' : '+'}{formatNGN(item.amount, true)}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────

const PAGE_SIZE = 60;

export default function AllTransactionsScreen() {
  const navigation = useNavigation<RootNavigationProp>();
  const [rows, setRows]           = useState<TransactionRow[]>([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore]     = useState(true);
  const [filter, setFilter]       = useState<FilterType>('all');
  const offsetRef = useRef(0);
  const { removeTransaction }     = useTransactionActions();

  const loadPage = useCallback(async (reset = false) => {
    const offset = reset ? 0 : offsetRef.current;
    try {
      const page = await fetchTransactionsPaginated(PAGE_SIZE, offset);
      if (reset) {
        setRows(page);
        offsetRef.current = page.length;
      } else {
        setRows((prev) => [...prev, ...page]);
        offsetRef.current += page.length;
      }
      setHasMore(page.length === PAGE_SIZE);
    } catch (err) {
      console.error('[AllTransactions] load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    loadPage(true);

    const sub = DeviceEventEmitter.addListener(EVENTS.DB_UPDATED, () => {
      loadPage(true);
    });
    return () => sub.remove();
  }, [loadPage]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadPage(true);
  }, [loadPage]);

  const onEndReached = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    loadPage(false);
  }, [loadingMore, hasMore, loadPage]);

  const handleDelete = useCallback((id: number) => {
    Alert.alert('Delete Transaction', 'Remove this entry permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeTransaction(id);
          setRows((prev) => prev.filter((r) => r.id !== id));
        },
      },
    ]);
  }, [removeTransaction]);

  // ── Filtered + grouped ───────────────────────────────────
  const filteredRows = filter === 'all' ? rows : rows.filter((r) => r.type === filter);
  const sections = groupByDate(filteredRows);

  // ── Render helpers ───────────────────────────────────────
  const renderItem = useCallback(
    ({ item }: { item: TransactionRow }) => (
      <SwipeableRow 
        item={item} 
        onDelete={handleDelete} 
        onEdit={(id) => navigation.navigate('EditTransaction', { transactionId: id })}
      />
    ),
    [handleDelete, navigation]
  );

  const renderSectionHeader = useCallback(
    ({ section: { title } }: { section: DateSection }) => (
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionHeaderText}>{title}</Text>
      </View>
    ),
    []
  );

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      {/* ── Filter strip ──────────────────────────────── */}
      <View style={styles.filterStrip}>
        {(['all', 'income', 'expense'] as FilterType[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, filter === f && getFilterChipActiveStyle(f)]}
            onPress={() => setFilter(f)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterLabel, filter === f && getFilterLabelActiveStyle(f)]}>
              {f === 'all' ? 'All' : f === 'income' ? '↑ Income' : '↓ Expense'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading && rows.length === 0 ? (
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color={Colors.accent} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled
          onEndReached={onEndReached}
          onEndReachedThreshold={0.3}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.accent}
              colors={[Colors.accent]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🧾</Text>
              <Text style={styles.emptyTitle}>No transactions yet</Text>
              <Text style={styles.emptyHint}>
                Use the + button or widget to log your first one
              </Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator size="small" color={Colors.accent} style={{ marginVertical: 16 }} />
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────

const filterBgMap: Record<FilterType, string> = {
  all:     Colors.accentDim,
  income:  Colors.incomeDim,
  expense: Colors.expenseDim,
};
const filterColorMap: Record<FilterType, string> = {
  all:     Colors.accentLight,
  income:  Colors.income,
  expense: Colors.expense,
};

const getFilterChipActiveStyle = (f: FilterType) => ({
  backgroundColor: filterBgMap[f],
  borderColor: filterColorMap[f] + '60',
});

const getFilterLabelActiveStyle = (f: FilterType) => ({
  color: filterColorMap[f],
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },

  // ── Filter ───────────────────────────────────────────────
  filterStrip: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  filterChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: Radius.full,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  filterLabel: {
    ...Typography.sm,
    fontWeight: '600',
    color: Colors.textSub,
  },

  // ── List ─────────────────────────────────────────────────
  listContent: {
    paddingBottom: 32,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 6,
    backgroundColor: Colors.bg,
  },
  sectionHeaderText: {
    ...Typography.xs,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },

  // ── Row ──────────────────────────────────────────────────
  rowOuter: {
    position: 'relative',
    overflow: 'hidden',
    marginHorizontal: 12,
    marginBottom: 4,
    borderRadius: Radius.md,
  },
  deleteReveal: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 70,
    backgroundColor: Colors.expenseDark,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  deleteRevealText: {
    fontSize: 22,
  },
  transactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    overflow: 'hidden',
    paddingRight: 16,
    paddingVertical: 12,
  },
  accentBar: {
    width: 3,
    alignSelf: 'stretch',
    marginRight: 12,
    borderRadius: 99,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: Radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconText: {
    fontSize: 18,
  },
  rowMiddle: {
    flex: 1,
  },
  rowDesc: {
    ...Typography.base,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 3,
  },
  rowMeta: {
    ...Typography.xs,
    color: Colors.textMuted,
  },
  rowRight: {
    alignItems: 'flex-end',
  },
  rowAmount: {
    ...Typography.md,
    fontWeight: '700',
  },

  // ── Loading / Empty ──────────────────────────────────────
  loadingCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    paddingTop: 80,
    alignItems: 'center',
    gap: 10,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  emptyTitle: {
    ...Typography.md,
    fontWeight: '700',
    color: Colors.textSub,
  },
  emptyHint: {
    ...Typography.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: 32,
    lineHeight: 18,
  },
});
