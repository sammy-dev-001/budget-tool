// ============================================================
// SmartInputBar.tsx
// Budget Tool — Premium Smart Input Component
// ============================================================

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  TextInput,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { processTransaction, ToggleValue, Transaction } from './processTransaction';
import { useTransactionActions } from './hooks/useTransactionActions';
import { Typography, Radius, Shadows, CATEGORY_ICONS, categoryColor, formatNGN } from './theme';
import { useTheme } from './theme/ThemeContext';
import { fetchAllCategories, CategoryRow } from './db';
import { CategoryPickerModal } from './components/CategoryPickerModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from './types/navigation';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

interface SmartInputBarProps {
  onSubmit?:         (transaction: Transaction) => void;
  placeholder?:      string;
  forceFocus?:       boolean;
  onFocusConsumed?:  () => void;
  forcedDescription?: string;
  /** Pre-select a toggle value (driven by widget deep link) */
  initialToggle?:    ToggleValue;
}

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────

const TOGGLE_OPTIONS: { label: string; value: ToggleValue }[] = [
  { label: 'Income',  value: 'income'  },
  { label: 'Auto',    value: 'auto'    },
  { label: 'Expense', value: 'expense' },
];

// ─────────────────────────────────────────────────────────────
// SUB: Segmented toggle
// ─────────────────────────────────────────────────────────────

