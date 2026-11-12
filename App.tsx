// ============================================================
// App.tsx
// Budget Tool — Root Component & Navigation
// ============================================================

import React, { useEffect, useState, useMemo } from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { NavigationContainer, LinkingOptions, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationProp } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './src/queryClient';
import { Feather } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';

import { initDatabase } from './src/db';
import { SmartInputBar } from './src/SmartInputBar';
import type { RootStackParamList, RootTabParamList, QuickAddRouteProp } from './src/types/navigation';

import InboxScreen          from './src/screens/InboxScreen';
import EntityChatScreen     from './src/screens/EntityChatScreen';
import DashboardScreen      from './src/screens/DashboardScreen';
import AllTransactionsScreen from './src/screens/AllTransactionsScreen';
import EditTransactionScreen from './src/screens/EditTransactionScreen';
import CategoryManagerScreen from './src/screens/CategoryManagerScreen';
import WidgetConfigScreen    from './src/screens/WidgetConfigScreen';
import { Typography } from './src/theme';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { ToastProvider } from './src/theme/ToastContext';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<RootTabParamList>();

// ─────────────────────────────────────────────────────────────
// DEEP LINKING
// ─────────────────────────────────────────────────────────────

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['budget-tool://'],
  config: {
    screens: {
      QuickAdd:        { path: 'add' },
      WidgetConfig:    'widget-config',
      Tabs: {
        screens: {
          Dashboard:       'dashboard',
          AllTransactions: 'history',
        }
      }
    },
  },
};

// ─────────────────────────────────────────────────────────────
// QUICK ADD SCREEN (MODAL)
// ─────────────────────────────────────────────────────────────

function QuickAddScreen({
  navigation,
}: {
  navigation: NativeStackNavigationProp<RootStackParamList, 'QuickAdd'>;
}) {
  const route = useRoute<QuickAddRouteProp>();
  const initialToggle = route.params?.type ?? undefined;
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);

  return (
    <BlurView intensity={isDark ? 50 : 80} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill}>
      <SafeAreaView style={styles.qaRoot}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
        <View style={styles.qaHeader}>
        <View>
          <Text style={styles.qaTitle}>Quick Add</Text>
          <Text style={styles.qaSub}>
            {initialToggle === 'income'
              ? 'Logging income'
              : initialToggle === 'expense'
              ? 'Logging expense'
              : 'Log a transaction instantly'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.qaClose}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Close"
          accessibilityRole="button"
        >
          <Text style={styles.qaCloseText}>✕</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.qaInputWrapper}>
        <SmartInputBar
          forceFocus
          initialToggle={initialToggle}
          onSubmit={(transaction) => {
            const entityName =
              transaction.description?.trim() || transaction.category || 'Uncategorized';
            navigation.goBack();
            setTimeout(() => {
              navigation.navigate('EntityChat', { entityName });
            }, 50);
          }}
        />
        </View>
      </SafeAreaView>
    </BlurView>
  );
}

// ─────────────────────────────────────────────────────────────
// TAB NAVIGATOR
// ─────────────────────────────────────────────────────────────

function TabNavigator() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle:      { backgroundColor: colors.surface, shadowColor: 'transparent', elevation: 0 },
        headerTintColor:  colors.text,
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 5),
          paddingTop: 5,
          height: 60 + Math.max(insets.bottom, 0),
        },
        tabBarIcon: ({ color, size }) => {
          let iconName: any = 'home';
          if (route.name === 'Dashboard') iconName = 'pie-chart';
          else if (route.name === 'Inbox') iconName = 'plus-circle';
          else if (route.name === 'AllTransactions') iconName = 'list';
          else if (route.name === 'CategoryManager') iconName = 'settings';
          return <Feather name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen 
        name="Dashboard" 
        component={DashboardScreen} 
        options={{ title: 'Analytics' }} 
      />
      <Tab.Screen 
        name="Inbox" 
        component={InboxScreen} 
        options={{ title: 'Add' }} 
      />
      <Tab.Screen 
        name="AllTransactions" 
        component={AllTransactionsScreen} 
        options={{ title: 'History' }} 
      />
      <Tab.Screen 
        name="CategoryManager" 
        component={CategoryManagerScreen} 
        options={{ title: 'Settings' }} 
      />
    </Tab.Navigator>
  );
}

// ─────────────────────────────────────────────────────────────
// ROOT COMPONENT
// ─────────────────────────────────────────────────────────────

function MainApp() {
  const [dbReady, setDbReady]   = useState(false);
  const [dbError, setDbError]   = useState<string | null>(null);
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);

  useEffect(() => {
    initDatabase()
      .then(() => setDbReady(true))
      .catch((err: Error) => {
        console.error('[App] DB init failed:', err);
        setDbError(err.message);
      });
  }, []);

  if (!dbReady) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.bg} />
        <View style={styles.loadingRow}>
          {dbError ? (
            <Text style={styles.errorText}>⚠ DB Error: {dbError}</Text>
          ) : (
            <>
              <ActivityIndicator color={colors.accent} size="small" />
              <Text style={styles.loadingText}>  Opening database…</Text>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const navTheme = isDark ? DarkTheme : DefaultTheme;
  const customNavTheme = {
    ...navTheme,
    colors: {
      ...navTheme.colors,
      background: colors.bg,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.accent,
    },
  };

  return (
    <NavigationContainer linking={linking} theme={customNavTheme}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.bg} />
      <Stack.Navigator
        screenOptions={{
          headerStyle:      { backgroundColor: colors.surface },
          headerTintColor:  colors.text,
          headerTitleStyle: { fontWeight: '700', fontSize: 17 },
          contentStyle:     { backgroundColor: colors.bg },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen 
          name="Tabs" 
          component={TabNavigator} 
          options={{ headerShown: false }} 
        />
        <Stack.Screen
          name="EntityChat"
          component={EntityChatScreen}
          options={({ route }) => ({
            title: route.params.entityName || 'Entries',
            headerBackTitleVisible: false,
          })}
        />
        <Stack.Screen
          name="QuickAdd"
          component={QuickAddScreen}
          options={{
            presentation:  'transparentModal',
            headerShown:   false,
            animation:     'slide_from_bottom',
            contentStyle:  { backgroundColor: 'transparent' }
          }}
        />
        <Stack.Screen
          name="EditTransaction"
          component={EditTransactionScreen}
          options={{
            presentation: 'modal',
            headerShown: false,
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="WidgetConfig"
          component={WidgetConfigScreen}
          options={{
            presentation: 'modal',
            headerShown: false,
            animation: 'slide_from_bottom',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <QueryClientProvider client={queryClient}>
          <MainApp />
        </QueryClientProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────

const getStyles = (colors: any) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  loadingRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: colors.textSub,
    ...Typography.base,
  },
  errorText: {
    color: colors.expense,
    ...Typography.base,
  },
  qaRoot: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  qaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border + '50',
  },
  qaTitle: {
    ...Typography.xl,
    fontWeight: '800',
    color: colors.text,
  },
  qaSub: {
    ...Typography.sm,
    color: colors.textSub,
    marginTop: 2,
  },
  qaClose: {
    padding: 8,
    backgroundColor: colors.surface2 + '80',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border + '50',
  },
  qaCloseText: {
    color: colors.textSub,
    fontSize: 16,
    fontWeight: '600',
  },
  qaInputWrapper: {
    flex: 1,
    padding: 12,
  },
});
