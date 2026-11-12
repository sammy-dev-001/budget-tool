// ============================================================
// screens/DashboardScreen.tsx
// Budget Tool — Analytics Dashboard with React Query & Reanimated
// ============================================================

import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withRepeat,
} from 'react-native-reanimated';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

import {
  useSummaryStats,
  useDailySpending,
  useTodayTransactions,
  useAggregatedTotalsByCategory,
} from '../hooks/useQueries';
import { TransactionRow, CategoryTotal } from '../db';
import { Typography, Radius, Shadows, CATEGORY_ICONS, categoryColor, formatNGN } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { RootNavigationProp } from '../types/navigation';
import { CategoryPickerModal } from '../components/CategoryPickerModal';

const SCREEN_W = Dimensions.get('window').width;
type Period = 'today' | 'week' | 'month' | 'all';
export interface ChartSlice { category: string; total: number; }

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

function getPeriodDates(period: Period, offsetMonths: number = 0): { from?: string; to?: string } {
  const now = new Date();
  
  if (period === 'today') {
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    return { from: from.toISOString(), to: now.toISOString() };
  }
  if (period === 'week') {
    const from = new Date(now);
    from.setDate(from.getDate() - 7);
    return { from: from.toISOString(), to: now.toISOString() };
  }
  if (period === 'month') {
    const target = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
    const endOfTarget = new Date(target.getFullYear(), target.getMonth() + 1, 0, 23, 59, 59);
    return { from: target.toISOString(), to: endOfTarget.toISOString() };
  }
  return {};
}

// ─────────────────────────────────────────────────────────────
// SUB: Animated number counter
// ─────────────────────────────────────────────────────────────

function Counter({ value, style }: { value: string; style?: object }) {
  const fade = useSharedValue(0);
  const slide = useSharedValue(10);

  useEffect(() => {
    fade.value = 0;
    slide.value = 10;
    fade.value = withTiming(1, { duration: 350 });
    slide.value = withSpring(0, { damping: 12, stiffness: 100 });
  }, [value]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateY: slide.value }],
  }));

  return (
    <Animated.Text style={[style, animatedStyle]}>
      {value}
    </Animated.Text>
  );
}

// ─────────────────────────────────────────────────────────────
// SUB: 7-day Sparkline
// ─────────────────────────────────────────────────────────────

const SPARK_H = 64;
const SPARK_PAD = 4;

function SparklineBar({ total, maxVal, isToday, barW, delay }: { total: number, maxVal: number, isToday: boolean, barW: number, delay: number }) {
  const { colors } = useTheme();
  const sparkStyles = getSparkStyles(colors);
  const heightAnim = useSharedValue(2);
  
  useEffect(() => {
    const targetH = maxVal > 0 ? (total / maxVal) * (SPARK_H - SPARK_PAD * 2) : 2;
    setTimeout(() => {
      heightAnim.value = withTiming(Math.max(2, targetH), { duration: 450 });
    }, delay);
  }, [total, maxVal]);

  const style = useAnimatedStyle(() => ({
    height: heightAnim.value,
  }));

  return (
    <View style={sparkStyles.barTrack}>
      <Animated.View style={[sparkStyles.barFill, style, { width: barW, backgroundColor: isToday ? colors.accent : colors.surface3 }]} />
    </View>
  );
}

