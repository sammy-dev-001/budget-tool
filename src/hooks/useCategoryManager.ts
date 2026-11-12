import { useState, useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import {
  fetchAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  CategoryRow,
} from '../db';
import { emitDbUpdated } from '../events';
import { syncWidgetBalance } from '../syncWidget';
import { DEFAULT_CATEGORY_ICON, DEFAULT_CATEGORY_COLOR } from '../theme';

export function useCategoryManager() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState(DEFAULT_CATEGORY_ICON);
  const [selectedColor, setSelectedColor] = useState(DEFAULT_CATEGORY_COLOR);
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
      setSelectedIcon(DEFAULT_CATEGORY_ICON);
      setSelectedColor(DEFAULT_CATEGORY_COLOR);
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
    setSelectedIcon(category.icon || DEFAULT_CATEGORY_ICON);
    setSelectedColor(category.color || DEFAULT_CATEGORY_COLOR);
    setErrorMsg(null);
  };

  const handleCancelEdit = () => {
    setEditingCategory(null);
    setName('');
    setSelectedIcon(DEFAULT_CATEGORY_ICON);
    setSelectedColor(DEFAULT_CATEGORY_COLOR);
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

  return {
    categories,
    loading,
    actionLoading,
    errorMsg,
    name,
    setName,
    selectedIcon,
    setSelectedIcon,
    selectedColor,
    setSelectedColor,
    editingCategory,
    handleSave,
    handleStartEdit,
    handleCancelEdit,
    handleDelete,
  };
}
