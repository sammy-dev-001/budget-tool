// ============================================================
// screens/InboxScreen.tsx
// Budget Tool — Premium Inbox / Entity List
// ============================================================

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  Animated,
  DeviceEventEmitter,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../types/navigation';
import {
  fetchInboxEntities,
  fetchUncategorizedTransactions,
  fetchNetBalance,
  InboxEntityRow,
  TransactionRow,
} from '../db';
import { EVENTS } from '../events';
import {
  Colors, Typography, Radius, Shadows,
  avatarColor, getInitials, formatNGN,
} from '../theme';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

interface DisplayRow {
  key: string;
  entityName: string;
  subtitle: string;
  netBalance: number;
  latestDate?: string;
  isUncategorized?: boolean;
}

// ─────────────────────────────────────────────────────────────
// SUB: Animated balance counter
// ─────────────────────────────────────────────────────────────

function BalanceHeader({ netBalance }: { netBalance: number | null }) {
  const slideAnim = useRef(new Animated.Value(8)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (netBalance === null) return;
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 180, friction: 18, useNativeDriver: true }),
    ]).start();
  }, [netBalance]);

  const isPositive = (netBalance ?? 0) >= 0;
  const glowColor  = isPositive ? Colors.incomeGlow : Colors.expenseGlow;
  const textColor  = isPositive ? Colors.income : Colors.expense;

  return (
    <View style={styles.balanceHeader}>
      <Text style={styles.balanceLabel}>Net Balance</Text>
      {netBalance === null ? (
        <ActivityIndicator size="small" color={Colors.accent} style={{ marginTop: 4 }} />
      ) : (
        <Animated.View
          style={[
            styles.balanceChip,
            { backgroundColor: glowColor, borderColor: textColor + '40' },
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <Text style={[styles.balanceAmount, { color: textColor }]}>
            {isPositive ? '↑ ' : '↓ '}
            {formatNGN(netBalance, true)}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// SUB: Entity row
// ─────────────────────────────────────────────────────────────

function EntityRow({
  item,
  onPress,
}: {
  item: DisplayRow;
  onPress: () => void;
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const color     = avatarColor(item.entityName || '?');
  const isPos     = item.netBalance > 0;
  const isNeg     = item.netBalance < 0;
  const balColor  = isPos ? Colors.income : isNeg ? Colors.expense : Colors.textSub;

  const onPressIn  = () => Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true, speed: 30 }).start();
  const onPressOut = () => Animated.spring(scaleAnim, { toValue: 1,    useNativeDriver: true, speed: 30 }).start();

  const latestTime = item.latestDate
    ? new Date(item.latestDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
    : '';

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={styles.entityRow}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        activeOpacity={1}
        accessibilityRole="button"
        accessibilityLabel={`Open ${item.entityName}`}
      >
        {/* Left accent stripe */}
        <View style={[styles.rowAccent, { backgroundColor: balColor + '60' }]} />

        {/* Avatar */}
        <View style={[styles.avatar, { backgroundColor: color }]}>
          <Text style={styles.avatarText}>
            {item.isUncategorized ? '📌' : getInitials(item.entityName)}
          </Text>
        </View>

        {/* Middle */}
        <View style={styles.rowMiddle}>
          <Text style={styles.entityName} numberOfLines={1}>
            {item.entityName}
          </Text>
          <Text style={styles.entitySubtitle} numberOfLines={1}>
            {item.subtitle}
          </Text>
        </View>

        {/* Right */}
        <View style={styles.rowRight}>
          <Text style={[styles.rowBalance, { color: balColor }]}>
            {isPos ? '+' : isNeg ? '−' : ''}
            {formatNGN(item.netBalance, true)}
          </Text>
          {latestTime ? (
            <Text style={styles.rowDate}>{latestTime}</Text>
          ) : null}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────

export default function InboxScreen() {
  const navigation   = useNavigation<RootNavigationProp>();

  const [rows,       setRows]       = useState<DisplayRow[]>([]);
  const [netBalance, setNetBalance] = useState<number | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // FAB pop-in
  const fabScale = useRef(new Animated.Value(0)).current;

  const loadData = useCallback(async () => {
    try {
      const [entities, uncategorized, net]: [InboxEntityRow[], TransactionRow[], number] =
        await Promise.all([
          fetchInboxEntities(),
          fetchUncategorizedTransactions(),
          fetchNetBalance(),
        ]);

      setNetBalance(net);

      const entityRows: DisplayRow[] = entities.map((e) => ({
        key:         e.entityName,
        entityName:  e.entityName,
        subtitle:    e.latestTransactionRaw,
        netBalance:  e.netBalance,
        latestDate:  e.latestTransactionDate,
      }));

      if (uncategorized.length > 0) {
        const net = uncategorized.reduce(
          (acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount),
          0
        );
        entityRows.push({
          key:              '__uncategorized__',
          entityName:       'Unnamed Entries',
          subtitle:         `${uncategorized.length} untagged transaction${uncategorized.length > 1 ? 's' : ''}`,
          netBalance:       net,
          isUncategorized:  true,
        });
      }

      setRows(entityRows);
    } catch (err) {
      console.error('[InboxScreen] Failed to fetch:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Initial load + animate FAB
    loadData().then(() => {
      Animated.spring(fabScale, {
        toValue: 1,
        tension: 120,
        friction: 10,
        useNativeDriver: true,
      }).start();
    });

    // Listen for background updates
    const sub = DeviceEventEmitter.addListener(EVENTS.DB_UPDATED, () => {
      loadData();
    });
    return () => sub.remove();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const handlePress = useCallback(
    (row: DisplayRow) => {
      navigation.navigate('EntityChat', {
        entityName: row.isUncategorized ? '' : row.entityName,
      });
    },
    [navigation]
  );

  const renderItem = useCallback(
    ({ item }: { item: DisplayRow }) => (
      <EntityRow item={item} onPress={() => handlePress(item)} />
    ),
    [handlePress]
  );

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────

  if (loading && rows.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        ListHeaderComponent={<BalanceHeader netBalance={netBalance} />}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.accent}
            colors={[Colors.accent]}
          />
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>💸</Text>
            <Text style={styles.emptyTitle}>No transactions yet</Text>
            <Text style={styles.emptyHint}>
              Tap the + button below, or press one of the widget actions on your home screen.
            </Text>
          </View>
        }
      />

      {/* ── Floating Action Button ─────────────────────── */}
      <Animated.View style={[styles.fabContainer, { transform: [{ scale: fabScale }] }]}>
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('QuickAdd')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Add new transaction"
        >
          <Text style={styles.fabIcon}>+</Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  listContent: {
    paddingBottom: 100,
    flexGrow: 1,
  },

  // ── Balance header ──────────────────────────────────────
  balanceHeader: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    alignItems: 'flex-start',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    marginBottom: 6,
  },
  balanceLabel: {
    ...Typography.xs,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  balanceChip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  balanceAmount: {
    ...Typography.md,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  // ── Entity row ──────────────────────────────────────────
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    marginHorizontal: 12,
    borderRadius: Radius.md,
    overflow: 'hidden',
    paddingRight: 14,
    paddingVertical: 12,
  },
  rowAccent: {
    width: 3,
    alignSelf: 'stretch',
    marginRight: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  rowMiddle: {
    flex: 1,
    marginRight: 8,
  },
  entityName: {
    ...Typography.md,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 3,
    textTransform: 'capitalize',
  },
  entitySubtitle: {
    ...Typography.sm,
    color: Colors.textSub,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 3,
  },
  rowBalance: {
    ...Typography.base,
    fontWeight: '800',
  },
  rowDate: {
    ...Typography.xs,
    color: Colors.textMuted,
  },

  separator: {
    height: 4,
  },

  // ── Empty state ─────────────────────────────────────────
  emptyContainer: {
    paddingTop: 80,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    fontSize: 52,
    marginBottom: 8,
  },
  emptyTitle: {
    ...Typography.lg,
    fontWeight: '700',
    color: Colors.textSub,
  },
  emptyHint: {
    ...Typography.base,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },

  // ── FAB ─────────────────────────────────────────────────
  fabContainer: {
    position: 'absolute',
    bottom: 28,
    right: 22,
  },
  fab: {
    width: 62,
    height: 62,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.accent,
  },
  fabIcon: {
    fontSize: 34,
    color: '#fff',
    fontWeight: '300',
    lineHeight: 36,
    marginTop: -2,
  },
});
