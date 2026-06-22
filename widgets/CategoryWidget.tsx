import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { HexColor } from 'react-native-android-widget/src/widgets/utils/style.props';
import { CategoryTotal } from '../src/db';

const BG         = '#07101f' as HexColor;
const SURFACE    = '#0f1f35' as HexColor;
const TEXT_PRI   = '#e8f0fe' as HexColor;
const TEXT_SEC   = '#7a9cc8' as HexColor;
const GREEN      = '#10d97e' as HexColor;
const RED        = '#ff6b6b' as HexColor;
const BORDER     = '#1e3a5f' as HexColor;

export interface CategoryWidgetProps {
  categoryData?: CategoryTotal;
  categoryName?: string;
}

export function CategoryWidget({ categoryData, categoryName }: CategoryWidgetProps) {
  if (!categoryData) {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 20,
          backgroundGradient: { from: SURFACE, to: BG, orientation: 'TOP_BOTTOM' },
          padding: 16,
        }}
        clickAction="OPEN_CONFIG"
      >
        <TextWidget
          text="⚙️ Tap to configure category"
          style={{ fontSize: 14, fontFamily: 'sans-serif-medium', color: TEXT_SEC, textAlign: 'center' }}
        />
      </FlexWidget>
    );
  }

  const { categoryIcon, totalIncome, totalExpense } = categoryData;
  const displayName = categoryName || categoryData.categoryName;
  
  const max = Math.max(totalIncome, totalExpense, 1);
  const incFlex = Math.max(Math.round((totalIncome / max) * 100), 5); // min 5% height
  const expFlex = Math.max(Math.round((totalExpense / max) * 100), 5); // min 5% height
  const spacerIncFlex = 100 - incFlex;
  const spacerExpFlex = 100 - expFlex;

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        borderRadius: 20,
        backgroundGradient: { from: SURFACE, to: BG, orientation: 'TOP_BOTTOM' },
        padding: 14,
      }}
      clickAction="OPEN_DASHBOARD"
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={`${categoryIcon || '🏷️'} ${displayName}`}
            style={{ fontSize: 16, fontFamily: 'sans-serif-bold', color: TEXT_PRI }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'row', flex: 1, justifyContent: 'space-around', alignItems: 'flex-end', marginBottom: 6 }}>
        {/* Income Column */}
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', flex: 1 }}>
          {spacerIncFlex > 0 && <FlexWidget style={{ flex: spacerIncFlex }} />}
          <FlexWidget style={{ flex: incFlex, width: 30, backgroundColor: GREEN, borderRadius: 6, marginBottom: 4 }} />
          <TextWidget text="INC" style={{ fontSize: 9, fontFamily: 'sans-serif-medium', color: TEXT_SEC }} />
        </FlexWidget>
        
        {/* Expense Column */}
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', flex: 1 }}>
          {spacerExpFlex > 0 && <FlexWidget style={{ flex: spacerExpFlex }} />}
          <FlexWidget style={{ flex: expFlex, width: 30, backgroundColor: RED, borderRadius: 6, marginBottom: 4 }} />
          <TextWidget text="EXP" style={{ fontSize: 9, fontFamily: 'sans-serif-medium', color: TEXT_SEC }} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
