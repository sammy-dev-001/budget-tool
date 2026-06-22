// ============================================================
// widgets/QuickAddWidget.tsx
// Budget Tool — Premium Android Home Screen Widget
// ============================================================
//
// Design:
//  • Compact (< 120dp): balance readout + tap-to-add
//  • Expanded (≥ 120dp): balance hero + 3 action pills
//    (Expense → budget-tool://add?type=expense,
//     Income  → budget-tool://add?type=income,
//     History → budget-tool://history)
// ============================================================

import React from 'react';
import { FlexWidget, TextWidget, SvgWidget } from 'react-native-android-widget';
import type { HexColor } from 'react-native-android-widget/src/widgets/utils/style.props';

// ─────────────────────────────────────────────────────────────
// TOKENS (must be hex literals for react-native-android-widget)
// ─────────────────────────────────────────────────────────────

const BG         = '#07101f' as HexColor;
const SURFACE    = '#0f1f35' as HexColor;
const SURFACE2   = '#162944' as HexColor;
const ACCENT     = '#6366f1' as HexColor;
const ACCENT_MID = '#4f46e5' as HexColor;
const ACCENT_DK  = '#312e81' as HexColor;
const BORDER     = '#1e3a5f' as HexColor;
const TEXT_PRI   = '#e8f0fe' as HexColor;
const TEXT_SEC   = '#7a9cc8' as HexColor;
const TEXT_MUT   = '#3d6080' as HexColor;
const GREEN      = '#10d97e' as HexColor;
const GREEN_MID  = '#059669' as HexColor;
const GREEN_DK   = '#064e3b' as HexColor;
const RED        = '#ff6b6b' as HexColor;
const RED_DK     = '#7f1d1d' as HexColor;
const HIST_DK    = '#1e3a5f' as HexColor;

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
};

// ─────────────────────────────────────────────────────────────
// PROPS
// ─────────────────────────────────────────────────────────────

export interface QuickAddWidgetProps {
  /** Current height in dp from widgetInfo */
  height?: number;
  /** Formatted balance string e.g. "₦12,450" (written by app on each save) */
  balance?: string;
  /** Whether balance is positive */
  balancePositive?: boolean;
}

// ─────────────────────────────────────────────────────────────
// COMPACT LAYOUT  (< 120dp)
// ─────────────────────────────────────────────────────────────

function CompactWidget({ balance, balancePositive }: Omit<QuickAddWidgetProps, 'height'>) {
  const balanceColor = balancePositive === false ? RED : GREEN;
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
        backgroundGradient: { from: SURFACE, to: BG, orientation: 'LEFT_RIGHT' },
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
          backgroundGradient: { from: ACCENT, to: ACCENT_MID, orientation: 'TOP_BOTTOM' },
        }}
      >
        <SvgWidget svg={ICONS.plus('#ffffff')} style={{ width: 20, height: 20 }} />
      </FlexWidget>

      {/* Labels */}
      <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
        <TextWidget
          text="BUDGET TOOL"
          style={{ fontSize: 9, fontFamily: 'sans-serif-medium', color: TEXT_MUT }}
        />
        <TextWidget
          text={hasBalance ? `Balance: ${balance}` : 'Tap to log a transaction'}
          style={{ fontSize: 14, fontFamily: 'sans-serif-medium', color: hasBalance ? balanceColor : TEXT_PRI, marginTop: 2 }}
        />
      </FlexWidget>

      {/* Arrow */}
      <FlexWidget
        style={{ width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center', backgroundColor: ACCENT_DK }}
      >
        <SvgWidget svg={ICONS.chevron('#6366f1')} style={{ width: 16, height: 16 }} />
      </FlexWidget>
    </FlexWidget>
  );
}

// ─────────────────────────────────────────────────────────────
// ACTION PILL
// ─────────────────────────────────────────────────────────────

function ActionPill({
  svgIcon, label, sublabel, clickAction, gradFrom, labelColor,
}: {
  svgIcon: string;
  label: string;
  sublabel?: string;
  clickAction: string;
  gradFrom: HexColor;
  labelColor: HexColor;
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
        backgroundGradient: { from: gradFrom, to: SURFACE, orientation: 'TOP_BOTTOM' },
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
          style={{ fontSize: 9, fontFamily: 'sans-serif', color: TEXT_MUT, marginTop: 2 }}
        />
      ) : null}
    </FlexWidget>
  );
}

// ─────────────────────────────────────────────────────────────
// EXPANDED LAYOUT  (≥ 120dp)
// ─────────────────────────────────────────────────────────────

function ExpandedWidget({ balance, balancePositive }: Omit<QuickAddWidgetProps, 'height'>) {
  const hasBalance   = Boolean(balance);
  const balanceColor = balancePositive === false ? RED : GREEN;

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        borderRadius: 22,
        padding: 14,
        backgroundGradient: { from: SURFACE, to: BG, orientation: 'TOP_BOTTOM' },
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
              backgroundGradient: { from: ACCENT, to: ACCENT_MID, orientation: 'TL_BR' },
            }}
          >
            <SvgWidget svg={ICONS.wallet('#ffffff')} style={{ width: 14, height: 14 }} />
          </FlexWidget>
          <TextWidget
            text="Budget Tool"
            style={{ fontSize: 14, fontFamily: 'sans-serif-medium', color: TEXT_PRI }}
          />
        </FlexWidget>

        {/* Balance chip */}
        {hasBalance && (
          <FlexWidget
            style={{ backgroundColor: balancePositive === false ? RED_DK : GREEN_DK, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}
          >
            <TextWidget
              text={`${balancePositive === false ? '↓' : '↑'} ${balance}`}
              style={{ fontSize: 11, fontFamily: 'sans-serif-medium', color: balanceColor }}
            />
          </FlexWidget>
        )}
      </FlexWidget>

      {/* ── Divider ───────────────────────────────────────── */}
      <FlexWidget
        style={{ width: 'match_parent', height: 1, backgroundColor: BORDER, marginBottom: 10 }}
      />

      {/* ── 3 Action pills ────────────────────────────────── */}
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', flex: 1 }}>
        <ActionPill
          svgIcon={ICONS.arrowDown('#ff6b6b')}
          label="Expense"
          sublabel="log spending"
          clickAction="OPEN_EXPENSE"
          gradFrom={RED_DK}
          labelColor={RED}
        />
        <ActionPill
          svgIcon={ICONS.arrowUp('#10d97e')}
          label="Income"
          sublabel="log income"
          clickAction="OPEN_INCOME"
          gradFrom={GREEN_DK}
          labelColor={GREEN}
        />
        <ActionPill
          svgIcon={ICONS.list('#7a9cc8')}
          label="History"
          sublabel="all entries"
          clickAction="OPEN_HISTORY"
          gradFrom={HIST_DK}
          labelColor={TEXT_SEC}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

// ─────────────────────────────────────────────────────────────
// MAIN EXPORT
// ─────────────────────────────────────────────────────────────

export function QuickAddWidget({ height = 80, balance, balancePositive }: QuickAddWidgetProps) {
  return height >= 120
    ? <ExpandedWidget balance={balance} balancePositive={balancePositive} />
    : <CompactWidget  balance={balance} balancePositive={balancePositive} />;
}
