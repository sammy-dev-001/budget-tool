// ============================================================
// screens/DashboardScreen.tsx
// Budget Tool — Analytics Dashboard with Sparkline
// ============================================================

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  Animated,
  RefreshControl,
  Dimensions,
  DeviceEventEmitter,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  fetchSummaryStats,
  fetchDailySpending,
  fetchTodayTransactions,
  SummaryStats,
  CategoryStat,
  DailySpend,
  TransactionRow,
} from '../db';
import { EVENTS } from '../events';
import {
  Colors, Typography, Radius, Shadows,
  CATEGORY_ICONS, categoryColor, formatNGN,
} from '../theme';
import { RootNavigationProp } from '../types/navigation';

const SCREEN_W = Dimensions.get('window').width;
type Period = 'today' | 'week' | 'month' | 'all';

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

function getPeriodDates(period: Period): { from?: string; to?: string } {
  const now = new Date();
  const to  = now.toISOString();

  if (period === 'today') {
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    return { from: from.toISOString(), to };
  }
  if (period === 'week') {
    const from = new Date(now);
    from.setDate(from.getDate() - 7);
    return { from: from.toISOString(), to };
  }
  if (period === 'month') {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: from.toISOString(), to };
  }
  return {};
}

// ─────────────────────────────────────────────────────────────
// SUB: Animated number counter
// ─────────────────────────────────────────────────────────────

function Counter({ value, style }: { value: string; style?: object }) {
  const fade  = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    fade.setValue(0);
    slide.setValue(10);
    Animated.parallel([
      Animated.timing(fade,  { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.spring(slide, { toValue: 0, tension: 200, friction: 20, useNativeDriver: true }),
    ]).start();
  }, [value]);

  return (
    <Animated.Text style={[style, { opacity: fade, transform: [{ translateY: slide }] }]}>
      {value}
    </Animated.Text>
  );
}

// ─────────────────────────────────────────────────────────────
// SUB: 7-day Sparkline
// ─────────────────────────────────────────────────────────────

const SPARK_H = 64;
const SPARK_PAD = 4;

function Sparkline({ data }: { data: DailySpend[] }) {
  const anims = useRef(data.map(() => new Animated.Value(0))).current;
  const maxVal = Math.max(...data.map((d) => d.total), 1);

  useEffect(() => {
    const animations = anims.map((anim, i) =>
      Animated.timing(anim, {
        toValue: data[i].total / maxVal,
        duration: 450,
        delay: i * 50,
        useNativeDriver: false,
      })
    );
    Animated.parallel(animations).start();
    return () => { anims.forEach((a) => a.setValue(0)); };
  }, [data]);

  const barW = ((SCREEN_W - 64) / data.length) - 4;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <View style={sparkStyles.container}>
      <View style={sparkStyles.barsRow}>
        {data.map((d, i) => {
          const isToday = d.day === today;
          const barColor = isToday ? Colors.accent : Colors.surface3;
          const barHeight = anims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [2, SPARK_H - SPARK_PAD * 2],
          });

          return (
            <View key={d.day} style={sparkStyles.barWrapper}>
              <View style={sparkStyles.barTrack}>
                <Animated.View
                  style={[
                    sparkStyles.barFill,
                    { width: barW, height: barHeight, backgroundColor: barColor },
                  ]}
                />
              </View>
              <Text style={[sparkStyles.dayLabel, isToday && { color: Colors.accentLight }]}>
                {new Date(d.day + 'T12:00:00').toLocaleDateString('en', { weekday: 'narrow' })}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const sparkStyles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: SPARK_H,
    gap: 4,
    paddingHorizontal: 4,
  },
  barWrapper: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  barFill: {
    borderRadius: 4,
  },
  dayLabel: {
    ...Typography.xs,
    color: Colors.textMuted,
    fontWeight: '600',
  },
});

