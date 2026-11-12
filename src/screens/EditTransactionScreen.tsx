import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList, EditTransactionRouteProp, RootNavigationProp } from '../types/navigation';
import { fetchTransactionById, TransactionRow } from '../db';
import { useTransactionActions } from '../hooks/useTransactionActions';
import { Typography, Radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { CategoryPickerModal } from '../components/CategoryPickerModal';

export default function EditTransactionScreen() {
  const { colors, isDark } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const navigation = useNavigation<RootNavigationProp>();
  const route = useRoute<EditTransactionRouteProp>();
  const transactionId = route.params.transactionId;

  const { editTransaction } = useTransactionActions();

  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [showPickerModal, setShowPickerModal] = useState(false);

  useEffect(() => {
    fetchTransactionById(transactionId).then((tx) => {
      if (tx) {
        setAmount(tx.amount.toString());
        setType(tx.type);
        setCategory(tx.category);
        setDescription(tx.description);
      }
      setLoading(false);
    });
  }, [transactionId]);

  const handleSave = async () => {
    const numAmount = parseFloat(amount.replace(/[^0-9.]/g, ''));
    if (isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid number.');
      return;
    }
    if (!category.trim()) {
      Alert.alert('Invalid Category', 'Please enter a category.');
      return;
    }

    try {
      await editTransaction(transactionId, {
        amount: numAmount,
        type,
        category: category.trim(),
        description: description.trim(),
      });
      navigation.goBack();
    } catch (err) {
      Alert.alert('Error', 'Failed to update transaction.');
    }
  };

  if (loading) {
    return (
      <View style={[styles.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Text style={styles.title}>Edit Transaction</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
            <Feather name="x" size={24} color={colors.textSub} />
          </TouchableOpacity>
        </View>

        <View style={styles.form}>
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.toggleBtn, type === 'expense' && styles.toggleActiveExp]}
              onPress={() => setType('expense')}
            >
              <Text style={[styles.toggleText, type === 'expense' && styles.toggleTextActive]}>Expense</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, type === 'income' && styles.toggleActiveInc]}
              onPress={() => setType('income')}
            >
              <Text style={[styles.toggleText, type === 'income' && styles.toggleTextActive]}>Income</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Amount</Text>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={styles.label}>Category</Text>
          <TouchableOpacity
            style={styles.pickerTrigger}
            onPress={() => setShowPickerModal(true)}
            accessibilityLabel="Select Category"
            accessibilityRole="combobox"
          >
            <Text style={styles.pickerTriggerText}>
              {category || 'Select Category'}
            </Text>
            <Feather name="chevron-down" size={16} color={colors.textSub} />
          </TouchableOpacity>

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={styles.input}
            value={description}
            onChangeText={setDescription}
          />

          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <Text style={styles.saveBtnText}>Save Changes</Text>
          </TouchableOpacity>
        </View>

        <CategoryPickerModal
          visible={showPickerModal}
          onClose={() => setShowPickerModal(false)}
          selectedCategoryName={category}
          onSelectCategory={setCategory}
          onManageCategories={() => navigation.navigate('CategoryManager')}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  title: {
    ...Typography.xl,
    color: colors.text,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  form: {
    padding: 20,
  },
  toggleRow: {
    flexDirection: 'row',
    marginBottom: 24,
    backgroundColor: colors.surface,
    borderRadius: Radius.full,
    padding: 4,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.full,
    alignItems: 'center',
  },
  toggleActiveExp: { backgroundColor: colors.expense },
  toggleActiveInc: { backgroundColor: colors.income },
  toggleText: { ...Typography.base, color: colors.textSub, fontWeight: '600' },
  toggleTextActive: { color: '#fff' },
  label: {
    ...Typography.sm,
    color: colors.textSub,
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    ...Typography.base,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickerTrigger: {
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTriggerText: {
    ...Typography.base,
    color: colors.text,
  },
  saveBtn: {
    backgroundColor: colors.accent,
    marginTop: 32,
    padding: 16,
    borderRadius: Radius.full,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#fff',
    ...Typography.base,
    fontWeight: '700',
  },
});
