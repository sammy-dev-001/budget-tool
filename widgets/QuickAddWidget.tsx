// ============================================================
// widgets/QuickAddWidget.tsx
// Budget Tool — Premium Android Home Screen Widget
// ============================================================

import React from 'react';
import { FlexWidget, TextWidget, SvgWidget } from 'react-native-android-widget';
import type { HexColor } from 'react-native-android-widget/src/widgets/utils/style.props';

// ─────────────────────────────────────────────────────────────
// TOKENS & THEMES
// ─────────────────────────────────────────────────────────────

const THEMES = {
  dark: {
    BG:         '#07101f' as HexColor,
    SURFACE:    '#0f1f35' as HexColor,
    SURFACE2:   '#162944' as HexColor,
    ACCENT:     '#6366f1' as HexColor,
    ACCENT_MID: '#4f46e5' as HexColor,
    ACCENT_DK:  '#312e81' as HexColor,
    BORDER:     '#1e3a5f' as HexColor,
    TEXT_PRI:   '#e8f0fe' as HexColor,
    TEXT_SEC:   '#7a9cc8' as HexColor,
    TEXT_MUT:   '#3d6080' as HexColor,
    GREEN:      '#10d97e' as HexColor,
    GREEN_MID:  '#059669' as HexColor,
    GREEN_DK:   '#064e3b' as HexColor,
    RED:        '#ff6b6b' as HexColor,
    RED_DK:     '#7f1d1d' as HexColor,
    HIST_DK:    '#1e3a5f' as HexColor,
  },
  light: {
    BG:         '#ffffff' as HexColor,
    SURFACE:    '#f8fafc' as HexColor,
    SURFACE2:   '#f1f5f9' as HexColor,
    ACCENT:     '#4f46e5' as HexColor,
    ACCENT_MID: '#6366f1' as HexColor,
    ACCENT_DK:  '#e0e7ff' as HexColor,
    BORDER:     '#e2e8f0' as HexColor,
    TEXT_PRI:   '#0f172a' as HexColor,
    TEXT_SEC:   '#334155' as HexColor,
    TEXT_MUT:   '#64748b' as HexColor,
    GREEN:      '#059669' as HexColor,
    GREEN_MID:  '#10d97e' as HexColor,
    GREEN_DK:   '#d1fae5' as HexColor,
    RED:        '#dc2626' as HexColor,
    RED_DK:     '#fee2e2' as HexColor,
    HIST_DK:    '#e2e8f0' as HexColor,
  }
};

// ─────────────────────────────────────────────────────────────
// ICONS
// ─────────────────────────────────────────────────────────────

