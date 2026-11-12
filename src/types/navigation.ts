import { NavigatorScreenParams, RouteProp, CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

export type RootTabParamList = {
  Dashboard: undefined;
  Inbox: undefined;
  AllTransactions: { filter?: string } | undefined;
  CategoryManager: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<RootTabParamList>;
  QuickAdd: { type?: 'income' | 'expense' } | undefined;
  EntityChat: { entityName: string };
  EditTransaction: { transactionId: number };
  WidgetConfig: { widgetId: number };
};

export type RootNavigationProp = CompositeNavigationProp<
  NativeStackNavigationProp<RootStackParamList>,
  BottomTabNavigationProp<RootTabParamList>
>;
export type RootTabNavigationProp = BottomTabNavigationProp<RootTabParamList>;

export type AllTransactionsRouteProp = RouteProp<RootTabParamList, 'AllTransactions'>;
export type EntityChatRouteProp   = RouteProp<RootStackParamList, 'EntityChat'>;
export type DashboardRouteProp    = RouteProp<RootTabParamList, 'Dashboard'>;
export type QuickAddRouteProp     = RouteProp<RootStackParamList, 'QuickAdd'>;
export type EditTransactionRouteProp = RouteProp<RootStackParamList, 'EditTransaction'>;
export type WidgetConfigRouteProp    = RouteProp<RootStackParamList, 'WidgetConfig'>;
