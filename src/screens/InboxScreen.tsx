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
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../types/navigation';
import {
  fetchInboxEntities,
  fetchUncategorizedTransactions,
  fetchNetBalance,
  InboxEntityRow,
  TransactionRow,
} from '../db';
import { useInboxEntities, useUncategorizedTransactions, useNetBalance } from '../hooks/useQueries';
import { EVENTS } from '../events';
import { Typography, Radius, Shadows, avatarColor, getInitials, formatNGN } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  const { colors, isDark } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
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
  const glowColor  = isPositive ? colors.incomeGlow : colors.expenseGlow;
  const textColor  = isPositive ? colors.income : colors.expense;

  return (
    <BlurView
      intensity={isDark ? 60 : 80}
      tint={isDark ? 'dark' : 'light'}
      style={[styles.balanceHeader, { paddingTop: Math.max(insets.top, 16) }]}
    >
      <Text style={styles.balanceLabel}>Net Balance</Text>
      {netBalance === null ? (
        <ActivityIndicator size="small" color={colors.accent} style={{ marginTop: 4 }} />
      ) : (
        <Animated.View
          style={[
            styles.balanceChip,
            { backgroundColor: glowColor, borderColor: textColor + '40' },
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <Text style={[styles.balanceAmount, { color: textColor }]}>
            <Feather name={isPositive ? "arrow-up-right" : "arrow-down-right"} size={16} color={textColor} />
            {' '}{formatNGN(netBalance, true)}
          </Text>
        </Animated.View>
      )}
    </BlurView>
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
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const color     = avatarColor(item.entityName || '?');
  const isPos     = item.netBalance > 0;
  const isNeg     = item.netBalance < 0;
  const balColor  = isPos ? colors.income : isNeg ? colors.expense : colors.textSub;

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
          {item.isUncategorized ? (
            <Feather name="tag" size={20} color="#fff" />
          ) : (
            <Text style={styles.avatarText}>{getInitials(item.entityName)}</Text>
          )}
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
  const { colors, isDark } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const navigation   = useNavigation<RootNavigationProp>();

  const { data: entities = [], isLoading: entitiesLoading, refetch: refetchEntities } = useInboxEntities();
  const { data: uncategorized = [], isLoading: uncatLoading, refetch: refetchUncat } = useUncategorizedTransactions();
  const { data: netBalance = null, isLoading: netLoading, refetch: refetchNet } = useNetBalance();

  const loading = entitiesLoading || uncatLoading || netLoading;
  const [refreshing, setRefreshing] = useState(false);

  const rows = React.useMemo(() => {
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

    return entityRows;
  }, [entities, uncategorized]);

  // FAB pop-in
  const fabScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!loading) {
      Animated.spring(fabScale, {
        toValue: 1,
        tension: 120,
        friction: 10,
        useNativeDriver: true,
      }).start();
    }
  }, [loading]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchEntities(), refetchUncat(), refetchNet()]);
    setRefreshing(false);
  }, [refetchEntities, refetchUncat, refetchNet]);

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
      <View style={styles.container}>
        <BalanceHeader netBalance={netBalance} />
        <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 60 }} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        contentContainerStyle={[styles.listContent, { paddingTop: 120 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressViewOffset={100}
          />
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Feather name="inbox" size={52} color={colors.borderMid} style={{ marginBottom: 8 }} />
            <Text style={styles.emptyTitle}>No transactions yet</Text>
            <Text style={styles.emptyHint}>
              Tap the + button below, or press one of the widget actions on your home screen.
            </Text>
          </View>
        }
      />
      
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <BalanceHeader netBalance={netBalance} />
      </View>

      {/* ── Floating Action Button ─────────────────────── */}
      <Animated.View style={[styles.fabContainer, { transform: [{ scale: fabScale }] }]}>
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('QuickAdd')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Add new transaction"
        >
          <Feather name="plus" size={30} color="#fff" />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────

const getStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  listContent: {
    paddingBottom: 100,
    flexGrow: 1,
  },

  balanceHeader: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    alignItems: 'flex-start',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border + '50',
    backgroundColor: colors.bg + '50',
  },
  balanceLabel: {
    ...Typography.xs,
    fontWeight: '700',
    color: colors.textMuted,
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
    backgroundColor: colors.surface,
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
    color: colors.text,
    marginBottom: 3,
    textTransform: 'capitalize',
  },
  entitySubtitle: {
    ...Typography.sm,
    color: colors.textSub,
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
    color: colors.textMuted,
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
  emptyTitle: {
    ...Typography.lg,
    fontWeight: '700',
    color: colors.textSub,
  },
  emptyHint: {
    ...Typography.base,
    color: colors.textMuted,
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
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.accent,
  },
});
