// ============================================================
// index.js  —  App Entry Point
// Zero-Friction Expense Tracker
// ============================================================
//
// Must register the widget task handler BEFORE registerRootComponent
// so Android can wake up the JS thread to handle widget events
// even when the app is not in the foreground.
// ============================================================

import { registerRootComponent } from 'expo';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import App from './App';
import { widgetTaskHandler } from './widgets/widgetTaskHandler';

// Register widget lifecycle handler (Android only — no-op on iOS)
registerWidgetTaskHandler(widgetTaskHandler);

// Register the root React component
registerRootComponent(App);