function SegmentedToggle({
  value,
  onChange,
}: {
  value: ToggleValue;
  onChange: (v: ToggleValue) => void;
}) {
  const { colors } = useTheme();
  const toggleStyles = getToggleStyles(colors);
  const slideAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const idx = TOGGLE_OPTIONS.findIndex((o) => o.value === value);
    Animated.spring(slideAnim, {
      toValue: idx,
      useNativeDriver: false,
      tension: 180,
      friction: 18,
    }).start();
  }, [value]);

  const slideLeft = slideAnim.interpolate({
    inputRange:  [0, 1, 2],
    outputRange: ['0%', '33.33%', '66.66%'],
  });

  const pillColor = value === 'income' ? colors.income : value === 'expense' ? colors.expense : colors.accent;

  return (
    <View style={toggleStyles.wrapper}>
      <Animated.View style={[toggleStyles.pill, { left: slideLeft, backgroundColor: pillColor + '20', borderColor: pillColor + '60' }]} />
      {TOGGLE_OPTIONS.map((opt) => {
        const isActive = opt.value === value;
        const activeColor = opt.value === 'income' ? colors.income : opt.value === 'expense' ? colors.expense : colors.accentLight;
        return (
          <TouchableOpacity
            key={opt.value}
            style={toggleStyles.option}
            onPress={() => onChange(opt.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={`Set type to ${opt.label}`}
          >
            <Text style={[toggleStyles.label, { color: isActive ? activeColor : colors.textMuted }]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const getToggleStyles = (colors: any) => StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: Radius.md,
    padding: 3,
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  pill: {
    position: 'absolute',
    top: 3,
    height: '100%',
    width: '33.33%',
    borderRadius: Radius.md - 2,
    borderWidth: 1,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    zIndex: 1,
  },
  label: {
    ...Typography.sm,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

// ─────────────────────────────────────────────────────────────
// SUB: Parsed result card
// ─────────────────────────────────────────────────────────────

function ParsedCard({
  parsed,
  visible,
}: {
  parsed: Transaction | null;
  visible: boolean;
}) {
  const { colors } = useTheme();
  const cardStyles = getCardStyles(colors);
  const fade  = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fade,  { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(slide, { toValue: 0, tension: 200, friction: 20, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.timing(fade, { toValue: 0, duration: 150, useNativeDriver: true }).start();
    }
  }, [visible]);

  const isIncome = parsed?.type === 'income';
  const catColor = parsed ? categoryColor(parsed.category) : colors.textMuted;
  const catIconName  = parsed ? (CATEGORY_ICONS[parsed.category] ?? 'tag') : 'tag';

  if (!parsed || parsed.amount === 0) return null;

  return (
    <Animated.View
      style={[
        cardStyles.card,
        isIncome ? cardStyles.incomeCard : cardStyles.expenseCard,
        { opacity: fade, transform: [{ translateY: slide }] },
      ]}
    >
      {/* Icon + description */}
      <View style={cardStyles.row}>
        <View style={cardStyles.bigIcon}>
          <Feather name={catIconName as any} size={24} color={catColor} />
        </View>
        <View style={cardStyles.mid}>
          <Text style={cardStyles.label} numberOfLines={1}>
            {parsed.description
              ? `"${parsed.description.charAt(0).toUpperCase() + parsed.description.slice(1)}"`
              : 'Quick transaction'}
          </Text>
          <View style={cardStyles.chipRow}>
            <Chip
              label={parsed.type.toUpperCase()}
              color={isIncome ? colors.income : colors.expense}
            />
            <Chip label={parsed.category} color={catColor} />
          </View>
        </View>
        <Text style={[cardStyles.amount, { color: isIncome ? colors.income : colors.expense }]}>
          {isIncome ? '+' : '−'}{formatNGN(parsed.amount, true)}
        </Text>
      </View>
    </Animated.View>
  );
}

const getCardStyles = (colors: any) => StyleSheet.create({
  card: {
    borderRadius: Radius.md,
    padding: 12,
    borderWidth: 1,
  },
  incomeCard: {
    backgroundColor: colors.incomeDim,
    borderColor: colors.incomeMid + '50',
  },
  expenseCard: {
    backgroundColor: colors.expenseDim,
    borderColor: colors.expenseMid + '40',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bigIcon: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 32,
    height: 32,
  },
  mid: {
    flex: 1,
    gap: 5,
  },
  label: {
    ...Typography.sm,
    fontWeight: '600',
    color: colors.text,
    lineHeight: 18,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  amount: {
    ...Typography.lg,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
});

function Chip({ label, color }: { label: string; color: string }) {
  return (
    <View style={[chipStyles.chip, { borderColor: color + '70', backgroundColor: color + '15' }]}>
      <Text style={[chipStyles.label, { color }]}>{label}</Text>
    </View>
  );
}

const chipStyles = StyleSheet.create({
  chip:  { borderRadius: Radius.sm, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 3 },
  label: { ...Typography.xs, fontWeight: '700', letterSpacing: 0.5 },
});

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────

export const SmartInputBar = ({
  onSubmit,
  placeholder = 'e.g. "coffee 500" or "got salary 50000"',
  forceFocus  = false,
  onFocusConsumed,
  forcedDescription,
  initialToggle,
}: SmartInputBarProps) => {
  const { colors, isDark } = useTheme();
  const inputStyles = React.useMemo(() => getInputStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [inputText, setInputText] = useState('');
  const [toggle,    setToggle]    = useState<ToggleValue>(initialToggle ?? 'auto');
  const [parsed,    setParsed]    = useState<Transaction | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [overrideCategory, setOverrideCategory] = useState<string | null>(null);
  const [showPickerModal, setShowPickerModal] = useState(false);
  const navigation = useNavigation<RootNavigationProp>();

  useEffect(() => {
    fetchAllCategories().then(setCategories);
  }, []);

  const inputRef    = useRef<TextInput>(null);
  const successAnim = useRef(new Animated.Value(1)).current;
  const glowAnim    = useRef(new Animated.Value(0)).current;

  // Sync initialToggle if changed externally
  useEffect(() => {
    if (initialToggle && initialToggle !== toggle) setToggle(initialToggle);
  }, [initialToggle]);

  // forceFocus
  useEffect(() => {
    if (forceFocus) {
      const t = setTimeout(() => {
        inputRef.current?.focus();
        onFocusConsumed?.();
      }, 80);
      return () => clearTimeout(t);
    }
  }, [forceFocus, onFocusConsumed]);

  // Glow on focus
  const handleFocus = () =>
    Animated.timing(glowAnim, { toValue: 1, duration: 250, useNativeDriver: false }).start();
  const handleBlur = () =>
    Animated.timing(glowAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();

  const { saveTransaction, saveStatus } = useTransactionActions();

  const reparse = (text: string, tog: ToggleValue, overrideCat: string | null) => {
    if (!text.trim()) { setParsed(null); return; }
    const r = processTransaction(text, tog);
    if (forcedDescription) r.description = forcedDescription;
    if (overrideCat) r.category = overrideCat;
    setParsed(r);
  };

  const handleChangeText = useCallback(
    (text: string) => {
      setInputText(text);
      let activeOverride = overrideCategory;
      if (text.length === 0) {
        setOverrideCategory(null);
        activeOverride = null;
      }
      reparse(text, toggle, activeOverride);
    },
    [toggle, forcedDescription, overrideCategory]
  );

  useEffect(() => {
    if (inputText.trim()) reparse(inputText, toggle, overrideCategory);
  }, [toggle, overrideCategory]);

  const handleAddNewCategory = () => {
    setInputText((prev) => prev + ' #');
    inputRef.current?.focus();
  };

  const handleSubmit = useCallback(async () => {
    if (!parsed || parsed.amount === 0) return;

    Animated.sequence([
      Animated.timing(successAnim, { toValue: 0.94, duration: 80, useNativeDriver: true }),
      Animated.spring(successAnim, { toValue: 1, tension: 300, friction: 10, useNativeDriver: true }),
    ]).start();

    try {
      await saveTransaction(parsed);
      onSubmit?.(parsed);
      setTimeout(() => {
        setInputText('');
        setParsed(null);
        setOverrideCategory(null);
        inputRef.current?.focus();
      }, 1100);
    } catch {
      // saveStatus === 'error'; input intentionally NOT cleared
    }
  }, [parsed, onSubmit, saveTransaction]);

  const canSubmit  = parsed !== null && parsed.amount > 0 && saveStatus !== 'saving';
  const isIncome   = parsed?.type === 'income';
  const activeColor = isIncome ? colors.income : colors.expense;

  const inputBorderColor = glowAnim.interpolate({
    inputRange:  [0, 1],
    outputRange: [colors.border, canSubmit ? activeColor : colors.accent],
  });

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      style={[inputStyles.container, { paddingBottom: Math.max(insets.bottom, 12) }]}
    >
      <BlurView
        intensity={isDark ? 40 : 80}
        tint={isDark ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />
      
      {/* Toggle */}
      <SegmentedToggle value={toggle} onChange={setToggle} />

      {/* Input row */}
      <Animated.View
        style={[
          inputStyles.inputRow,
          { transform: [{ scale: successAnim }], borderColor: inputBorderColor },
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[inputStyles.input, { outlineStyle: 'none' } as any]}
          value={inputText}
          onChangeText={handleChangeText}
          onSubmitEditing={handleSubmit}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="done"
          blurOnSubmit={false}
          accessibilityLabel="Transaction input"
          accessibilityHint="Type an amount and description, then press Done"
        />

        {/* Submit button */}
        <Pressable
          style={({ pressed }: { pressed: boolean }) => [
            inputStyles.submitBtn,
            canSubmit && [
              inputStyles.submitBtnActive,
              { backgroundColor: activeColor, borderColor: activeColor, ...Shadows.income },
            ],
            saveStatus === 'error' && inputStyles.submitBtnError,
            pressed && inputStyles.submitBtnPressed,
          ]}
          onPress={handleSubmit}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel="Save transaction"
        >
          <Text style={[inputStyles.submitIcon, canSubmit && inputStyles.submitIconActive]}>
            {saveStatus === 'saving' ? '…'
              : saveStatus === 'saved' ? '✓'
              : saveStatus === 'error' ? '✕'
              : '↵'}
          </Text>
        </Pressable>
      </Animated.View>

      {/* Hint */}
      {!inputText && (
        <Text style={inputStyles.hint}>
          Tip: "coffee 500" · "got salary 3000" · "500 #Custom"
        </Text>
      )}

      {/* Category picker (visible when typing) */}
      {!!inputText.trim() && parsed && parsed.amount > 0 && (
        <View style={inputStyles.categoryScrollerWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={inputStyles.categoryScroller}>
             <TouchableOpacity style={inputStyles.catChip} onPress={() => setShowPickerModal(true)}>
               <Text style={inputStyles.catChipIcon}>🔍</Text>
               <Text style={inputStyles.catChipText}>All</Text>
             </TouchableOpacity>
             <TouchableOpacity style={inputStyles.catChip} onPress={handleAddNewCategory}>
               <Text style={inputStyles.catChipIcon}>➕</Text>
               <Text style={inputStyles.catChipText}>New</Text>
             </TouchableOpacity>
             {categories.map((c) => {
                const isSelected = overrideCategory ? overrideCategory === c.name : parsed.category === c.name;
                const catColorStr = c.color || colors.accent;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      inputStyles.catChip,
                      isSelected && { backgroundColor: catColorStr + '30', borderColor: catColorStr }
                    ]}
                    onPress={() => setOverrideCategory(c.name)}
                  >
                    <Text style={inputStyles.catChipIcon}>{c.icon || '🏷️'}</Text>
                    <Text style={[inputStyles.catChipText, isSelected && { color: catColorStr, fontWeight: '700' }]}>{c.name}</Text>
                  </TouchableOpacity>
                );
             })}
          </ScrollView>
        </View>
      )}

      {/* Parsed result card */}
      <ParsedCard parsed={parsed} visible={!!inputText.trim()} />

      <CategoryPickerModal
        visible={showPickerModal}
        onClose={() => setShowPickerModal(false)}
        selectedCategoryName={overrideCategory || parsed?.category || null}
        onSelectCategory={(name) => setOverrideCategory(name)}
        onManageCategories={() => navigation.navigate('CategoryManager')}
      />
    </KeyboardAvoidingView>
  );
};

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────

const getInputStyles = (colors: any) => StyleSheet.create({
  container: {
    backgroundColor: colors.bg + '50', // translucent
    paddingHorizontal: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border + '50',
    gap: 10,
    overflow: 'hidden',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface + '90', // more transparent
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    paddingHorizontal: 4,
    paddingVertical: 4,
    gap: 4,
  },
  input: {
    flex: 1,
    color: colors.text,
    ...Typography.md,
    fontWeight: '500',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  submitBtn: {
    width: 50,
    height: 50,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  submitBtnActive: {
    // dynamic color applied inline
  },
  submitBtnError: {
    backgroundColor: colors.expense,
    borderColor:     colors.expense,
  },
  submitBtnPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.94 }],
  },
  submitIcon: {
    ...Typography.lg,
    color: colors.textMuted,
    fontWeight: '700',
  },
  submitIconActive: {
    color: '#fff',
  },
  hint: {
    ...Typography.xs,
    color: colors.textMuted,
    textAlign: 'center',
    opacity: 0.8,
  },
  categoryScrollerWrapper: {
    marginHorizontal: -4,
  },
  categoryScroller: {
    paddingHorizontal: 4,
    gap: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
  },
  catChipIcon: {
    fontSize: 14,
  },
  catChipText: {
    ...Typography.xs,
    fontWeight: '600',
    color: colors.textSub,
  },
});

export default SmartInputBar;
