// ============================================================
// src/components/CategoryPickerModal.tsx
// Budget Tool — Reusable Category Selector Dropdown Modal
// ============================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  DeviceEventEmitter,
  TextInput,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { fetchAllCategories, CategoryRow } from '../db';
import { EVENTS } from '../events';
import { Typography, Radius, Shadows } from '../theme';
import { useTheme } from '../theme/ThemeContext';

interface CategoryPickerModalProps {
  visible: boolean;
  onClose: () => void;
  selectedCategoryName: string | null;
  onSelectCategory: (name: string) => void;
  onManageCategories?: () => void;
}

export function CategoryPickerModal({
  visible,
  onClose,
  selectedCategoryName,
  onSelectCategory,
  onManageCategories,
}: CategoryPickerModalProps) {
  const { colors, isDark } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const list = await fetchAllCategories();
      setCategories(list);
    } catch (err) {
      console.error('[CategoryPickerModal] Error fetching categories:', err);
      setError('Failed to fetch categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      loadCategories();
      setSearchQuery('');
    }

    const sub = DeviceEventEmitter.addListener(EVENTS.DB_UPDATED, loadCategories);
    return () => sub.remove();
  }, [visible, loadCategories]);

  const renderItem = ({ item }: { item: CategoryRow }) => {
    const isSelected = selectedCategoryName === item.name;
    const catColor = item.color || colors.accent;
    
    return (
      <TouchableOpacity
        style={[
          styles.itemRow,
          isSelected && { backgroundColor: catColor + '20', borderColor: catColor },
        ]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onSelectCategory(item.name);
          onClose();
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isSelected }}
      >
        <View style={[styles.iconBadge, { backgroundColor: catColor + '15' }]}>
          <Feather name={(item.icon as any) || 'tag'} size={18} color={catColor} />
        </View>
        <Text style={[styles.itemText, isSelected && { color: catColor, fontWeight: '700' }]}>
          {item.name}
        </Text>
        {isSelected && <Feather name="check" size={20} color={catColor} />}
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Select Category</Text>
              <Text style={styles.subtitle}>Choose one to classify this entry</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close picker">
              <Feather name="x" size={18} color={colors.textSub} />
            </TouchableOpacity>
          </View>

          {/* Error Message */}
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>⚠ {error}</Text>
            </View>
          )}

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Feather name="search" size={18} color={colors.textMuted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search categories..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Feather name="x-circle" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {/* List Content */}
          {loading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator color={colors.accent} size="large" />
              <Text style={styles.loaderText}>Loading categories...</Text>
            </View>
          ) : (
            <FlatList
              data={categories.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()))}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderItem}
              contentContainerStyle={styles.listContent}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>No categories available</Text>
                </View>
              }
            />
          )}

          {/* Footer - Manage Categories */}
          {onManageCategories && (
            <TouchableOpacity
              style={styles.manageBtn}
              onPress={() => {
                onClose();
                onManageCategories();
              }}
              accessibilityLabel="Go to category manager"
              accessibilityRole="button"
            >
              <Text style={styles.manageBtnText}><Feather name="settings" size={14} /> Manage Categories</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 16, 31, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: colors.bgAlt,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: '80%',
    paddingBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
    ...Shadows.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  title: {
    ...Typography.lg,
    color: colors.text,
    fontWeight: '800',
  },
  subtitle: {
    ...Typography.xs,
    color: colors.textSub,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface2,
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: Radius.lg,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    ...Typography.sm,
    color: colors.text,
  },
  errorContainer: {
    backgroundColor: colors.expenseDim,
    padding: 12,
    margin: 16,
    borderRadius: Radius.md,
  },
  errorText: {
    ...Typography.sm,
    color: colors.expense,
    fontWeight: '600',
  },
  loaderContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loaderText: {
    ...Typography.sm,
    color: colors.textMuted,
  },
  listContent: {
    padding: 16,
  },
  separator: {
    height: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  itemText: {
    flex: 1,
    ...Typography.base,
    color: colors.text,
    fontWeight: '600',
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    ...Typography.sm,
    color: colors.textMuted,
  },
  manageBtn: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 14,
    backgroundColor: colors.surface2,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  manageBtnText: {
    ...Typography.sm,
    color: colors.accentLight,
    fontWeight: '700',
  },
});
