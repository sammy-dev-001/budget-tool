import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';

export type RootStackParamList = {
  Inbox: undefined;
  Dashboard: undefined;
  /** QuickAdd can receive an optional type to pre-select the toggle */
  QuickAdd: { type?: 'income' | 'expense' } | undefined;
  EntityChat: { entityName: string };
  /** Full chronological transaction list */
  AllTransactions: undefined;
  EditTransaction: { transactionId: number };
};

export type RootNavigationProp = NativeStackNavigationProp<RootStackParamList>;
export type EntityChatRouteProp   = RouteProp<RootStackParamList, 'EntityChat'>;
export type DashboardRouteProp    = RouteProp<RootStackParamList, 'Dashboard'>;
export type QuickAddRouteProp     = RouteProp<RootStackParamList, 'QuickAdd'>;
export type EditTransactionRouteProp = RouteProp<RootStackParamList, 'EditTransaction'>;
