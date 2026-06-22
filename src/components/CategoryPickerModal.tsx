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
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { fetchAllCategories, CategoryRow } from '../db';
import { EVENTS } from '../events';
import { Colors, Typography, Radius, Shadows } from '../theme';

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
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    }

    const sub = DeviceEventEmitter.addListener(EVENTS.DB_UPDATED, loadCategories);
    return () => sub.remove();
  }, [visible, loadCategories]);

  const renderItem = ({ item }: { item: CategoryRow }) => {
    const isSelected = selectedCategoryName === item.name;
    const catColor = item.color || Colors.accent;
    
    return (
      <TouchableOpacity
        style={[
          styles.itemRow,
          isSelected && { backgroundColor: catColor + '20', borderColor: catColor },
        ]}
        onPress={() => {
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
              <Feather name="x" size={18} color={Colors.textSub} />
            </TouchableOpacity>
          </View>

          {/* Error Message */}
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>⚠ {error}</Text>
            </View>
          )}

          {/* List Content */}
          {loading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator color={Colors.accent} size="large" />
              <Text style={styles.loaderText}>Loading categories...</Text>
            </View>
          ) : (
            <FlatList
              data={categories}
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

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 16, 31, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Colors.bgAlt,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: '80%',
    paddingBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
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
    borderColor: Colors.border,
  },
  title: {
    ...Typography.lg,
    color: Colors.text,
    fontWeight: '800',
  },
  subtitle: {
    ...Typography.xs,
    color: Colors.textSub,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    backgroundColor: Colors.expenseDim,
    padding: 12,
    margin: 16,
    borderRadius: Radius.md,
  },
  errorText: {
    ...Typography.sm,
    color: Colors.expense,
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
    color: Colors.textMuted,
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
    backgroundColor: Colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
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
    color: Colors.text,
    fontWeight: '600',
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    ...Typography.sm,
    color: Colors.textMuted,
  },
  manageBtn: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 14,
    backgroundColor: Colors.surface2,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  manageBtnText: {
    ...Typography.sm,
    color: Colors.accentLight,
    fontWeight: '700',
  },
});
