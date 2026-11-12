import React from 'react';
import { Appearance } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { QuickAddWidget } from '../widgets/QuickAddWidget';
import { fetchNetBalance, fetchRecentTransactions } from './db';
import { formatNGN } from './theme';

export async function syncWidgetBalance() {
  try {
    const [net, recentTxnsRaw] = await Promise.all([
      fetchNetBalance(),
      fetchRecentTransactions(3)
    ]);
    const balance = formatNGN(net, true);
    const balancePositive = net >= 0;
    
    const recentTxns = recentTxnsRaw.map(t => ({
      id: t.id.toString(),
      desc: t.raw || t.category,
      amount: formatNGN(t.amount, true),
      isExpense: t.type === 'expense'
    }));

    const colorScheme = Appearance.getColorScheme();
    const isDark = colorScheme === 'dark' || colorScheme == null;

    await requestWidgetUpdate({
      widgetName: 'QuickAddWidget',
      renderWidget: (widgetInfo) => (
        <QuickAddWidget
          height={widgetInfo.height}
          balance={balance}
          balancePositive={balancePositive}
          isDark={isDark}
          recentTxns={recentTxns}
        />
      ),
    });
  } catch (err) {
    console.error('[syncWidgetBalance] Failed to sync widget', err);
  }
}
