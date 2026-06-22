import React from 'react';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { QuickAddWidget } from '../widgets/QuickAddWidget';
import { fetchNetBalance } from './db';
import { formatNGN } from './theme';

export async function syncWidgetBalance() {
  try {
    const net = await fetchNetBalance();
    const balance = formatNGN(net, true);
    const balancePositive = net >= 0;

    await requestWidgetUpdate({
      widgetName: 'QuickAddWidget',
      renderWidget: (widgetInfo) => (
        <QuickAddWidget
          height={widgetInfo.height}
          balance={balance}
          balancePositive={balancePositive}
        />
      ),
    });
  } catch (err) {
    console.error('[syncWidgetBalance] Failed to sync widget', err);
  }
}