const ICONS = {
  wallet:    (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>`,
  arrowDown: (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="5" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>`,
  arrowUp:   (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="19" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`,
  list:      (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></svg>`,
  plus:      (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  chevron:   (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
  circle:    (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="${c}"><circle cx="12" cy="12" r="8"/></svg>`,
};

// ─────────────────────────────────────────────────────────────
// PROPS
// ─────────────────────────────────────────────────────────────

export interface QuickAddWidgetProps {
  height?: number;
  balance?: string;
  balancePositive?: boolean;
  isDark?: boolean;
  recentTxns?: Array<{
    id: string;
    desc: string;
    amount: string;
    isExpense: boolean;
  }>;
}

// ─────────────────────────────────────────────────────────────
// COMPACT LAYOUT  (< 120dp)
// ─────────────────────────────────────────────────────────────

function CompactWidget({ balance, balancePositive, isDark }: Omit<QuickAddWidgetProps, 'height' | 'recentTxns'>) {
  const theme = isDark ? THEMES.dark : THEMES.light;
  const balanceColor = balancePositive === false ? theme.RED : theme.GREEN;
  const hasBalance   = Boolean(balance);

  return (
    <FlexWidget
      clickAction="OPEN_QUICK_ADD"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 20,
        paddingHorizontal: 14,
        backgroundGradient: { from: theme.SURFACE, to: theme.BG, orientation: 'LEFT_RIGHT' },
      }}
    >
      {/* Accent badge */}
      <FlexWidget
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          justifyContent: 'center',
          alignItems: 'center',
          marginRight: 12,
          backgroundGradient: { from: theme.ACCENT, to: theme.ACCENT_MID, orientation: 'TOP_BOTTOM' },
        }}
      >
        <SvgWidget svg={ICONS.plus('#ffffff')} style={{ width: 20, height: 20 }} />
      </FlexWidget>

      {/* Labels */}
      <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
        <TextWidget
          text="BUDGET TOOL"
          style={{ fontSize: 9, fontFamily: 'sans-serif-medium', color: theme.TEXT_MUT }}
        />
        <TextWidget
          text={hasBalance ? `Balance: ${balance}` : 'Tap to log a transaction'}
          style={{ fontSize: 14, fontFamily: 'sans-serif-medium', color: hasBalance ? balanceColor : theme.TEXT_PRI, marginTop: 2 }}
        />
      </FlexWidget>

      {/* Arrow */}
      <FlexWidget
        style={{ width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.ACCENT_DK }}
      >
        <SvgWidget svg={ICONS.chevron(theme.ACCENT)} style={{ width: 16, height: 16 }} />
      </FlexWidget>
    </FlexWidget>
  );
}

// ─────────────────────────────────────────────────────────────
// ACTION PILL
// ─────────────────────────────────────────────────────────────

function ActionPill({
  svgIcon, label, sublabel, clickAction, gradFrom, labelColor, theme
}: {
  svgIcon: string;
  label: string;
  sublabel?: string;
  clickAction: string;
  gradFrom: HexColor;
  labelColor: HexColor;
  theme: typeof THEMES.dark;
}) {
  return (
    <FlexWidget
      clickAction={clickAction}
      style={{
        flex: 1,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        paddingVertical: 12,
        marginHorizontal: 3,
        backgroundGradient: { from: gradFrom, to: theme.SURFACE, orientation: 'TOP_BOTTOM' },
      }}
    >
      <SvgWidget svg={svgIcon} style={{ width: 24, height: 24, marginBottom: 6 }} />
      <TextWidget
        text={label}
        style={{ fontSize: 12, fontFamily: 'sans-serif-medium', color: labelColor }}
      />
      {sublabel ? (
        <TextWidget
          text={sublabel}
          style={{ fontSize: 9, fontFamily: 'sans-serif', color: theme.TEXT_MUT, marginTop: 2 }}
        />
      ) : null}
    </FlexWidget>
  );
}

// ─────────────────────────────────────────────────────────────
// EXPANDED LAYOUT  (≥ 120dp)
// ─────────────────────────────────────────────────────────────

function ExpandedWidget({ balance, balancePositive, isDark, recentTxns = [] }: Omit<QuickAddWidgetProps, 'height'>) {
  const theme = isDark ? THEMES.dark : THEMES.light;
  const hasBalance   = Boolean(balance);
  const balanceColor = balancePositive === false ? theme.RED : theme.GREEN;

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        borderRadius: 22,
        padding: 14,
        backgroundGradient: { from: theme.SURFACE, to: theme.BG, orientation: 'TOP_BOTTOM' },
      }}
    >
      {/* ── Header ────────────────────────────────────────── */}
      <FlexWidget
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}
      >
        {/* Wordmark */}
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget
            style={{
              width: 28, height: 28, borderRadius: 8,
              justifyContent: 'center', alignItems: 'center', marginRight: 8,
              backgroundGradient: { from: theme.ACCENT, to: theme.ACCENT_MID, orientation: 'TL_BR' },
            }}
          >
            <SvgWidget svg={ICONS.wallet('#ffffff')} style={{ width: 14, height: 14 }} />
          </FlexWidget>
          <TextWidget
            text="Budget Tool"
            style={{ fontSize: 14, fontFamily: 'sans-serif-medium', color: theme.TEXT_PRI }}
          />
        </FlexWidget>

        {/* Balance chip */}
        {hasBalance && (
          <FlexWidget
            style={{ backgroundColor: balancePositive === false ? theme.RED_DK : theme.GREEN_DK, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}
          >
            <TextWidget
              text={`${balancePositive === false ? '↓' : '↑'} ${balance}`}
              style={{ fontSize: 11, fontFamily: 'sans-serif-medium', color: balanceColor }}
            />
          </FlexWidget>
        )}
      </FlexWidget>

      {/* ── 3 Action pills ────────────────────────────────── */}
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginBottom: 10 }}>
        <ActionPill
          svgIcon={ICONS.arrowDown(theme.RED)}
          label="Expense"
          clickAction="OPEN_EXPENSE"
          gradFrom={theme.RED_DK}
          labelColor={theme.RED}
          theme={theme}
        />
        <ActionPill
          svgIcon={ICONS.arrowUp(theme.GREEN)}
          label="Income"
          clickAction="OPEN_INCOME"
          gradFrom={theme.GREEN_DK}
          labelColor={theme.GREEN}
          theme={theme}
        />
        <ActionPill
          svgIcon={ICONS.list(theme.TEXT_SEC)}
          label="History"
          clickAction="OPEN_HISTORY"
          gradFrom={theme.HIST_DK}
          labelColor={theme.TEXT_SEC}
          theme={theme}
        />
      </FlexWidget>

      {/* ── Divider ───────────────────────────────────────── */}
      <FlexWidget style={{ width: 'match_parent', height: 1, backgroundColor: theme.BORDER, marginBottom: 8 }} />

      {/* ── Recent Transactions ───────────────────────────── */}
      <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
        {recentTxns.length === 0 ? (
          <FlexWidget style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <TextWidget text="No recent transactions" style={{ fontSize: 12, color: theme.TEXT_MUT, fontFamily: 'sans-serif-medium' }} />
          </FlexWidget>
        ) : (
          recentTxns.map((txn, index) => (
            <FlexWidget key={txn.id || String(index)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
              <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
                <SvgWidget svg={ICONS.circle(txn.isExpense ? theme.RED : theme.GREEN)} style={{ width: 8, height: 8, marginRight: 8 }} />
                <TextWidget text={txn.desc} style={{ fontSize: 13, color: theme.TEXT_PRI, fontFamily: 'sans-serif' }} />
              </FlexWidget>
              <TextWidget 
                text={`${txn.isExpense ? '-' : '+'}${txn.amount}`} 
                style={{ fontSize: 13, color: txn.isExpense ? theme.RED : theme.GREEN, fontFamily: 'sans-serif-medium' }} 
              />
            </FlexWidget>
          ))
        )}
      </FlexWidget>
    </FlexWidget>
  );
}

// ─────────────────────────────────────────────────────────────
// MAIN EXPORT
// ─────────────────────────────────────────────────────────────

export function QuickAddWidget({ height = 80, balance, balancePositive, isDark = true, recentTxns = [] }: QuickAddWidgetProps) {
  return height >= 160
    ? <ExpandedWidget balance={balance} balancePositive={balancePositive} isDark={isDark} recentTxns={recentTxns} />
    : <CompactWidget  balance={balance} balancePositive={balancePositive} isDark={isDark} />;
}
