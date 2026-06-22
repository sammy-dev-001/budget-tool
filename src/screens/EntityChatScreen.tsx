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
  SafeAreaView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Animated,
  PanResponder,
  TouchableOpacity,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRoute, useNavigation } from '@react-navigation/native';
import { EntityChatRouteProp, RootNavigationProp } from '../types/navigation';
import { fetchTransactionsByEntity, TransactionRow } from '../db';
import { SmartInputBar } from '../SmartInputBar';
import { Transaction } from '../processTransaction';
import { useTransactionActions } from '../hooks/useTransactionActions';
import { EVENTS } from '../events';
import {
  Colors, Typography, Radius, Shadows,
  CATEGORY_ICONS, categoryColor, formatNGN,
} from '../theme';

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
        <Text style={[barStyles.amount, { color: isPos ? Colors.income : Colors.expense }]}>
          {isPos ? '+' : '−'}{formatNGN(net, true)}
        </Text>
        <Text style={barStyles.count}>{transactions.length} entries</Text>
      </View>
      <View style={barStyles.track}>
        <Animated.View style={[barStyles.incomeBar, { width: incomeWidth }]} />
      </View>
      <View style={barStyles.legendRow}>
        <Text style={[barStyles.legend, { color: Colors.income }]}>↑ {formatNGN(totalIncome, true)}</Text>
        <Text style={[barStyles.legend, { color: Colors.expense }]}>↓ {formatNGN(totalExpense, true)}</Text>
      </View>
    </View>
  );
}

const barStyles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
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
    color: Colors.textMuted,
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
    color: Colors.textMuted,
  },
  track: {
    height: 4,
    backgroundColor: Colors.expenseDim + 'CC',
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  incomeBar: {
    height: '100%',
    backgroundColor: Colors.income,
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
  const isExpense    = item.type === 'expense';
  const catColor     = categoryColor(item.category);
  const translateX   = useRef(new Animated.Value(0)).current;
  const deleteOpacity = useRef(new Animated.Value(0)).current;

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dy) < 20,
      onPanResponderMove: (_, g) => {
        const dx = isExpense ? Math.min(g.dx, 0) : Math.max(g.dx, 0);
        translateX.setValue(dx);
        deleteOpacity.setValue(Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1));
      },
      onPanResponderRelease: (_, g) => {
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
          isExpense ? bubbleStyles.deleteLeft : bubbleStyles.deleteRight,
          { opacity: deleteOpacity },
        ]}
      >
        <Feather name="trash-2" size={22} color={Colors.expenseDark} />
      </Animated.View>

      <Animated.View style={{ transform: [{ translateX }] }} {...pan.panHandlers}>
        <TouchableOpacity activeOpacity={0.8} onPress={() => onEdit(item.id)}>
          <View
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
              <Text style={[bubbleStyles.amount, { color: isExpense ? Colors.expense : Colors.income }]}>
                {isExpense ? '−' : '+'}{formatNGN(item.amount, true)}
              </Text>
              <Text style={bubbleStyles.time}>{timeStr}</Text>
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const bubbleStyles = StyleSheet.create({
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
    maxWidth: '80%',
    minWidth: 140,
    borderRadius: Radius.lg,
    padding: 12,
    gap: 6,
  },
  expBubble: {
    backgroundColor: Colors.surface2,
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  incBubble: {
    backgroundColor: Colors.incomeDark,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.incomeMid + '40',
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
  expText: { color: Colors.text },
  incText: { color: Colors.income + 'E0' },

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
    color: Colors.textMuted,
  },
});

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────

export default function EntityChatScreen() {
  const route = useRoute<EntityChatRouteProp>();
  const navigation = useNavigation<RootNavigationProp>();
  const { entityName } = route.params;

  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [loading, setLoading]           = useState(true);
  const { removeTransaction }           = useTransactionActions();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchTransactionsByEntity(entityName);
      setTransactions(data);
    } catch (err) {
      console.error('[EntityChat] load error:', err);
    } finally {
      setLoading(false);
    }
  }, [entityName]);

  useEffect(() => {
    load();
    const sub = DeviceEventEmitter.addListener(EVENTS.DB_UPDATED, load);
    return () => sub.remove();
  }, [load]);

  const handleSubmit = useCallback((_: Transaction) => { load(); }, [load]);

  const handleDelete = useCallback((id: number) => {
    Alert.alert('Delete Transaction', 'Remove this entry permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await removeTransaction(id);
          setTransactions((prev) => prev.filter((t) => t.id !== id));
        },
      },
    ]);
  }, [removeTransaction]);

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
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={Colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Balance bar */}
      {transactions.length > 0 && <BalanceBar transactions={transactions} />}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {transactions.length === 0 ? (
          <View style={styles.emptyBox}>
            <Feather name="message-square" size={48} color={Colors.borderMid} style={{ marginBottom: 8 }} />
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
    backgroundColor: Colors.surface2,
    color: Colors.textSub,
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
  emptyTitle:   { ...Typography.lg, fontWeight: '700', color: Colors.textSub, textAlign: 'center' },
  emptyHint:    { ...Typography.base, color: Colors.textMuted, textAlign: 'center', lineHeight: 24 },
  emptyExample: { color: Colors.accent, fontWeight: '700' },

  // ── Input ────────────────────────────────────────────────
  inputContainer: {
    paddingHorizontal: 8,
    paddingBottom: Platform.OS === 'ios' ? 10 : 16,
    paddingTop: 8,
    backgroundColor: Colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
});
