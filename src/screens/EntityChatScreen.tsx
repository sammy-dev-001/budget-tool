// ============================================================
// screens/EntityChatScreen.tsx
// Budget Tool — Entity Transaction Chat (Premium)
// ============================================================

import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Animated,
  PanResponder,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { EntityChatRouteProp, RootNavigationProp } from '../types/navigation';
import { fetchTransactionsByEntity, TransactionRow } from '../db';
import { useEntityTransactions, useUncategorizedTransactions } from '../hooks/useQueries';
import { SmartInputBar } from '../SmartInputBar';
import { Transaction } from '../processTransaction';
import { useTransactionActions } from '../hooks/useTransactionActions';
import { Typography, Radius, Shadows, CATEGORY_ICONS, categoryColor, formatNGN } from '../theme';
import { useTheme } from '../theme/ThemeContext';

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

function groupByDate(transactions: TransactionRow[]) {
  const map: Record<string, TransactionRow[]> = {};
  const keys: string[] = [];

  const now  = new Date();
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);

  for (const t of transactions) {
    const d = new Date(t.date);
    let label = d.toLocaleDateString('en-NG', { month: 'short', day: 'numeric', year: 'numeric' });
    if (d.toDateString() === now.toDateString())  label = 'Today';
    if (d.toDateString() === yest.toDateString()) label = 'Yesterday';

    if (!map[label]) { map[label] = []; keys.push(label); }
    map[label].push(t);
  }

  return keys.map((title) => ({ title, data: map[title] }));
}

// ─────────────────────────────────────────────────────────────
// SUB: Entity balance bar
// ─────────────────────────────────────────────────────────────

function BalanceBar({ transactions }: { transactions: TransactionRow[] }) {
  const { colors } = useTheme();
  const barStyles = getBarStyles(colors);
  const totalIncome  = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const net          = totalIncome - totalExpense;
  const isPos        = net >= 0;
  const total        = totalIncome + totalExpense;
  const incomePct    = total > 0 ? totalIncome / total : 0;

  const barAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(barAnim, { toValue: incomePct, duration: 500, useNativeDriver: false }).start();
  }, [incomePct]);

  const incomeWidth = barAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={barStyles.container}>
      <View style={barStyles.row}>
        <Text style={barStyles.label}>Balance</Text>
        <Text style={[barStyles.amount, { color: isPos ? colors.income : colors.expense }]}>
          {isPos ? '+' : '−'}{formatNGN(net, true)}
        </Text>
        <Text style={barStyles.count}>{transactions.length} entries</Text>
      </View>
      <View style={barStyles.track}>
        <Animated.View style={[barStyles.incomeBar, { width: incomeWidth }]} />
      </View>
      <View style={barStyles.legendRow}>
        <Text style={[barStyles.legend, { color: colors.income }]}>
          <Feather name="arrow-up-right" size={12} color={colors.income} /> {formatNGN(totalIncome, true)}
        </Text>
        <Text style={[barStyles.legend, { color: colors.expense }]}>
          <Feather name="arrow-down-right" size={12} color={colors.expense} /> {formatNGN(totalExpense, true)}
        </Text>
      </View>
    </View>
  );
}

const getBarStyles = (colors: any) => StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    ...Typography.xs,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    flex: 1,
  },
  amount: {
    ...Typography.base,
    fontWeight: '800',
  },
  count: {
    ...Typography.xs,
    color: colors.textMuted,
  },
  track: {
    height: 4,
    backgroundColor: colors.expenseDim + 'CC',
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  incomeBar: {
    height: '100%',
    backgroundColor: colors.income,
    borderRadius: Radius.full,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  legend: {
    ...Typography.xs,
    fontWeight: '600',
  },
});

// ─────────────────────────────────────────────────────────────
// SUB: Swipeable message bubble
// ─────────────────────────────────────────────────────────────

const SWIPE_THRESHOLD = 80;

