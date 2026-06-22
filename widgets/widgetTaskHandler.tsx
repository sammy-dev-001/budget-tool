// ============================================================
// widgets/widgetTaskHandler.tsx
// Budget Tool — Android Widget Task Handler
// ============================================================
//
// Deep links:
//   OPEN_QUICK_ADD → budget-tool://add              (generic)
//   OPEN_EXPENSE   → budget-tool://add?type=expense (pre-selects toggle)
//   OPEN_INCOME    → budget-tool://add?type=income  (pre-selects toggle)
//   OPEN_HISTORY   → budget-tool://history
//
// Balance display:
//   The app writes `widget_balance` and `widget_balance_positive`
//   to react-native-android-widget shared prefs on every transaction
//   save. The widget reads them here and passes them to the component.
// ============================================================

import React from 'react';
import { Linking } from 'react-native';
import { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { QuickAddWidget } from './QuickAddWidget';

// ─────────────────────────────────────────────────────────────
// DEEP LINKS
// ─────────────────────────────────────────────────────────────

const URLS = {
  quickAdd: 'budget-tool://add',
  expense:  'budget-tool://add?type=expense',
  income:   'budget-tool://add?type=income',
  history:  'budget-tool://history',
};

async function openURL(url: string) {
  try {
    const ok = await Linking.canOpenURL(url);
    if (ok) {
      await Linking.openURL(url);
    } else {
      console.warn('[widgetTaskHandler] Cannot open URL:', url);
    }
  } catch (err) {
    console.error('[widgetTaskHandler] openURL error:', err);
  }
}

// ─────────────────────────────────────────────────────────────
// TASK HANDLER
// ─────────────────────────────────────────────────────────────

import { fetchNetBalance } from '../src/db';
import { formatNGN } from '../src/theme';

export async function widgetTaskHandler(
  props: WidgetTaskHandlerProps
): Promise<void> {
  const { widgetAction, clickAction, renderWidget, widgetInfo } = props;

  switch (widgetAction) {
    // ── Render ─────────────────────────────────────────────
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const height = widgetInfo?.height ?? 80;

      let balance: string | undefined;
      let balancePositive: boolean | undefined;

      try {
        const net = await fetchNetBalance();
        balance = formatNGN(net, true);
        balancePositive = net >= 0;
      } catch (err) {
        console.error('[widgetTaskHandler] failed to fetch net balance:', err);
      }

      renderWidget(
        <QuickAddWidget
          height={height}
          balance={balance}
          balancePositive={balancePositive}
        />
      );
      break;
    }

    // ── Clicks ─────────────────────────────────────────────
    case 'WIDGET_CLICK': {
      switch (clickAction) {
        case 'OPEN_QUICK_ADD': await openURL(URLS.quickAdd);  break;
        case 'OPEN_EXPENSE':   await openURL(URLS.expense);   break;
        case 'OPEN_INCOME':    await openURL(URLS.income);    break;
        case 'OPEN_HISTORY':   await openURL(URLS.history);   break;
        default:
          if (__DEV__) console.log('[widgetTaskHandler] Unknown clickAction:', clickAction);
      }
      break;
    }

    case 'WIDGET_DELETED': {
      // Nothing to clean up
      break;
    }

    default: {
      if (__DEV__) console.log('[widgetTaskHandler] Unhandled action:', widgetAction, widgetInfo);
    }
  }
}
