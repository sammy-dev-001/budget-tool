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
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { RootNavigationProp, AllTransactionsRouteProp } from '../types/navigation';
import * as Haptics from 'expo-haptics';
import { fetchTransactionsPaginated, fetchAllCategories, TransactionRow, CategoryRow } from '../db';
import { useTransactionActions } from '../hooks/useTransactionActions';
import { useInfiniteTransactions, useAllCategories } from '../hooks/useQueries';
import { useQueryClient } from '@tanstack/react-query';
import { EVENTS } from '../events';
import { Typography, Radius, CATEGORY_ICONS, categoryColor, formatNGN } from '../theme';
import { useTheme } from '../theme/ThemeContext';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

type FilterType = 'all' | 'income' | 'expense' | string;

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
  const { colors } = useTheme();
  const styles = getStyles(colors);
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
        <Feather name="trash-2" size={24} color="#fff" />
      </Animated.View>

      {/* Swipeable card */}
      <Animated.View style={{ transform: [{ translateX }] }} {...pan.panHandlers}>
        <TouchableOpacity activeOpacity={0.7} onPress={() => onEdit(item.id)}>
          <View style={styles.transactionRow}>
            {/* Category accent bar */}
            <View style={[styles.accentBar, { backgroundColor: catColor }]} />

            {/* Icon */}
            <View style={[styles.iconBadge, { backgroundColor: catColor + '20' }]}>
              <Feather name={(CATEGORY_ICONS[item.category] as any) || 'tag'} size={18} color={catColor} />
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
                  { color: isExpense ? colors.expense : colors.income },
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
  const { colors, isDark } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const navigation = useNavigation<RootNavigationProp>();
  const route = useRoute<AllTransactionsRouteProp>();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterType>(route.params?.filter || 'all');
  const { removeTransaction } = useTransactionActions();
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading: loading,
    refetch,
    isRefetching,
  } = useInfiniteTransactions(PAGE_SIZE, filter as any);

  const { data: categories = [] } = useAllCategories();

  const rows = React.useMemo(() => {
    return data?.pages.flatMap((page) => page.data) || [];
  }, [data]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(EVENTS.DB_UPDATED, () => {
      refetch();
    });
    return () => sub.remove();
  }, [refetch]);

  const onRefresh = useCallback(() => {
    refetch();
  }, [refetch]);

  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleDelete = useCallback((id: number) => {
    Alert.alert('Delete Transaction', 'Remove this entry permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeTransaction(id);
        },
      },
    ]);
  }, [removeTransaction]);

  // ── Filtered + grouped ───────────────────────────────────
  const sections = groupByDate(rows);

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
      <View style={styles.filterStripWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterStrip}>
          <TouchableOpacity
            style={[styles.filterChip, filter === 'all' && getFilterChipActiveStyle(colors, 'all')]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setFilter('all');
            }}
          >
            <Text style={[styles.filterLabel, filter === 'all' && getFilterLabelActiveStyle(colors, 'all')]}>All</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filter === 'income' && getFilterChipActiveStyle(colors, 'income')]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setFilter('income');
            }}
          >
            <Text style={[styles.filterLabel, filter === 'income' && getFilterLabelActiveStyle(colors, 'income')]}>
              <Feather name="trending-up" size={14} /> Income
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, filter === 'expense' && getFilterChipActiveStyle(colors, 'expense')]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setFilter('expense');
            }}
          >
            <Text style={[styles.filterLabel, filter === 'expense' && getFilterLabelActiveStyle(colors, 'expense')]}>
              <Feather name="trending-down" size={14} /> Expense
            </Text>
          </TouchableOpacity>
          {categories.map((c) => {
            const isActive = filter === c.name;
            const activeBg = isActive ? c.color + '25' : colors.surface;
            const activeBorder = isActive ? c.color : colors.border;
            const activeText = isActive ? c.color : colors.textSub;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.filterChip, { backgroundColor: activeBg as string, borderColor: activeBorder as string }]}
                onPress={() => setFilter(c.name)}
              >
                <Text style={[styles.filterLabel, { color: activeText as string }]}>
                  <Feather name={(c.icon as any) || 'tag'} size={14} /> {c.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading && rows.length === 0 ? (
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color={colors.accent} />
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
              refreshing={isRefetching && !isFetchingNextPage}
              onRefresh={onRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Feather name="file-text" size={48} color={colors.borderMid} style={{ marginBottom: 8 }} />
              <Text style={styles.emptyTitle}>No transactions yet</Text>
              <Text style={styles.emptyHint}>
                Use the + button or widget to log your first one
              </Text>
            </View>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 16 }} />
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

const getFilterChipActiveStyle = (colors: any, f: FilterType) => {
  const filterBgMap: Record<FilterType, string> = {
    all:     colors.accentDim,
    income:  colors.incomeDim,
    expense: colors.expenseDim,
    [f]:     colors.surface2, // fallback
  };
  const filterColorMap: Record<FilterType, string> = {
    all:     colors.accentLight,
    income:  colors.income,
    expense: colors.expense,
    [f]:     colors.text, // fallback
  };
  return {
    backgroundColor: filterBgMap[f] || colors.surface2,
    borderColor: (filterColorMap[f] || colors.border) + '60',
  };
};

const getFilterLabelActiveStyle = (colors: any, f: FilterType) => {
  const filterColorMap: Record<FilterType, string> = {
    all:     colors.accentLight,
    income:  colors.income,
    expense: colors.expense,
    [f]:     colors.text, // fallback
  };
  return {
    color: filterColorMap[f] || colors.text,
  };
};

const getStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  // ── Filter ───────────────────────────────────────────────
  filterStripWrapper: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  filterStrip: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterLabel: {
    ...Typography.sm,
    fontWeight: '600',
    color: colors.textSub,
  },

  // ── List ─────────────────────────────────────────────────
  listContent: {
    paddingBottom: 32,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 6,
    backgroundColor: colors.bg,
  },
  sectionHeaderText: {
    ...Typography.xs,
    fontWeight: '700',
    color: colors.textMuted,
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
    backgroundColor: colors.expenseDark,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  transactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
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
  rowMiddle: {
    flex: 1,
  },
  rowDesc: {
    ...Typography.base,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 3,
  },
  rowMeta: {
    ...Typography.xs,
    color: colors.textMuted,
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
  emptyTitle: {
    ...Typography.md,
    fontWeight: '700',
    color: colors.textSub,
  },
  emptyHint: {
    ...Typography.sm,
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: 32,
    lineHeight: 18,
  },
});
