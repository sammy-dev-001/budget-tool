// ============================================================
// App.tsx
// Budget Tool — Root Component & Navigation
// ============================================================

import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  NativeStackNavigationProp,
} from '@react-navigation/native-stack';
import { initDatabase } from './src/db';
import { SmartInputBar } from './src/SmartInputBar';
import type { RootStackParamList } from './src/types/navigation';
import type { QuickAddRouteProp } from './src/types/navigation';
import { useRoute } from '@react-navigation/native';

import InboxScreen          from './src/screens/InboxScreen';
import EntityChatScreen     from './src/screens/EntityChatScreen';
import DashboardScreen      from './src/screens/DashboardScreen';
import AllTransactionsScreen from './src/screens/AllTransactionsScreen';
import EditTransactionScreen from './src/screens/EditTransactionScreen';
import CategoryManagerScreen from './src/screens/CategoryManagerScreen';
import WidgetConfigScreen    from './src/screens/WidgetConfigScreen';
import { Colors, Radius, Typography } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

// ─────────────────────────────────────────────────────────────
// DEEP LINKING
// ─────────────────────────────────────────────────────────────

const linking = {
  prefixes: ['budget-tool://'],
  config: {
    screens: {
      // budget-tool://add           → QuickAdd (no type)
      // budget-tool://add?type=expense → QuickAdd pre-selected
      QuickAdd:        { path: 'add' },
      Dashboard:       'dashboard',
      AllTransactions: 'history',
      WidgetConfig:    'widget-config',
    },
  },
};

// ─────────────────────────────────────────────────────────────
// QUICK ADD SCREEN
// ─────────────────────────────────────────────────────────────

function QuickAddScreen({
  navigation,
}: {
  navigation: NativeStackNavigationProp<RootStackParamList, 'QuickAdd'>;
}) {
  // Read optional type param from deep link / widget
  const route = useRoute<QuickAddRouteProp>();
  const initialToggle = route.params?.type ?? undefined;

  return (
    <SafeAreaView style={styles.qaRoot}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg} />

      {/* Header */}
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

      {/* Input */}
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
  );
}

// ─────────────────────────────────────────────────────────────
// ROOT COMPONENT
// ─────────────────────────────────────────────────────────────

export default function App() {
  const [dbReady, setDbReady]   = useState(false);
  const [dbError, setDbError]   = useState<string | null>(null);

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
        <StatusBar barStyle="light-content" backgroundColor={Colors.bg} />
        <View style={styles.loadingRow}>
          {dbError ? (
            <Text style={styles.errorText}>⚠ DB Error: {dbError}</Text>
          ) : (
            <>
              <ActivityIndicator color={Colors.accent} size="small" />
              <Text style={styles.loadingText}>  Opening database…</Text>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <NavigationContainer linking={linking}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg} />
      <Stack.Navigator
        initialRouteName="Inbox"
        screenOptions={{
          headerStyle:      { backgroundColor: Colors.surface },
          headerTintColor:  Colors.text,
          headerTitleStyle: { fontWeight: '700', fontSize: 17 },
          contentStyle:     { backgroundColor: Colors.bg },
          headerShadowVisible: false,
        }}
      >
        {/* ── Inbox ──────────────────────────────────────── */}
        <Stack.Screen
          name="Inbox"
          component={InboxScreen}
          options={({ navigation }) => ({
            title: 'Budget Tool',
            headerRight: () => (
              <View style={styles.headerButtons}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('AllTransactions')}
                  style={styles.headerBtn}
                  accessibilityLabel="All transactions"
                  accessibilityRole="button"
                >
                  <Text style={styles.headerBtnText}>🧾</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('CategoryManager')}
                  style={styles.headerBtn}
                  accessibilityLabel="Manage categories"
                  accessibilityRole="button"
                >
                  <Text style={styles.headerBtnText}>🏷️</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Dashboard')}
                  style={styles.headerBtn}
                  accessibilityLabel="Open dashboard"
                  accessibilityRole="button"
                >
                  <Text style={styles.headerBtnText}>📊</Text>
                </TouchableOpacity>
              </View>
            ),
          })}
        />

        {/* ── Dashboard ──────────────────────────────────── */}
        <Stack.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ title: 'Analytics' }}
        />

        {/* ── All Transactions ───────────────────────────── */}
        <Stack.Screen
          name="AllTransactions"
          component={AllTransactionsScreen}
          options={{ title: 'All Transactions' }}
        />

        {/* ── Entity Chat ────────────────────────────────── */}
        <Stack.Screen
          name="EntityChat"
          component={EntityChatScreen}
          options={({ route }) => ({
            title: route.params.entityName || 'Entries',
            headerBackTitleVisible: false,
          })}
        />

        {/* ── Quick Add (modal) ──────────────────────────── */}
        <Stack.Screen
          name="QuickAdd"
          component={QuickAddScreen}
          options={{
            presentation:  'modal',
            headerShown:   false,
            animation:     'slide_from_bottom',
          }}
        />

        {/* ── Edit Transaction (modal) ────────────────────── */}
        <Stack.Screen
          name="EditTransaction"
          component={EditTransactionScreen}
          options={{
            presentation: 'modal',
            headerShown: false,
            animation: 'slide_from_bottom',
          }}
        />

        {/* ── Category Manager ───────────────────────────── */}
        <Stack.Screen
          name="CategoryManager"
          component={CategoryManagerScreen}
          options={{
            title: 'Manage Categories',
            headerStyle: { backgroundColor: Colors.surface },
            headerTintColor: Colors.text,
          }}
        />

        {/* ── Widget Configuration ───────────────────────── */}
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

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  loadingRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: Colors.textSub,
    ...Typography.base,
  },
  errorText: {
    color: Colors.expense,
    ...Typography.base,
  },

  // ── Header buttons ──────────────────────────────────────
  headerButtons: {
    flexDirection: 'row',
    gap: 4,
  },
  headerBtn: {
    padding: 6,
  },
  headerBtnText: {
    fontSize: 20,
  },

  // ── QuickAdd screen ─────────────────────────────────────
  qaRoot: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  qaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  qaTitle: {
    ...Typography.xl,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.5,
  },
  qaSub: {
    ...Typography.sm,
    color: Colors.textSub,
    marginTop: 3,
  },
  qaClose: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qaCloseText: {
    ...Typography.base,
    color: Colors.textSub,
    fontWeight: '600',
  },
  qaInputWrapper: {
    paddingHorizontal: 12,
    paddingTop: 16,
  },
});