// ─────────────────────────────────────────────────────────────
// SUB: Stat tile
// ─────────────────────────────────────────────────────────────

function StatTile({
  label, amount, color, dimColor, icon,
}: {
  label: string; amount: number; color: string; dimColor: string; icon: string;
}) {
  return (
    <View style={[tileStyles.tile, { backgroundColor: dimColor, borderColor: color + '50' }]}>
      <Text style={tileStyles.icon}>{icon}</Text>
      <Text style={[tileStyles.label, { color: Colors.textMuted }]}>{label}</Text>
      <Counter value={formatNGN(amount, true)} style={[tileStyles.amount, { color }]} />
    </View>
  );
}

const tileStyles = StyleSheet.create({
  tile: {
    flex: 1,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1,
    gap: 4,
  },
  icon:   { fontSize: 20, marginBottom: 4 },
  label:  { ...Typography.xs, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  amount: { ...Typography.lg, fontWeight: '800', letterSpacing: -0.5 },
});

// ─────────────────────────────────────────────────────────────
// SUB: Category bar
// ─────────────────────────────────────────────────────────────

function CategoryBar({
  stat, maxAmount, delay,
}: {
  stat: CategoryStat; maxAmount: number; delay: number;
}) {
  const barAnim = useRef(new Animated.Value(0)).current;
  const pct = maxAmount > 0 ? stat.total / maxAmount : 0;
  const col = categoryColor(stat.category);

  useEffect(() => {
    Animated.timing(barAnim, { toValue: pct, duration: 550, delay, useNativeDriver: false }).start();
    return () => barAnim.setValue(0);
  }, [pct, delay]);

  const barWidth = barAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={catStyles.row}>
      <View style={catStyles.labelRow}>
        <Text style={catStyles.icon}>{CATEGORY_ICONS[stat.category] ?? '📌'}</Text>
        <Text style={catStyles.name} numberOfLines={1}>{stat.category}</Text>
        <Text style={catStyles.count}>{stat.count}×</Text>
        <Text style={[catStyles.amount, { color: col }]}>{formatNGN(stat.total, true)}</Text>
      </View>
      <View style={catStyles.track}>
        <Animated.View style={[catStyles.fill, { width: barWidth, backgroundColor: col }]} />
      </View>
    </View>
  );
}

