const fs = require('fs');

const handler = fs.readFileSync('widgets/widgetTaskHandler.tsx', 'utf8');
const widget  = fs.readFileSync('widgets/QuickAddWidget.tsx', 'utf8');
const indexJs = fs.readFileSync('index.js', 'utf8');
const appJson = JSON.parse(fs.readFileSync('app.json', 'utf8'));

const widgetPlugin = appJson.expo.plugins.find(function(p) {
  return Array.isArray(p) && p[0] === 'react-native-android-widget';
});
const widgetName = widgetPlugin && widgetPlugin[1] && widgetPlugin[1].widgets && widgetPlugin[1].widgets[0] && widgetPlugin[1].widgets[0].name;

const checks = [
  ['Handler imports WidgetTaskHandlerProps',                    handler.includes('WidgetTaskHandlerProps')],
  ['Handler has WIDGET_CLICK case (not OPEN_QUICK_ADD)',        handler.includes("case 'WIDGET_CLICK'") && !handler.includes("case 'OPEN_QUICK_ADD'")],
  ['Handler destructures clickAction from props',               handler.includes('clickAction')],
  ['Handler guards: clickAction === OPEN_QUICK_ADD',            handler.includes("clickAction === 'OPEN_QUICK_ADD'")],
  ['Widget uses FlexWidget/TextWidget (no raw RN View/Text)',   !widget.includes('<View') && widget.includes('FlexWidget')],
  ['registerWidgetTaskHandler before registerRootComponent',    indexJs.indexOf('registerWidgetTaskHandler') < indexJs.indexOf('registerRootComponent')],
  ['Expo scheme is budget-tool',                                appJson.expo.scheme === 'budget-tool'],
  ['Android intentFilters declared',                            !!(appJson.expo.android.intentFilters && appJson.expo.android.intentFilters.length > 0)],
  ['Widget plugin in app.json',                                 !!widgetPlugin],
  ['Widget name is QuickAddWidget',                             widgetName === 'QuickAddWidget'],
  ['assets/icon.png exists',                                    fs.existsSync('assets/icon.png')],
  ['assets/widget-preview.png exists',                         fs.existsSync('assets/widget-preview.png')],
];

var allPassed = true;
checks.forEach(function(item) {
  var label = item[0], pass = item[1];
  console.log((pass ? '[PASS]' : '[FAIL]') + ' ' + label);
  if (!pass) allPassed = false;
});
console.log('');
console.log(allPassed ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED');