function SwipeableMessage({
  item,
  onDelete,
  onEdit,
}: {
  item: TransactionRow;
  onDelete: (id: number) => void;
  onEdit: (id: number) => void;
}) {
  const { colors, isDark } = useTheme();
  const bubbleStyles = getBubbleStyles(colors);
  const isExpense    = item.type === 'expense';
  const catColor     = categoryColor(item.category);
  const translateX   = useRef(new Animated.Value(0)).current;
  const deleteOpacity = useRef(new Animated.Value(0)).current;
  const hasTriggeredHaptic = useRef(false);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dy) < 10,
      onPanResponderMove: (_, g) => {
        const dx = isExpense ? Math.min(g.dx, 0) : Math.max(g.dx, 0);
        translateX.setValue(dx);
        deleteOpacity.setValue(Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1));

        if (Math.abs(dx) >= SWIPE_THRESHOLD && !hasTriggeredHaptic.current) {
          hasTriggeredHaptic.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        } else if (Math.abs(dx) < SWIPE_THRESHOLD && hasTriggeredHaptic.current) {
          hasTriggeredHaptic.current = false;
        }
      },
      onPanResponderRelease: (_, g) => {
        hasTriggeredHaptic.current = false;
        if (Math.abs(g.dx) > SWIPE_THRESHOLD) {
          Animated.timing(translateX, {
            toValue: isExpense ? -300 : 300,
            duration: 200,
            useNativeDriver: true,
          }).start(() => onDelete(item.id));
        } else {
          Animated.parallel([
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true }),
            Animated.timing(deleteOpacity, { toValue: 0, duration: 150, useNativeDriver: true }),
          ]).start();
        }
      },
    })
  ).current;

  const timeStr = new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <View style={[bubbleStyles.wrapper, isExpense ? bubbleStyles.wrapRight : bubbleStyles.wrapLeft]}>
      {/* Delete hint */}
      <Animated.View
        style={[
          bubbleStyles.deleteHint,
          isExpense ? bubbleStyles.deleteRight : bubbleStyles.deleteLeft,
          { opacity: deleteOpacity },
        ]}
      >
        <Feather name="trash-2" size={22} color={colors.expenseDark} />
      </Animated.View>

      <Animated.View style={{ transform: [{ translateX }] }} {...pan.panHandlers}>
        <TouchableOpacity activeOpacity={0.8} onPress={() => onEdit(item.id)}>
          <BlurView
            intensity={isDark ? 30 : 60}
            tint={isDark ? 'dark' : 'light'}
            style={[
              bubbleStyles.bubble,
              isExpense ? bubbleStyles.expBubble : bubbleStyles.incBubble,
            ]}
          >
            {/* Category tag */}
            <View style={[bubbleStyles.catTag, { backgroundColor: catColor + '25' }]}>
              <Feather name={(CATEGORY_ICONS[item.category] as any) || 'tag'} size={11} color={catColor} />
              <Text style={[bubbleStyles.catTagLabel, { color: catColor }]}>{item.category}</Text>
            </View>

            {/* Description */}
            <Text style={[bubbleStyles.rawText, isExpense ? bubbleStyles.expText : bubbleStyles.incText]}>
              {item.raw}
            </Text>

            {/* Footer: amount + time */}
            <View style={bubbleStyles.footer}>
              <Text style={[bubbleStyles.amount, { color: isExpense ? colors.expense : colors.income }]}>
                {isExpense ? '−' : '+'}{formatNGN(item.amount, true)}
              </Text>
              <Text style={bubbleStyles.time}>{timeStr}</Text>
            </View>
          </BlurView>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const getBubbleStyles = (colors: any) => StyleSheet.create({
  wrapper: {
    width: '100%',
    marginBottom: 10,
    position: 'relative',
  },
  wrapLeft:  { alignItems: 'flex-start' },
  wrapRight: { alignItems: 'flex-end' },

  deleteHint: {
    position: 'absolute',
    top: 0, bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  deleteLeft:  { left: 0 },
  deleteRight: { right: 0 },

  bubble: {
    maxWidth: '85%',
    borderRadius: Radius.xl,
    padding: 14,
    gap: 8,
    overflow: 'hidden',
  },
  expBubble: {
    backgroundColor: colors.surface2 + '80', // semi-transparent
    borderWidth: 1,
    borderColor: colors.border + '50',
  },
  incBubble: {
    backgroundColor: colors.incomeDark + '60', // semi-transparent
    borderWidth: 1,
    borderColor: colors.incomeMid + '30',
  },

  catTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  catTagLabel: { ...Typography.xs, fontWeight: '700', letterSpacing: 0.4 },

  rawText: {
    ...Typography.base,
    fontWeight: '500',
    lineHeight: 20,
  },
  expText: { color: colors.text },
  incText: { color: colors.income + 'E0' },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  amount: {
    ...Typography.md,
    fontWeight: '800',
  },
  time: {
    ...Typography.xs,
    color: colors.textMuted,
  },
});

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────

export default function EntityChatScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = React.useMemo(() => getStyles(colors, insets), [colors, insets]);
  const route = useRoute<EntityChatRouteProp>();
  const navigation = useNavigation<RootNavigationProp>();
  const { entityName } = route.params;

  const [optimisticTxs, setOptimisticTxs] = useState<TransactionRow[] | null>(null);
  const { removeTransaction }           = useTransactionActions();

  const isUncat = !entityName;
  const { data: entityData = [], isLoading: entityLoading, refetch: refetchEntity } = useEntityTransactions(entityName);
  const { data: uncatData = [], isLoading: uncatLoading, refetch: refetchUncat } = useUncategorizedTransactions();

  const dbTransactions = isUncat ? uncatData : entityData;
  const loading = isUncat ? uncatLoading : entityLoading;
  const transactions = optimisticTxs ?? dbTransactions;

  const load = useCallback(() => {
    if (isUncat) refetchUncat();
    else refetchEntity();
  }, [isUncat, refetchUncat, refetchEntity]);

  useEffect(() => {
    // Sync optimistic updates back to null when DB fetch completes
    setOptimisticTxs(null);
  }, [dbTransactions]);

  const handleSubmit = useCallback((_: Transaction) => { load(); }, [load]);

  const handleDelete = useCallback((id: number) => {
    Alert.alert('Delete Transaction', 'Remove this entry permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          setOptimisticTxs(transactions.filter((t: TransactionRow) => t.id !== id));
          await removeTransaction(id);
        },
      },
    ]);
  }, [removeTransaction, transactions]);

  const sections = useMemo(() => groupByDate(transactions), [transactions]);

  const renderItem = useCallback(
    ({ item }: { item: TransactionRow }) => (
      <SwipeableMessage 
        item={item} 
        onDelete={handleDelete} 
        onEdit={(id) => navigation.navigate('EditTransaction', { transactionId: id })}
      />
    ),
    [handleDelete, navigation]
  );

  const renderSectionFooter = useCallback(
    ({ section: { title } }: { section: { title: string } }) => (
      <View style={styles.datePill}>
        <Text style={styles.datePillText}>{title}</Text>
      </View>
    ),
    []
  );

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────

  if (loading && transactions.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Balance bar */}
      {transactions.length > 0 && <BalanceBar transactions={transactions} />}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {transactions.length === 0 ? (
          <View style={styles.emptyBox}>
            <Feather name="message-square" size={48} color={colors.borderMid} style={{ marginBottom: 8 }} />
            <Text style={styles.emptyTitle}>
              {entityName ? `Start tracking with ${entityName}` : 'Unnamed Entries'}
            </Text>
            <Text style={styles.emptyHint}>
              Type something like{'\n'}
              <Text style={styles.emptyExample}>"coffee 5"</Text>{'  or  '}
              <Text style={styles.emptyExample}>"got paid 3000"</Text>
            </Text>
          </View>
        ) : (
          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderItem}
            renderSectionFooter={renderSectionFooter}
            contentContainerStyle={styles.listContent}
            inverted
          />
        )}

        {/* Input */}
        <View style={styles.inputContainer}>
          <SmartInputBar
            forcedDescription={entityName}
            onSubmit={handleSubmit}
            placeholder={`Message ${entityName || 'entity'}…`}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────

const getStyles = (colors: any, insets: { bottom: number }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: { flex: 1 },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Date pill ────────────────────────────────────────────
  datePill: {
    alignItems: 'center',
    marginVertical: 12,
  },
  datePillText: {
    backgroundColor: colors.surface2,
    color: colors.textSub,
    ...Typography.xs,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
    overflow: 'hidden',
    letterSpacing: 0.4,
  },

  // ── List ─────────────────────────────────────────────────
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 20,
  },

  // ── Empty state ──────────────────────────────────────────
  emptyBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  emptyTitle:   { ...Typography.lg, fontWeight: '700', color: colors.textSub, textAlign: 'center' },
  emptyHint:    { ...Typography.base, color: colors.textMuted, textAlign: 'center', lineHeight: 24 },
  emptyExample: { color: colors.accent, fontWeight: '700' },

  // ── Input ────────────────────────────────────────────────
  inputContainer: {
    paddingHorizontal: 8,
    paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 10 : 16),
    paddingTop: 8,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
