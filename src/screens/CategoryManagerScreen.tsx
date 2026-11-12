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
import { CategoryRow } from '../db';
import { Typography, Radius, Shadows, ICON_PRESETS, COLOR_PRESETS, DEFAULT_CATEGORY_ICON, DEFAULT_CATEGORY_COLOR } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useToast } from '../theme/ToastContext';
import { useCategoryManager } from '../hooks/useCategoryManager';
import { exportTransactionsToCSV } from '../utils/exportData';

export default function CategoryManagerScreen() {
  const { colors, isDark } = useTheme();
  const { showToast } = useToast();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const navigation = useNavigation<RootNavigationProp>();
  const {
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
  } = useCategoryManager();

  const handleExport = async () => {
    try {
      showToast('Exporting data...', 'info');
      const success = await exportTransactionsToCSV();
      if (success) {
        showToast('Export successful', 'success');
      } else {
        showToast('No data to export', 'info');
      }
    } catch (err) {
      showToast('Export failed', 'error');
    }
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
              <Feather name="edit-2" size={16} color={colors.textSub} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => handleDelete(item)}
              accessibilityLabel={`Delete ${item.name}`}
              accessibilityRole="button"
            >
              <Feather name="trash-2" size={16} color={colors.expense} />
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
            placeholderTextColor={colors.textMuted}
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
                  <Feather name={iconName as any} size={20} color={selectedIcon === iconName ? colors.accentLight : colors.textMuted} />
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

        {/* Categories Header & Settings */}
        <View style={styles.listHeader}>
          <View>
            <Text style={styles.listTitle}>All Categories</Text>
            <Text style={styles.listSub}>{categories.length} item{categories.length !== 1 ? 's' : ''}</Text>
          </View>
          <TouchableOpacity style={styles.exportBtn} onPress={handleExport}>
            <Feather name="download" size={16} color={colors.accent} />
            <Text style={styles.exportBtnText}>Export CSV</Text>
          </TouchableOpacity>
        </View>

        {/* Categories List */}
        {loading ? (
          <View style={styles.loadingCenter}>
            <ActivityIndicator size="large" color={colors.accent} />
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

const getStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  errorAlert: {
    backgroundColor: colors.expenseDim,
    borderColor: colors.expenseMid,
    borderWidth: 1,
    borderRadius: Radius.md,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
  },
  errorAlertText: {
    ...Typography.sm,
    color: colors.expense,
    fontWeight: '600',
  },
  formContainer: {
    backgroundColor: colors.surface,
    borderRadius: Radius.lg,
    padding: 16,
    margin: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 14,
    ...Shadows.sm,
  },
  formTitle: {
    ...Typography.base,
    fontWeight: '700',
    color: colors.text,
  },
  input: {
    backgroundColor: colors.surface2,
    color: colors.text,
    ...Typography.base,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetSection: {
    gap: 6,
  },
  sectionLabel: {
    ...Typography.xs,
    fontWeight: '700',
    color: colors.textSub,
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
    backgroundColor: colors.surface2,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  presetItemActive: {
    borderColor: colors.accentLight,
    backgroundColor: colors.accentDim,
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
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnSave: {
    backgroundColor: colors.accent,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnTextCancel: {
    ...Typography.base,
    color: colors.textSub,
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
    color: colors.text,
  },
  listSub: {
    ...Typography.xs,
    color: colors.textMuted,
    fontWeight: '600',
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.accentDim,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: colors.accent + '40',
  },
  exportBtnText: {
    ...Typography.sm,
    color: colors.accent,
    fontWeight: '700',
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
    backgroundColor: colors.surface,
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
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
    color: colors.text,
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
    backgroundColor: colors.surface2,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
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
    color: colors.textMuted,
    fontWeight: '600',
  },
});