const catStyles = StyleSheet.create({
  row:      { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  icon:     { fontSize: 15 },
  name:     { flex: 1, ...Typography.sm, fontWeight: '600', color: Colors.text },
  count:    { ...Typography.xs, color: Colors.textMuted, fontWeight: '600', marginRight: 2 },
  amount:   { ...Typography.sm, fontWeight: '800' },
  track:    { height: 10, backgroundColor: Colors.border, borderRadius: Radius.full, overflow: 'hidden' },
  fill:     { height: '100%', borderRadius: Radius.full },
});

// ─────────────────────────────────────────────────────────────
// SUB: Today transaction row (mini)
// ─────────────────────────────────────────────────────────────

function TodayRow({ item }: { item: TransactionRow }) {
  const isExp = item.type === 'expense';
  const col   = categoryColor(item.category);
  return (
    <View style={todayStyles.row}>
      <View style={[todayStyles.dot, { backgroundColor: col }]} />
      <Text style={todayStyles.desc} numberOfLines={1}>{item.raw || item.category}</Text>
      <Text style={[todayStyles.amount, { color: isExp ? Colors.expense : Colors.income }]}>
        {isExp ? '−' : '+'}{formatNGN(item.amount, true)}
      </Text>
    </View>
  );
}

const todayStyles = StyleSheet.create({
  row:    { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 8 },
  dot:    { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  desc:   { flex: 1, ...Typography.sm, color: Colors.text, fontWeight: '500' },
  amount: { ...Typography.sm, fontWeight: '700' },
});

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────

const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week',  label: '7 Days' },
  { key: 'month', label: 'Month' },
  { key: 'all',   label: 'All' },
];

export default function DashboardScreen() {
  const navigation  = useNavigation<RootNavigationProp>();

  const [period,     setPeriod]     = useState<Period>('month');
  const [stats,      setStats]      = useState<SummaryStats | null>(null);
  const [sparkData,  setSparkData]  = useState<DailySpend[]>([]);
  const [todayTxns,  setTodayTxns]  = useState<TransactionRow[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Hero pulse for positive balance
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const startPulse = (isPositive: boolean) => {
    if (!isPositive) return;
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.03, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1,    duration: 900, useNativeDriver: true }),
      ])
    ).start();
  };

  const loadAll = useCallback(async (p: Period) => {
    const { from, to } = getPeriodDates(p);
    try {
      const [s, spark, today] = await Promise.all([
        fetchSummaryStats(from, to),
        fetchDailySpending(7),
        fetchTodayTransactions(),
      ]);
      setStats(s);
      setSparkData(spark);
      setTodayTxns(today);
      startPulse(s.netBalance >= 0);
    } catch (err) {
      console.error('[Dashboard] load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Initial load
    setLoading(true);
    loadAll(period);

    // Listen for background updates
    const sub = DeviceEventEmitter.addListener(EVENTS.DB_UPDATED, () => {
      loadAll(period);
    });
    return () => sub.remove();
  }, [period, loadAll]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadAll(period);
  }, [period, loadAll]);

  const isPositive = (stats?.netBalance ?? 0) >= 0;
  const heroColor  = isPositive ? Colors.income : Colors.expense;
  const maxCat     = stats?.categoryBreakdown.reduce((m, c) => Math.max(m, c.total), 0) ?? 0;

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} colors={[Colors.accent]} />
        }
      >
        {/* ── Period picker ──────────────────────────────── */}
        <View style={styles.periodRow}>
          {PERIODS.map(({ key, label }) => (
            <TouchableOpacity
              key={key}
              style={[styles.periodChip, period === key && styles.periodChipActive]}
              onPress={() => { setPeriod(key); setLoading(true); }}
              activeOpacity={0.7}
            >
              <Text style={[styles.periodLabel, period === key && styles.periodLabelActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.accent} />
          </View>
        ) : (
          <>
            {/* ── Hero card ──────────────────────────────── */}
            <Animated.View
              style={[
                styles.heroCard,
                { borderColor: heroColor + '50' },
                { transform: [{ scale: pulseAnim }] },
              ]}
            >
              <Text style={styles.heroLabel}>
                {period === 'today' ? "Today's Balance" : period === 'week' ? '7-Day Balance' : period === 'month' ? "This Month" : 'All-Time'}
              </Text>
              <Counter
                value={`${isPositive ? '+' : '−'}${formatNGN(stats?.netBalance ?? 0, true)}`}
                style={[styles.heroAmount, { color: heroColor }]}
              />
              <Text style={styles.heroSub}>
                {stats?.transactionCount ?? 0} transaction{(stats?.transactionCount ?? 0) !== 1 ? 's' : ''}
              </Text>
            </Animated.View>

            {/* ── Tiles ─────────────────────────────────── */}
            <View style={styles.tilesRow}>
              <StatTile
                label="Income"
                amount={stats?.totalIncome ?? 0}
                color={Colors.income}
                dimColor={Colors.incomeDim}
                icon="↑"
              />
              <StatTile
                label="Expenses"
                amount={stats?.totalExpenses ?? 0}
                color={Colors.expense}
                dimColor={Colors.expenseDim}
                icon="↓"
              />
            </View>

            {/* ── 7-day sparkline ───────────────────────── */}
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <Text style={styles.sectionTitle}>7-Day Spend</Text>
                <Text style={styles.sectionSub}>Expenses only</Text>
              </View>
              {sparkData.length > 0 ? (
                <Sparkline data={sparkData} />
              ) : (
                <Text style={styles.emptyHint}>No data yet</Text>
              )}
            </View>

            {/* ── Today's transactions ──────────────────── */}
            {period === 'today' && (
              <View style={styles.section}>
                <View style={styles.sectionRow}>
                  <Text style={styles.sectionTitle}>Today's Log</Text>
                  <TouchableOpacity onPress={() => navigation.navigate('AllTransactions')}>
                    <Text style={styles.sectionLink}>See all →</Text>
                  </TouchableOpacity>
                </View>
                {todayTxns.length === 0 ? (
                  <Text style={styles.emptyHint}>Nothing logged yet today</Text>
                ) : (
                  todayTxns.slice(0, 8).map((t) => <TodayRow key={t.id} item={t} />)
                )}
              </View>
            )}

            {/* ── Category breakdown ────────────────────── */}
            {(stats?.categoryBreakdown.length ?? 0) > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionRow}>
                  <Text style={styles.sectionTitle}>By Category</Text>
                  <Text style={styles.sectionSub}>Expenses</Text>
                </View>
                {stats!.categoryBreakdown.map((cat, i) => (
                  <CategoryBar
                    key={cat.category}
                    stat={cat}
                    maxAmount={maxCat}
                    delay={i * 60}
                  />
                ))}
                {/* Top spend callout */}
                {stats!.categoryBreakdown.length > 0 && (
                  <View style={styles.topSpend}>
                    <Text style={styles.topSpendText}>
                      🏆 Most spent on{' '}
                      <Text style={{ color: categoryColor(stats!.categoryBreakdown[0].category), fontWeight: '700' }}>
                        {stats!.categoryBreakdown[0].category}
                      </Text>
                      {' '}({formatNGN(stats!.categoryBreakdown[0].total, true)})
                    </Text>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.emptySection}>
                <Text style={styles.emptyIcon}>📊</Text>
                <Text style={styles.emptyText}>No expense data for this period</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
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
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },

  // ── Period picker ─────────────────────────────────────────
  periodRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 18,
  },
  periodChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  periodChipActive: {
    backgroundColor: Colors.accentDim,
    borderColor: Colors.accent + '80',
  },
  periodLabel: {
    ...Typography.xs,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  periodLabelActive: {
    color: Colors.accentLight,
  },

  // ── Hero card ─────────────────────────────────────────────
  heroCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 24,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1.5,
    ...Shadows.md,
  },
  heroLabel: {
    ...Typography.xs,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  heroAmount: {
    ...Typography.xxl,
    fontWeight: '900',
  },
  heroSub: {
    ...Typography.sm,
    color: Colors.textMuted,
    marginTop: 6,
  },

  // ── Tiles ─────────────────────────────────────────────────
  tilesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },

  // ── Section ───────────────────────────────────────────────
  section: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
    marginBottom: 14,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    ...Typography.base,
    fontWeight: '700',
    color: Colors.text,
  },
  sectionSub: {
    ...Typography.xs,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  sectionLink: {
    ...Typography.xs,
    color: Colors.accent,
    fontWeight: '700',
  },

  // ── Top spend ─────────────────────────────────────────────
  topSpend: {
    backgroundColor: Colors.surface2,
    borderRadius: Radius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 4,
  },
  topSpendText: {
    ...Typography.sm,
    color: Colors.textSub,
  },

  // ── Loading / Empty ───────────────────────────────────────
  loadingBox: {
    marginTop: 60,
    alignItems: 'center',
  },
  emptySection: {
    alignItems: 'center',
    marginTop: 20,
    gap: 8,
  },
  emptyIcon: {
    fontSize: 40,
  },
  emptyText: {
    ...Typography.base,
    color: Colors.textSub,
    fontWeight: '600',
  },
  emptyHint: {
    ...Typography.sm,
    color: Colors.textMuted,
    textAlign: 'center',
  },
});
