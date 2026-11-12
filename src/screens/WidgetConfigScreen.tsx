import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView, StatusBar } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useRoute } from '@react-navigation/native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { CategoryRow, fetchAllCategories, setWidgetCategory, fetchAggregatedTotalsByCategory } from '../db';
import { Radius, Typography } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList, WidgetConfigRouteProp } from '../types/navigation';
import { CategoryWidget } from '../../widgets/CategoryWidget';

export default function WidgetConfigScreen({
  navigation,
}: {
  navigation: NativeStackNavigationProp<RootStackParamList, 'WidgetConfig'>;
}) {
  const { colors, isDark } = useTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);
  const route = useRoute<WidgetConfigRouteProp>();
  const widgetId = route.params?.widgetId ? Number(route.params.widgetId) : 0;
  
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  
  useEffect(() => {
    fetchAllCategories().then(setCategories).catch(console.error);
  }, []);

  const handleSelectCategory = async (categoryName: string) => {
    if (widgetId) {
      await setWidgetCategory(widgetId, categoryName);
      
      // Request widget update for the new category mapping
      try {
        const allTotals = await fetchAggregatedTotalsByCategory();
        const categoryData = allTotals.find(c => c.categoryName === categoryName);
        requestWidgetUpdate({
          widgetName: 'CategoryWidget',
          renderWidget: () => <CategoryWidget categoryData={categoryData} categoryName={categoryName} />,
        });
      } catch(e) {
        console.error(e);
      }
    }
    
    // After selection, we close the app config or go back
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={colors.surface} />
      
      <View style={styles.header}>
        <Text style={styles.title}>Widget Category</Text>
        <Text style={styles.sub}>Choose the category to display on your widget</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={styles.card}
            onPress={() => handleSelectCategory(cat.name)}
          >
            <View style={[styles.iconWrapper, { backgroundColor: cat.color || colors.surface2 }]}>
              <Text style={styles.iconText}>{cat.icon || '🏷️'}</Text>
            </View>
            <Text style={styles.catName}>{cat.name}</Text>
          </TouchableOpacity>
        ))}
        {categories.length === 0 && (
          <Text style={styles.emptyText}>No categories available. Please create some first.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    padding: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: {
    ...Typography.xl,
    fontWeight: '800',
    color: colors.text,
  },
  sub: {
    ...Typography.sm,
    color: colors.textSub,
    marginTop: 4,
  },
  scroll: {
    padding: 16,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: Radius.lg,
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  iconText: {
    fontSize: 20,
  },
  catName: {
    ...Typography.lg,
    fontWeight: '600',
    color: colors.text,
  },
  emptyText: {
    ...Typography.base,
    color: colors.textSub,
    textAlign: 'center',
    marginTop: 40,
  },
});