function Sparkline({ data }: { data: {day: string, total: number}[] }) {
  const { colors } = useTheme();
  const sparkStyles = getSparkStyles(colors);
  const maxVal = Math.max(...data.map((d) => d.total), 1);
  const barW = ((SCREEN_W - 64) / data.length) - 4;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <View style={sparkStyles.container}>
      <View style={sparkStyles.barsRow}>
        {data.map((d, i) => (
          <View key={d.day} style={sparkStyles.barWrapper}>
            <SparklineBar total={d.total} maxVal={maxVal} isToday={d.day === today} barW={barW} delay={i * 50} />
            <Text style={[sparkStyles.dayLabel, d.day === today && { color: colors.accentLight }]}>
              {new Date(d.day + 'T12:00:00').toLocaleDateString('en', { weekday: 'narrow' })}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const getSparkStyles = (colors: any) => StyleSheet.create({
  container: { marginTop: 8 },
  barsRow: { flexDirection: 'row', alignItems: 'flex-end', height: SPARK_H, gap: 4, paddingHorizontal: 4 },
  barWrapper: { flex: 1, alignItems: 'center', gap: 4 },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  barFill: { borderRadius: 4 },
  dayLabel: { ...Typography.xs, color: colors.textMuted, fontWeight: '600' },
});

// ─────────────────────────────────────────────────────────────
// SUB: Stat tile
// ─────────────────────────────────────────────────────────────

function StatTile({ label, amount, color, dimColor, icon }: any) {
  const { colors } = useTheme();
  const tileStyles = getTileStyles(colors);
  return (
    <View style={[tileStyles.tile, { backgroundColor: dimColor, borderColor: color + '50' }]}>
      <View style={tileStyles.iconContainer}>{icon}</View>
      <Text style={[tileStyles.label, { color: colors.textMuted }]}>{label}</Text>
      <Counter value={formatNGN(amount, true)} style={[tileStyles.amount, { color }]} />
    </View>
  );
}

const getTileStyles = (colors: any) => StyleSheet.create({
  tile: { flex: 1, borderRadius: Radius.lg, padding: 16, borderWidth: 1, gap: 4 },
  iconContainer: { marginBottom: 4 },
  label:  { ...Typography.xs, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  amount: { ...Typography.lg, fontWeight: '800', letterSpacing: -0.5 },
});

// ─────────────────────────────────────────────────────────────
// SUB: Donut Chart
// ─────────────────────────────────────────────────────────────

function DonutChart({ data }: { data: ChartSlice[] }) {
  const { colors } = useTheme();
  const donutStyles = getDonutStyles(colors);
  const size = 160;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const totalAmount = data.reduce((sum, item) => sum + item.total, 0);
  let currentAngle = -90; // Start at top

  return (
    <View style={donutStyles.container}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${cx}, ${cy}`}>
          {data.map((item, index) => {
            if (item.total === 0) return null;
            const percentage = item.total / totalAmount;
            const strokeDasharray = `${percentage * circumference} ${circumference}`;
            const rotation = currentAngle + 90; // offset because G is already rotated -90
            currentAngle += percentage * 360;

            return (
              <Circle
                key={index}
                cx={cx}
                cy={cy}
                r={radius}
                stroke={categoryColor(item.category)}
                strokeWidth={strokeWidth}
                fill="transparent"
                strokeDasharray={strokeDasharray}
                strokeDashoffset={0}
                origin={`${cx}, ${cy}`}
                rotation={rotation}
                strokeLinecap="round"
              />
            );
          })}
        </G>
      </Svg>
      {/* Center Label */}
      <View style={donutStyles.centerLabel}>
        <Text style={donutStyles.centerText}>Total</Text>
        <Text style={donutStyles.centerAmount}>{formatNGN(totalAmount, true)}</Text>
      </View>
      
      {/* Legend */}
      <View style={donutStyles.legend}>
        {data.slice(0, 4).map((item, idx) => (
          <View key={idx} style={donutStyles.legendItem}>
            <View style={[donutStyles.legendDot, { backgroundColor: categoryColor(item.category) }]} />
            <Text style={donutStyles.legendText} numberOfLines={1}>{item.category}</Text>
          </View>
        ))}
        {data.length > 4 && (
          <Text style={donutStyles.legendMore}>+ {data.length - 4} more</Text>
        )}
      </View>
    </View>
  );
}
const getDonutStyles = (colors: any) => StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 10, gap: 20 },
  centerLabel: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 160, alignItems: 'center', justifyContent: 'center' },
  centerText: { ...Typography.xs, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase' },
  centerAmount: { ...Typography.sm, fontWeight: '800', color: colors.text, marginTop: 2 },
  legend: { flex: 1, gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { ...Typography.xs, color: colors.text, fontWeight: '600', flex: 1 },
  legendMore: { ...Typography.xs, color: colors.textMuted, fontStyle: 'italic', marginLeft: 16 },
});

// ─────────────────────────────────────────────────────────────
// SUB: Today transaction row
// ─────────────────────────────────────────────────────────────

function TodayRow({ item }: { item: TransactionRow }) {
  const { colors } = useTheme();
  const todayStyles = getTodayStyles(colors);
  const isExp = item.type === 'expense';
  const col   = categoryColor(item.category);
  return (
    <View style={todayStyles.row}>
      <View style={[todayStyles.dot, { backgroundColor: col }]} />
      <Text style={todayStyles.desc} numberOfLines={1}>{item.raw || item.category}</Text>
      <Text style={[todayStyles.amount, { color: isExp ? colors.expense : colors.income }]}>
        {isExp ? '−' : '+'}{formatNGN(item.amount, true)}
      </Text>
    </View>
  );
}

const getTodayStyles = (colors: any) => StyleSheet.create({
  row:    { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 8 },
  dot:    { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  desc:   { flex: 1, ...Typography.sm, color: colors.text, fontWeight: '500' },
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
  const { colors, isDark } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const navigation  = useNavigation<RootNavigationProp>();
  const [period, setPeriod] = useState<Period>('month');
  const [monthOffset, setMonthOffset] = useState<number>(0);

  const { from, to } = useMemo(() => getPeriodDates(period, monthOffset), [period, monthOffset]);

  // React Query Hooks
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useSummaryStats(from, to);
  const { data: sparkData = [], isLoading: sparkLoading } = useDailySpending(7);
  const { data: todayTxns = [] } = useTodayTransactions();

  const loading = statsLoading || sparkLoading;

  // Hero pulse
  const pulseAnim = useSharedValue(1);

  useEffect(() => {
    if (stats && stats.netBalance >= 0) {
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1.03, { duration: 900 }),
          withTiming(1, { duration: 900 })
        ),
        -1, // infinite
        true
      );
    } else {
      pulseAnim.value = 1;
    }
  }, [stats?.netBalance]);

  const heroStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
  }));

  const isPositive = (stats?.netBalance ?? 0) >= 0;
  const heroColor  = isPositive ? colors.income : colors.expense;
  const heroGradientColors = isPositive 
    ? [colors.incomeDim, colors.surface] 
    : [colors.expenseDim, colors.surface];

  const currentMonthLabel = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthOffset);
    return d.toLocaleDateString('en', { month: 'long', year: 'numeric' });
  }, [monthOffset]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refetchStats} tintColor={colors.accent} />}
      >
        {/* Period Picker */}
        <View style={styles.periodRow}>
          {PERIODS.map(({ key, label }) => (
            <TouchableOpacity
              key={key}
              style={[styles.periodChip, period === key && styles.periodChipActive]}
              onPress={() => { 
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setPeriod(key); 
                if (key !== 'month') setMonthOffset(0); 
              }}
            >
              <Text style={[styles.periodLabel, period === key && styles.periodLabelActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Month Selector (only if period === month) */}
        {period === 'month' && (
          <View style={styles.monthSelector}>
            <TouchableOpacity onPress={() => setMonthOffset(m => m - 1)} style={styles.monthBtn}>
              <Feather name="chevron-left" size={20} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.monthLabel}>{currentMonthLabel}</Text>
            <TouchableOpacity onPress={() => setMonthOffset(m => Math.min(0, m + 1))} style={styles.monthBtn}>
              <Feather name="chevron-right" size={20} color={monthOffset === 0 ? colors.textMuted : colors.text} />
            </TouchableOpacity>
          </View>
        )}

        {loading && !stats ? (
          <ActivityIndicator size="large" color={colors.accent} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Hero Card */}
            <Animated.View style={[styles.heroCardContainer, heroStyle]}>
              <LinearGradient 
                colors={heroGradientColors as any} 
                style={[styles.heroCard, { borderColor: heroColor + '50' }]}
                start={{x: 0, y: 0}}
                end={{x: 0, y: 1}}
              >
                <Text style={styles.heroLabel}>
                  {period === 'today' ? "Today's Balance" : period === 'week' ? '7-Day Balance' : period === 'month' ? currentMonthLabel : 'All-Time'}
                </Text>
                <Counter value={`${isPositive ? '+' : '−'}${formatNGN(stats?.netBalance ?? 0, true)}`} style={[styles.heroAmount, { color: heroColor }]} />
                <Text style={styles.heroSub}>{stats?.transactionCount ?? 0} transaction{(stats?.transactionCount ?? 0) !== 1 ? 's' : ''}</Text>
              </LinearGradient>
            </Animated.View>

            {/* Income/Expense Tiles */}
            <View style={styles.tilesRow}>
              <StatTile label="Income" amount={stats?.totalIncome ?? 0} color={colors.income} dimColor={colors.incomeDim} icon={<Feather name="trending-up" size={20} color={colors.income} />} />
              <StatTile label="Expenses" amount={stats?.totalExpenses ?? 0} color={colors.expense} dimColor={colors.expenseDim} icon={<Feather name="trending-down" size={20} color={colors.expense} />} />
            </View>

            {/* Sparkline (7-Day Spend) */}
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <Text style={styles.sectionTitle}>7-Day Spend</Text>
                <Text style={styles.sectionSub}>Expenses only</Text>
              </View>
              {sparkData.length > 0 ? <Sparkline data={sparkData} /> : <Text style={styles.emptyHint}>No data yet</Text>}
            </View>

            {/* Category Donut Chart */}
            {(stats?.categoryBreakdown.length ?? 0) > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionRow}>
                  <Text style={styles.sectionTitle}>By Category</Text>
                  <Text style={styles.sectionSub}>Expenses</Text>
                </View>
                <DonutChart data={stats!.categoryBreakdown} />
              </View>
            ) : (
              <View style={styles.emptySection}>
                <Feather name="pie-chart" size={48} color={colors.borderMid} style={{ marginBottom: 8 }} />
                <Text style={styles.emptyText}>No expense data for this period</Text>
              </View>
            )}

            {/* Today's Transactions */}
            {period === 'today' && (
              <View style={styles.section}>
                <View style={styles.sectionRow}>
                  <Text style={styles.sectionTitle}>Today's Log</Text>
                  <TouchableOpacity onPress={() => navigation.navigate('AllTransactions', { filter: 'all' })}>
                    <Text style={styles.sectionLink}>See all →</Text>
                  </TouchableOpacity>
                </View>
                {todayTxns.length === 0 ? <Text style={styles.emptyHint}>Nothing logged yet today</Text> : todayTxns.slice(0, 8).map(t => <TodayRow key={t.id} item={t} />)}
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

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16, paddingBottom: 40 },
  periodRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  periodChip: { flex: 1, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  periodChipActive: { backgroundColor: colors.accentDim, borderColor: colors.accent + '80' },
  periodLabel: { ...Typography.xs, fontWeight: '700', color: colors.textMuted },
  periodLabelActive: { color: colors.accentLight },
  monthSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14, gap: 16 },
  monthBtn: { padding: 8, backgroundColor: colors.surface, borderRadius: Radius.full, borderWidth: 1, borderColor: colors.border },
  monthLabel: { ...Typography.sm, fontWeight: '700', color: colors.text, width: 140, textAlign: 'center' },
  heroCardContainer: { borderRadius: Radius.xl, marginBottom: 14, ...Shadows.md },
  heroCard: { borderRadius: Radius.xl, padding: 24, alignItems: 'center', borderWidth: 1.5, overflow: 'hidden' },
  heroLabel: { ...Typography.xs, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 10 },
  heroAmount: { ...Typography.xxl, fontWeight: '900' },
  heroSub: { ...Typography.sm, color: colors.textMuted, marginTop: 6 },
  tilesRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  section: { backgroundColor: colors.surface, borderRadius: Radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 12, marginBottom: 14 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { ...Typography.base, fontWeight: '700', color: colors.text },
  sectionSub: { ...Typography.xs, color: colors.textMuted, fontWeight: '600' },
  sectionLink: { ...Typography.xs, color: colors.accent, fontWeight: '700' },
  emptyHint: { ...Typography.sm, color: colors.textMuted, fontStyle: 'italic', textAlign: 'center', paddingVertical: 10 },
  emptySection: { backgroundColor: colors.surface, borderRadius: Radius.lg, padding: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
  emptyText: { ...Typography.sm, color: colors.textMuted, fontWeight: '600' },
});
