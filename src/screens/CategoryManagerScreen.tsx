// ============================================================
// screens/CategoryManagerScreen.tsx
// Budget Tool — Category Manager (CRUD UI)
// ============================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RootNavigationProp } from '../types/navigation';
import { Feather } from '@expo/vector-icons';
import {
  fetchAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  CategoryRow,
} from '../db';
import { emitDbUpdated } from '../events';
import { syncWidgetBalance } from '../syncWidget';
import { Colors, Typography, Radius, Shadows } from '../theme';

const ICON_PRESETS = [
  'coffee', 'truck', 'zap', 'film', 'dollar-sign', 'shopping-cart', 'activity', 'book', 'navigation', 
  'home', 'briefcase', 'grid', 'smile', 'heart', 'feather', 'gift', 'scissors', 'monitor', 'music', 
  'camera', 'smartphone', 'tag', 'star'
];

const COLOR_PRESETS = [
  '#EF4444', // Red
  '#3B82F6', // Blue
  '#F59E0B', // Orange
  '#10B981', // Emerald
  '#A855F7', // Purple
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#10D97E', // Mint Green
  '#6B7280', // Gray
  '#F43F5E', // Rose
  '#84CC16', // Lime
  '#14B8A6', // Teal
];

export default function CategoryManagerScreen() {
  const navigation = useNavigation<RootNavigationProp>();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('tag');
  const [selectedColor, setSelectedColor] = useState('#6B7280');
  const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      setErrorMsg(null);
      const list = await fetchAllCategories();
      setCategories(list);
    } catch (err) {
      console.error('[CategoryManager] Fetch error:', err);
      setErrorMsg('Failed to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('Invalid Name', 'Category name cannot be empty.');
      return;
    }

    setActionLoading(true);
    setErrorMsg(null);

    try {
      if (editingCategory) {
        // Prevent editing Uncategorized to avoid DB constraints issue
        if (editingCategory.name === 'Uncategorized') {
          Alert.alert('System Category', 'The default "Uncategorized" category cannot be edited.');
          setActionLoading(false);
          return;
        }

        await updateCategory(
          editingCategory.id,
          trimmedName,
          selectedIcon,
          selectedColor
        );
      } else {
        // Check for duplicates
        const lowerName = trimmedName.toLowerCase();
        const duplicate = categories.some((c) => c.name.toLowerCase() === lowerName);
        if (duplicate) {
          Alert.alert('Duplicate Category', 'A category with this name already exists.');
          setActionLoading(false);
          return;
        }

        await createCategory(trimmedName, selectedIcon, selectedColor);
      }

      // Reset form
      setName('');
      setSelectedIcon('tag');
      setSelectedColor('#6B7280');
      setEditingCategory(null);

      // Reload & Sync
      await loadCategories();
      emitDbUpdated();
      syncWidgetBalance();
    } catch (err) {
      console.error('[CategoryManager] Save error:', err);
      setErrorMsg('Failed to save category. Please try again.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartEdit = (category: CategoryRow) => {
    if (category.name === 'Uncategorized') {
      Alert.alert('System Category', 'The default "Uncategorized" category cannot be modified.');
      return;
    }
    setEditingCategory(category);
    setName(category.name);
    setSelectedIcon(category.icon || 'tag');
    setSelectedColor(category.color || '#6B7280');
    setErrorMsg(null);
  };

  const handleCancelEdit = () => {
    setEditingCategory(null);
    setName('');
    setSelectedIcon('tag');
    setSelectedColor('#6B7280');
    setErrorMsg(null);
  };

  const handleDelete = (category: CategoryRow) => {
    if (category.name === 'Uncategorized') {
      Alert.alert('System Category', 'The default "Uncategorized" category cannot be deleted.');
      return;
    }

    Alert.alert(
      'Delete Category',
      `Are you sure you want to delete "${category.name}"? Transactions under this category will become Uncategorized.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await deleteCategory(category.id);
              await loadCategories();
              emitDbUpdated();
              syncWidgetBalance();
            } catch (err) {
              console.error('[CategoryManager] Delete error:', err);
              setErrorMsg('Failed to delete category.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const renderCategoryItem = ({ item }: { item: CategoryRow }) => {
    const isUncategorized = item.name === 'Uncategorized';
    const catColor = item.color || '#6B7280';
    return (
      <TouchableOpacity 
        style={styles.catRow} 
        activeOpacity={0.7}
        onPress={() => navigation.navigate('AllTransactions', { filter: item.name })}
      >
        {/* Color / Emoji Badge */}
        <View style={[styles.avatar, { backgroundColor: catColor + '20', borderColor: catColor }]}>
          <Feather name={(item.icon as any) || 'tag'} size={18} color={catColor} />
        </View>

        {/* Text Details */}
        <View style={styles.catDetails}>
          <Text style={styles.catName}>{item.name}</Text>
          <Text style={[styles.colorBubbleText, { color: catColor }]}>{catColor}</Text>
        </View>

        {/* Action Buttons */}
        {!isUncategorized && (
          <View style={styles.rowActions}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => handleStartEdit(item)}
              accessibilityLabel={`Edit ${item.name}`}
              accessibilityRole="button"
            >
              <Feather name="edit-2" size={16} color={Colors.textSub} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => handleDelete(item)}
              accessibilityLabel={`Delete ${item.name}`}
              accessibilityRole="button"
            >
              <Feather name="trash-2" size={16} color={Colors.expense} />
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        {/* Error Alert Box */}
        {errorMsg && (
          <View style={styles.errorAlert}>
            <Text style={styles.errorAlertText}>⚠️ {errorMsg}</Text>
          </View>
        )}

        {/* Form Container */}
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>
            {editingCategory ? 'Edit Category' : 'Create Custom Category'}
          </Text>

          {/* Name Input */}
          <TextInput
            style={styles.input}
            placeholder="Category Name"
            placeholderTextColor={Colors.textMuted}
            value={name}
            onChangeText={setName}
            maxLength={25}
            autoCorrect={false}
            accessibilityLabel="Category name input"
          />

          {/* Icon Preset List */}
          <View style={styles.presetSection}>
            <Text style={styles.sectionLabel}>Select Icon</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollList}>
              {ICON_PRESETS.map((iconName) => (
                <TouchableOpacity
                  key={iconName}
                  style={[
                    styles.presetItem,
                    selectedIcon === iconName && styles.presetItemActive,
                  ]}
                  onPress={() => setSelectedIcon(iconName)}
                >
                  <Feather name={iconName as any} size={20} color={selectedIcon === iconName ? Colors.accentLight : Colors.textMuted} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Color Preset List */}
          <View style={styles.presetSection}>
            <Text style={styles.sectionLabel}>Select Color</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollList}>
              {COLOR_PRESETS.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[
                    styles.colorPresetItem,
                    { backgroundColor: color },
                    selectedColor === color && styles.colorPresetActive,
                  ]}
                  onPress={() => setSelectedColor(color)}
                />
              ))}
            </ScrollView>
          </View>

          {/* Actions */}
          <View style={styles.formActions}>
            {editingCategory && (
              <TouchableOpacity
                style={[styles.btn, styles.btnCancel]}
                onPress={handleCancelEdit}
                disabled={actionLoading}
              >
                <Text style={styles.btnTextCancel}>Cancel</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[
                styles.btn,
                styles.btnSave,
                { backgroundColor: selectedColor },
                actionLoading && styles.btnDisabled,
              ]}
              onPress={handleSave}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.btnTextSave}>
                  {editingCategory ? 'Save Changes' : 'Create Category'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Categories Header */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>All Categories</Text>
          <Text style={styles.listSub}>{categories.length} item{categories.length !== 1 ? 's' : ''}</Text>
        </View>

        {/* Categories List */}
        {loading ? (
          <View style={styles.loadingCenter}>
            <ActivityIndicator size="large" color={Colors.accent} />
          </View>
        ) : (
          <FlatList
            data={categories}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderCategoryItem}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No categories found</Text>
              </View>
            }
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  flex: {
    flex: 1,
  },
  errorAlert: {
    backgroundColor: Colors.expenseDim,
    borderColor: Colors.expenseMid,
    borderWidth: 1,
    borderRadius: Radius.md,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
  },
  errorAlertText: {
    ...Typography.sm,
    color: Colors.expense,
    fontWeight: '600',
  },
  formContainer: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 16,
    margin: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 14,
    ...Shadows.sm,
  },
  formTitle: {
    ...Typography.base,
    fontWeight: '700',
    color: Colors.text,
  },
  input: {
    backgroundColor: Colors.surface2,
    color: Colors.text,
    ...Typography.base,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetSection: {
    gap: 6,
  },
  sectionLabel: {
    ...Typography.xs,
    fontWeight: '700',
    color: Colors.textSub,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  scrollList: {
    gap: 8,
    paddingVertical: 4,
  },
  presetItem: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface2,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  presetItemActive: {
    borderColor: Colors.accentLight,
    backgroundColor: Colors.accentDim,
  },
  presetEmoji: {
    fontSize: 20,
  },
  colorPresetItem: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorPresetActive: {
    borderColor: '#fff',
    transform: [{ scale: 1.1 }],
  },
  formActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancel: {
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  btnSave: {
    backgroundColor: Colors.accent,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnTextCancel: {
    ...Typography.base,
    color: Colors.textSub,
    fontWeight: '600',
  },
  btnTextSave: {
    ...Typography.base,
    color: '#fff',
    fontWeight: '700',
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
  },
  listTitle: {
    ...Typography.base,
    fontWeight: '700',
    color: Colors.text,
  },
  listSub: {
    ...Typography.xs,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  separator: {
    height: 6,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    marginRight: 12,
  },
  avatarText: {
    fontSize: 18,
  },
  catDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  catName: {
    ...Typography.base,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 2,
  },
  colorBubbleText: {
    ...Typography.xs,
    fontWeight: '600',
    opacity: 0.9,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionBtn: {
    padding: 8,
    backgroundColor: Colors.surface2,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionBtnText: {
    fontSize: 14,
  },
  loadingCenter: {
    paddingVertical: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    ...Typography.sm,
    color: Colors.textMuted,
    fontWeight: '600',
  },
});
