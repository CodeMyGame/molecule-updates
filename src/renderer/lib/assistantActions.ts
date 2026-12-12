import { ipc } from './ipc';
import i18n from './i18n';
import { formatCurrency } from './formatters';
import { downloadAllOrdersAsExcel } from './orderExport';
import { getCountryById, LOCALE_DISPLAY, type CountryId } from './countryLocale';
import { type LocaleCode } from '../locales';
import { KOTStatus } from '../../shared/enums';
import { useAuthStore } from '../stores/auth.store';
import { useUIStore, type Theme } from '../stores/ui.store';
import { useBillingStore } from '../stores/billing.store';
import { useKOTStore } from '../stores/kot.store';
import { useCountryStore } from '../stores/country.store';
import { useDaySessionStore } from '../stores/daySession.store';
import { useTourStore } from '../stores/tour.store';
import { useWhatsNewStore } from '../stores/whatsNew.store';
import {
  executeExtendedAction,
  tryRunExtendedAction,
} from './assistantExtendedActions';
import {
  deniedResult,
  findBestMatch,
  getTableActiveOrder,
  hasPerm,
  normStr,
  resolveStaffMember,
  resolveTable,
  todayYMD,
  type AgentActionKind,
  type AgentActionSpec,
  type AgentResult,
} from './assistantTypes';

function actionId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function confirmResult(
  moduleEn: string,
  moduleHi: string,
  titleEn: string,
  titleHi: string,
  bodyEn: string,
  bodyHi: string,
  kind: AgentActionKind,
  labelEn: string,
  labelHi: string,
  payload: Record<string, any>,
  route?: string
): AgentResult {
  return {
    handled: true,
    moduleEn,
    moduleHi,
    titleEn,
    titleHi,
    bodyEn,
    bodyHi,
    route,
    pendingAction: {
      id: actionId(kind),
      kind,
      labelEn,
      labelHi,
      payload,
    },
  };
}

function instantDone(
  moduleEn: string,
  moduleHi: string,
  titleEn: string,
  titleHi: string,
  bodyEn: string,
  bodyHi: string,
  route?: string,
  extra?: Partial<AgentResult>
): AgentResult {
  return {
    handled: true,
    moduleEn,
    moduleHi,
    titleEn,
    titleHi,
    bodyEn,
    bodyHi,
    route,
    ...extra,
  };
}

function safetyRedirect(
  titleEn: string,
  titleHi: string,
  reasonEn: string,
  reasonHi: string,
  route: string
): AgentResult {
  return {
    handled: true,
    moduleEn: 'Protected Action',
    moduleHi: 'सुरक्षित कार्रवाई',
    titleEn,
    titleHi,
    bodyEn: `${reasonEn}\n\nClick below to review and run it safely from the dedicated screen.`,
    bodyHi: `${reasonHi}\n\nइसे सुरक्षित रूप से करने के लिए नीचे क्लिक करके संबंधित स्क्रीन पर जाएँ।`,
    route,
  };
}

const SETTING_MAP: {
  re: RegExp;
  key: string;
  category: string;
  storageKey?: string;
  labelEn: string;
  labelHi: string;
}[] = [
  { re: /\b(auto print|auto-print)\b/, key: 'auto_print_bill', category: 'general', storageKey: 'auto_print_bill', labelEn: 'Auto Print Bill', labelHi: 'बिल ऑटो प्रिंट' },
  { re: /\b(round off|roundoff)\b/, key: 'round_off', category: 'general', storageKey: 'round_off', labelEn: 'Bill Round-Off', labelHi: 'राउंड-ऑफ' },
  { re: /\b(cash calculator)\b/, key: 'enable_cash_calculator', category: 'general', storageKey: 'enable_cash_calculator', labelEn: 'Cash Calculator', labelHi: 'कैश कैलकुलेटर' },
  { re: /\b(tips?)\b/, key: 'enable_tips', category: 'general', storageKey: 'enable_tips', labelEn: 'Tips Feature', labelHi: 'टिप्स विकल्प' },
  { re: /\b(coins?|loyalty coins)\b/, key: 'coins_enabled', category: 'general', storageKey: 'coins_enabled', labelEn: 'Loyalty Coins', labelHi: 'लॉयल्टी कॉइन्स' },
  { re: /\b(menu prices|show prices)\b/, key: 'show_menu_prices', category: 'general', storageKey: 'show_menu_prices', labelEn: 'Show Menu Prices', labelHi: 'मेनू में कीमत दिखाएँ' },
  { re: /\b(active orders header|orders banner)\b/, key: 'show_active_orders_header', category: 'general', storageKey: 'show_active_orders_header', labelEn: 'Active Orders Header', labelHi: 'हेडर में एक्टिव ऑर्डर' },
  { re: /\b(auto backup|automatic backup)\b/, key: 'auto_backup', category: 'general', storageKey: 'auto_backup', labelEn: 'Auto Backup', labelHi: 'ऑटो बैकअप' },
  { re: /\b(center print|centre print|bill center)\b/, key: 'bill_center_print', category: 'general', storageKey: 'bill_center_print', labelEn: 'Bill Center Print', labelHi: 'बिल सेंटर प्रिंट' },
];

const NAV_ROUTES: { re: RegExp; path: string; nameEn: string; nameHi: string }[] = [
  { re: /\b(billing|pos|take order|cart page)\b/, path: '/billing', nameEn: 'Billing / POS', nameHi: 'बिलिंग / POS' },
  { re: /\b(tables|floor plan)\b/, path: '/tables', nameEn: 'Tables', nameHi: 'टेबल्स' },
  { re: /\b(kitchen|kds|kot display)\b/, path: '/kitchen', nameEn: 'Kitchen (KDS)', nameHi: 'किचन (KDS)' },
  { re: /\b(qr menu|qr studio)\b/, path: '/qr-menu', nameEn: 'QR Menu Studio', nameHi: 'QR मेनू स्टूडियो' },
  { re: /\b(menu|dishes|categories)\b/, path: '/menu', nameEn: 'Menu Management', nameHi: 'मेनू प्रबंधन' },
  { re: /\b(inventory|stock|purchase orders?|suppliers?)\b/, path: '/inventory', nameEn: 'Inventory', nameHi: 'इन्वेंटरी' },
  { re: /\b(customers?|crm|loyalty)\b/, path: '/customers', nameEn: 'Customers', nameHi: 'ग्राहक (CRM)' },
  { re: /\b(staff|employees|roles|attendance)\b/, path: '/staff', nameEn: 'Staff', nameHi: 'स्टाफ' },
  { re: /\b(reports?|analytics|gst report|sales report|orders history|order history|past orders)\b/, path: '/reports', nameEn: 'Reports', nameHi: 'रिपोर्ट्स' },
  { re: /\b(offers?|coupons?|discounts? page)\b/, path: '/settings?section=offers', nameEn: 'Offers & Coupons', nameHi: 'ऑफर्स' },
  { re: /\b(favorites?|favourites)\b/, path: '/billing', nameEn: 'Billing (Favorites)', nameHi: 'पसंदीदा (बिलिंग)' },
  { re: /\b(license activation|activate license|activation page)\b/, path: '/activate', nameEn: 'License Activation', nameHi: 'लाइसेंस सक्रियण' },
  { re: /\b(settings?|printers?|backup|cloud sync)\b/, path: '/settings', nameEn: 'Settings', nameHi: 'सेटिंग्स' },
];

const LANG_MATCHES: { re: RegExp; code: LocaleCode }[] = [
  { re: /\b(hindi|हिंदी)\b/, code: 'hi' },
  { re: /\b(english|अंग्रेजी)\b/, code: 'en' },
  { re: /\b(tamil)\b/, code: 'ta' },
  { re: /\b(telugu)\b/, code: 'te' },
  { re: /\b(kannada)\b/, code: 'kn' },
  { re: /\b(malayalam)\b/, code: 'ml' },
  { re: /\b(marathi)\b/, code: 'mr' },
  { re: /\b(bengali|bangla)\b/, code: 'bn' },
  { re: /\b(gujarati)\b/, code: 'gu' },
  { re: /\b(punjabi)\b/, code: 'pa' },
  { re: /\b(spanish)\b/, code: 'es' },
  { re: /\b(french)\b/, code: 'fr' },
  { re: /\b(arabic)\b/, code: 'ar' },
  { re: /\b(chinese|mandarin)\b/, code: 'zh' },
  { re: /\b(japanese)\b/, code: 'ja' },
];

const COUNTRY_MATCHES: { re: RegExp; id: CountryId; nameEn: string }[] = [
  { re: /\b(india|bharat|inr)\b/, id: 'in', nameEn: 'India' },
  { re: /\b(usa|united states|america|usd)\b/, id: 'us', nameEn: 'United States' },
  { re: /\b(bangladesh|bdt)\b/, id: 'bd', nameEn: 'Bangladesh' },
  { re: /\b(spain|eur|euro)\b/, id: 'es', nameEn: 'Spain' },
  { re: /\b(france)\b/, id: 'fr', nameEn: 'France' },
  { re: /\b(uae|dubai|saudi|gcc|sar)\b/, id: 'gcc', nameEn: 'GCC / Middle East' },
  { re: /\b(china|cny)\b/, id: 'cn', nameEn: 'China' },
  { re: /\b(japan|jpy)\b/, id: 'jp', nameEn: 'Japan' },
];

export async function tryRunAgenticAction(q: string, rawQuery: string): Promise<AgentResult> {
  // 0. Guarded destructive actions — never execute in 1 step; guide user safely
  if (/\b(reset database|wipe data|erase data|factory reset|reset pos|clear license|deactivate license|remove license|replace menu|overwrite menu|delete all orders|purge orders|archive old orders|restore backup|rollback update|install update now|restart to update)\b/.test(q)) {
    return safetyRedirect(
      'Protected High-Risk Operation',
      'उच्च-जोखिम वाली सुरक्षित कार्रवाई',
      'Resetting the database, restoring backups, replacing the full menu, deleting past orders, clearing the license, or restarting to install updates cannot be run from chat.',
      'डेटाबेस रीसेट, बैकअप रिस्टोर, पूरा मेनू बदलना, पुराने ऑर्डर मिटाना, लाइसेंस हटाना या अपडेट रीस्टार्ट चैट से सीधे नहीं चलाए जाते।',
      '/settings'
    );
  }
  if (/\b(change|reset|update)\s+(?:other|staff|admin|cashier|manager|waiter|chef)?\s*pin\b/.test(q) || /\b(?:staff )?(?:login|verify)\s+pin\b/.test(q)) {
    return safetyRedirect(
      'PIN Changes Protected',
      'PIN बदलाव सुरक्षित है',
      'Staff PIN entry and PIN resets must be completed on the masked PIN screen in **Login / Staff**.',
      'स्टाफ PIN डालना या बदलना **Login / Staff** स्क्रीन से ही किया जा सकता है।',
      '/staff'
    );
  }
  if (/\bforce delete\b/.test(q) || /\bdelete\s+order\s*#?\d+\b/.test(q)) {
    return safetyRedirect(
      'Destructive Delete Protected',
      'डिलीट कार्रवाई सुरक्षित है',
      'Force-deleting menu/table records or deleting saved past orders permanently affects history and requires the protected UI dialog.',
      'फोर्स-डिलीट या पुराने ऑर्डर हटाना सुरक्षित UI डायलॉग के बिना नहीं चलाया जाता।',
      '/reports'
    );
  }
  if (/\b(connect cloud|link cloud|cloud login|activate license|enter license key|update role permissions?|change role permissions?|upload logo|save logo|reorder tables?)\b/.test(q)) {
    return safetyRedirect(
      'Screen Action Required',
      'संबंधित स्क्रीन पर जाएँ',
      'Cloud credentials, license key activation, role permission checkboxes, logo image upload, and drag-and-drop floor reordering must be performed on screen.',
      'क्लाउड लॉगिन, लाइसेंस की, रोल अनुमतियाँ, लोगो अपलोड और टेबल ड्रैग-रीऑर्डर स्क्रीन से ही किए जा सकते हैं।',
      '/settings'
    );
  }

  // Extended domain actions (cart qty/notes, pay order, variations/addons/recipes/inventory/staff/whatsapp/qr/value settings)
  const extRes = await tryRunExtendedAction(q, rawQuery);
  if (extRes.handled) return extRes;

  // 1. Instant UI & Workspace Actions
  if (/^(?:switch|change|set|enable|turn on|turn off|disable)\s+(?:to\s+)?(dark|black|amoled|light)\s*(?:theme|mode)?$/.test(q) || /\b(dark mode|light mode|black mode|amoled mode)\b/.test(q)) {
    const isTurnOffDarkOrBlack = /\b(turn off|disable|off|band)\b/.test(q) && /\b(dark|black|amoled)\b/.test(q);
    let targetTheme: Theme = 'dark';
    let labelEn = 'Dark Theme';
    let labelHi = 'डार्क थीम';
    if (/\blight\b/.test(q) || isTurnOffDarkOrBlack) {
      targetTheme = 'light';
      labelEn = 'Light Theme';
      labelHi = 'लाइट थीम';
    } else if (/\b(black|amoled)\b/.test(q)) {
      targetTheme = 'black';
      labelEn = 'Black (AMOLED) Theme';
      labelHi = 'ब्लैक (AMOLED) थीम';
    }
    useUIStore.getState().setTheme(targetTheme);
    return instantDone('Appearance', 'दिखावट (थीम)', `Switched to ${labelEn}`, `${labelHi} चालू की गई`, `1. Display theme changed to **${labelEn}**.`, `1. ऐप की थीम **${labelHi}** पर बदल दी गई है।`);
  }

  if (/\b(reduced motion|reduce animations?|animation off|animations? on)\b/.test(q) && /\b(enable|disable|turn on|turn off|on|off)\b/.test(q)) {
    const enable = /\b(enable|turn on|on)\b/.test(q) && !/\b(disable|turn off|off)\b/.test(q);
    useUIStore.getState().setReducedMotion(enable);
    return instantDone(
      'Accessibility',
      'दिखावट सेटिंग',
      `Reduced Motion ${enable ? 'Enabled' : 'Disabled'}`,
      `रिड्यूस्ड मोशन ${enable ? 'चालू' : 'बंद'}`,
      `1. **Reduced Motion** is now **${enable ? 'ON' : 'OFF'}**.`,
      `1. **Reduced Motion** अब **${enable ? 'चालू' : 'बंद'}** है।`
    );
  }

  if (/\b(open|show|start)\s+(?:the\s+)?(?:app\s+)?(tour|walkthrough)\b/.test(q)) {
    useTourStore.getState().openTour(0);
    return instantDone('App Tour', 'ऐप टूर', 'Starting App Walkthrough', 'ऐप टूर शुरू किया जा रहा है', '1. Launching the guided interactive POS tour.', '1. POS का इंटरैक्टिव टूर शुरू किया जा रहा है।', undefined, { triggerTour: true });
  }

  if (/\b(open|show|check)\s+(what s new|whats new|changelog|release notes)\b/.test(q)) {
    useWhatsNewStore.getState().openWhatsNew();
    return instantDone("What's New", 'नए फ़ीचर्स', "Opened What's New", "What's New खोला गया", '1. Opened the changelog & latest release highlights.', '1. नए अपडेट और फ़ीचर्स की सूची खोल दी गई है।');
  }

  // Logout
  if (/\b(log\s?out|sign\s?out|lock pos|exit account)\b/.test(q)) {
    const user = useAuthStore.getState().currentUser;
    return confirmResult(
      'Authentication',
      'लॉगआउट',
      'Logout Current Session?',
      'क्या वर्तमान सत्र से लॉगआउट करें?',
      `1. Logged in as **${user?.name ?? 'User'}** (${user?.role ?? 'Staff'}).\n2. Confirm below to sign out and return to the PIN login screen.`,
      `1. वर्तमान यूज़र: **${user?.name ?? 'User'}** (${user?.role ?? 'Staff'})।\n2. लॉगआउट करके PIN स्क्रीन पर जाने के लिए नीचे पुष्टि करें।`,
      'logout_user',
      'Logout Now',
      'लॉगआउट करें',
      {}
    );
  }

  // Instant Export: GST / CA Report CSV vs Orders Excel
  if (/\b(export|download)\b/.test(q) && /\b(gst|tax|ca report|gstr)\b/.test(q)) {
    if (!(await hasPerm('view_reports')) && !(await hasPerm('export_data'))) {
      return deniedResult('Export GST Report', 'GST रिपोर्ट एक्सपोर्ट करने');
    }
    const today = todayYMD(0);
    const firstOfMonth = `${today.slice(0, 7)}-01`;
    const rows = await ipc<any[]>(window.electronAPI.reports.gstReport({ startDate: firstOfMonth, endDate: today }));
    const headers = ['Tax Rate (%)', 'Taxable Amount (₹)', 'CGST (₹)', 'SGST (₹)', 'Total Tax (₹)', 'Invoices'];
    const csvLines = [headers.join(',')].concat(
      rows.map((r) => [r.taxRate, (r.taxableAmount / 100).toFixed(2), (r.cgst / 100).toFixed(2), (r.sgst / 100).toFixed(2), (r.totalTax / 100).toFixed(2), r.invoiceCount].join(','))
    );
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gst-report-${firstOfMonth}-to-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    return instantDone('GST Export', 'GST एक्सपोर्ट', `Exported This Month GST CSV (${rows.length} slabs)`, `इस महीने की GST CSV डाउनलोड (${rows.length} स्लैब)`, `1. Downloaded **GST / CA Report CSV** for \`${firstOfMonth}\` to \`${today}\`.`, `1. \`${firstOfMonth}\` से \`${today}\` तक की GST रिपोर्ट CSV डाउनलोड हो गई है।`, '/reports?tab=gst');
  }

  if (/\b(export|download)\b/.test(q) && /\b(orders?|sales|excel|csv)\b/.test(q)) {
    if (!(await hasPerm('view_reports')) && !(await hasPerm('export_data'))) {
      return deniedResult('Export Orders', 'ऑर्डर एक्सपोर्ट करने');
    }
    const res = await downloadAllOrdersAsExcel();
    return instantDone(
      'Order Export',
      'ऑर्डर एक्सपोर्ट',
      res.count > 0 ? `Exported ${res.count} Orders to Excel` : 'No Orders to Export',
      res.count > 0 ? `${res.count} ऑर्डर Excel में डाउनलोड हुए` : 'एक्सपोर्ट करने के लिए कोई ऑर्डर नहीं है',
      res.count > 0 ? `1. Downloaded **${res.count} orders** as a CSV/Excel file.` : '1. There are no saved orders to export yet.',
      res.count > 0 ? `1. **${res.count} ऑर्डर** Excel फ़ाइल के रूप में डाउनलोड हो गए हैं।` : '1. एक्सपोर्ट करने के लिए अभी कोई ऑर्डर उपलब्ध नहीं है।',
      '/reports?tab=order_history'
    );
  }

  // Instant Export: Menu JSON
  if (/\b(export|download)\b/.test(q) && /\bmenu\b/.test(q)) {
    if (!(await hasPerm('edit_menu')) && !(await hasPerm('view_menu'))) {
      return deniedResult('View/Export Menu', 'मेनू एक्सपोर्ट करने');
    }
    const [categories, items, addonGroups] = await Promise.all([
      ipc<any[]>(window.electronAPI.menu.getCategories()),
      ipc<any[]>(window.electronAPI.menu.getItems()),
      ipc<any[]>(window.electronAPI.menu.getAddonGroups()),
    ]);
    const enrichedItems = await Promise.all(
      items.map(async (item) => {
        const variations = await ipc<any[]>(window.electronAPI.menu.getVariations(item.id));
        const addonGroupIds = await ipc<number[]>(window.electronAPI.menu.getItemAddonGroupIds(item.id));
        return {
          ...item,
          variations: variations.map((v) => ({
            name: v.name,
            price: item.basePrice + (v.priceDelta ?? 0),
            isDefault: v.isDefault,
          })),
          addonGroupIds,
        };
      })
    );
    const data = JSON.stringify({ exportedAt: new Date().toISOString(), categories, items: enrichedItems, addonGroups }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `menu-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return instantDone(
      'Menu Export',
      'मेनू एक्सपोर्ट',
      `Exported Menu JSON (${items.length} dishes)`,
      `मेनू JSON एक्सपोर्ट हुआ (${items.length} डिश)`,
      `1. Downloaded \`menu-export\` JSON with **${categories.length} categories** and **${items.length} items**.`,
      `1. **${categories.length} कैटेगरी** और **${items.length} आइटम** के साथ मेनू JSON डाउनलोड हो गया है।`,
      '/menu'
    );
  }

  // Instant Payment Modal / Bill Preview on current cart or order
  if (/\b(open payment|pay now|settle bill|take payment|checkout)\b/.test(q)) {
    const bs = useBillingStore.getState();
    if (bs.cart.length === 0 && !bs.currentOrderId) {
      return instantDone('Billing / POS', 'बिलिंग', 'Cart is Empty', 'कार्ट खाली है', '1. Add items to the cart first, then ask to open payment.', '1. पहले कार्ट में आइटम जोड़ें, फिर पेमेंट खोलें।', '/billing', { navigateImmediate: '/billing' });
    }
    return instantDone('Billing / POS', 'बिलिंग', 'Opening Payment Modal', 'पेमेंट विंडो खोली जा रही है', '1. Navigating to **Billing** and opening checkout.', '1. **Billing** पर जाकर पेमेंट विंडो खोली जा रही है।', '/billing?action=pay', { navigateImmediate: '/billing?action=pay' });
  }

  if (/\b(preview bill|bill preview|show receipt)\b/.test(q)) {
    const bs = useBillingStore.getState();
    if (bs.cart.length === 0 && !bs.currentOrderId) {
      return instantDone('Billing / POS', 'बिलिंग', 'Cart is Empty', 'कार्ट खाली है', '1. Add items to the cart first to preview the bill.', '1. बिल प्रीव्यू देखने के लिए पहले कार्ट में आइटम जोड़ें।', '/billing', { navigateImmediate: '/billing' });
    }
    return instantDone('Billing / POS', 'बिलिंग', 'Opening Bill Preview', 'बिल प्रीव्यू खोला जा रहा है', '1. Opening **Bill Preview** in Billing.', '1. **Billing** में बिल प्रीव्यू खोला जा रहा है।', '/billing?action=preview', { navigateImmediate: '/billing?action=preview' });
  }

  // Instant Navigation: only trigger when explicitly asking to open a page (never hijack data queries like "show me free tables" / "show me gst report")
  const navVerbMatch = q.match(/^(?:open|go to|navigate to|take me to|show me)\s+(?:the\s+)?(.+?)(?:\s+page|\s+screen)?$/);
  if (navVerbMatch && !/\b(day|session|shift)\b/.test(q)) {
    const isQueryQualifier = /\b(free|occupied|dirty|reserved|empty|low|out of stock|oos|active|pending|overdue|gst|tax|sales|revenue|bikri|collection|top|best|worst|slow|how many|kitne|kitni|list|status|today|yesterday|week|month|aaj|kal|printers?|connected|version|url|history|profile)\b/.test(q);
    if (!isQueryQualifier || !q.startsWith('show me')) {
      const targetStr = navVerbMatch[1];
      const match = NAV_ROUTES.find((r) => r.re.test(targetStr));
      if (match && !isQueryQualifier) {
        return instantDone('Navigation', 'नेविगेशन', `Opening ${match.nameEn}`, `${match.nameHi} खोला जा रहा है`, `1. Navigated to **${match.nameEn}**.`, `1. **${match.nameHi}** पेज खोल दिया गया है।`, match.path, { navigateImmediate: match.path });
      }
    }
  }

  // 2. Billing & Cart Actions
  // Add dish to current cart (instant local state update, reversible)
  const addCartMatch = q.match(/^(?:add|put)\s+(?:(\d+)\s+)?(.+?)\s+(?:to|in|into)\s+(?:my\s+|the\s+)?cart$/);
  if (addCartMatch) {
    const qty = Math.min(50, Math.max(1, parseInt(addCartMatch[1] || '1', 10)));
    const itemNameQuery = addCartMatch[2].trim();
    // Check if it looks like temp item with price ("add 2 water bottle at 20 to cart")
    const tempMatch = itemNameQuery.match(/^(.+?)\s+(?:at|for|rs|₹)\s*(\d+(?:\.\d{1,2})?)$/);
    if (tempMatch && /\b(temp|custom|open)\b/.test(tempMatch[1])) {
      const cleanTemp = tempMatch[1].replace(/\b(temp|temporary|custom|open)\b/g, '').trim() || 'Temp Item';
      const paise = Math.round(parseFloat(tempMatch[2]) * 100);
      const bs = useBillingStore.getState();
      for (let i = 0; i < qty; i++) bs.addTempItemToCart(cleanTemp, paise, 5);
      return instantDone(
        'Billing Cart',
        'बिलिंग कार्ट',
        `Added ${qty}× ${cleanTemp} to Cart`,
        `कार्ट में ${qty}× ${cleanTemp} जोड़ा गया`,
        `1. Added **${qty}× ${cleanTemp}** (${formatCurrency(paise)} each) to cart.`,
        `1. **${qty}× ${cleanTemp}** (${formatCurrency(paise)} प्रति) कार्ट में जोड़ दिया गया है।`,
        '/billing'
      );
    }

    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const item = findBestMatch(items, (i) => i.name, itemNameQuery);
    if (item) {
      if (!item.isAvailable) {
        return instantDone('Menu / Billing', 'मेनू / बिलिंग', `${item.name} is Out of Stock`, `${item.name} स्टॉक में नहीं है`, `1. **${item.name}** is marked **Out of Stock**. Restock it first before adding to cart.`, `1. **${item.name}** अभी **Out of Stock** है। पहले इसे उपलब्ध करें।`, '/menu');
      }
      const bs = useBillingStore.getState();
      for (let i = 0; i < qty; i++) bs.addToCart(item);
      return instantDone(
        'Billing Cart',
        'बिलिंग कार्ट',
        `Added ${qty}× ${item.name} to Cart`,
        `कार्ट में ${qty}× ${item.name} जोड़ा गया`,
        `1. Added **${qty}× ${item.name}** (${formatCurrency(item.basePrice)} each).\n2. **Cart Total:** ${formatCurrency(useBillingStore.getState().getGrandTotal())}`,
        `1. कार्ट में **${qty}× ${item.name}** (${formatCurrency(item.basePrice)} प्रति) जोड़ दिया गया है।\n2. **कार्ट कुल राशि:** ${formatCurrency(useBillingStore.getState().getGrandTotal())}`,
        '/billing'
      );
    }
  }

  // Remove item from cart (instant local state)
  const removeCartMatch = q.match(/^(?:remove|delete)\s+(.+?)\s+(?:from\s+)?(?:my\s+|the\s+)?cart$/);
  if (removeCartMatch) {
    const targetName = normStr(removeCartMatch[1]);
    const bs = useBillingStore.getState();
    const idx = bs.cart.findIndex((c, i) => i >= bs.syncedItemCount && normStr(c.menuItem.name).includes(targetName));
    if (idx >= 0) {
      const removed = bs.cart[idx];
      bs.removeFromCart(idx);
      return instantDone('Billing Cart', 'बिलिंग कार्ट', `Removed ${removed.menuItem.name}`, `${removed.menuItem.name} हटाया गया`, `1. Removed unsent **${removed.menuItem.name}** from cart.`, `1. कार्ट से **${removed.menuItem.name}** हटा दिया गया है।`, '/billing');
    }
  }

  // Clear cart (confirmation gated if items exist)
  if (/\b(clear|empty)\s+(?:the\s+|my\s+)?cart\b/.test(q)) {
    const bs = useBillingStore.getState();
    if (bs.cart.length === 0) {
      return instantDone('Billing Cart', 'बिलिंग कार्ट', 'Cart Already Empty', 'कार्ट पहले से खाली है', '1. There are no items in the cart.', '1. कार्ट में कोई आइटम नहीं है।', '/billing');
    }
    if (bs.syncedItemCount > 0) {
      return instantDone('Billing Cart', 'बिलिंग कार्ट', 'Cannot Clear Active Sent Order', 'भेजा गया ऑर्डर सीधे साफ़ नहीं होगा', '1. Items already sent to kitchen cannot be wiped with Clear Cart. Cancel the order instead if needed.', '1. जो आइटम किचन में जा चुके हैं उन्हें Clear Cart से नहीं हटाया जा सकता। जरूरत हो तो ऑर्डर Cancel करें।', '/billing');
    }
    return confirmResult(
      'Billing Cart',
      'बिलिंग कार्ट',
      `Clear ${bs.cart.length} Unsent Cart Items?`,
      `क्या कार्ट के ${bs.cart.length} आइटम साफ़ करें?`,
      `1. Removes all **${bs.cart.length}** unsent items from the current cart.`,
      `1. वर्तमान कार्ट के सभी **${bs.cart.length}** आइटम हटा दिए जाएंगे।`,
      'clear_cart',
      'Clear Cart',
      'कार्ट साफ़ करें',
      {},
      '/billing'
    );
  }

  // Switch cart order type / new takeaway
  if (/\b(switch to|start new|new)\s+(takeaway|parcel|dine in|dine-in)\b/.test(q)) {
    const isTakeaway = /\b(takeaway|parcel)\b/.test(q);
    const bs = useBillingStore.getState();
    if (bs.cart.length === 0) {
      if (isTakeaway) {
        const nextNum = await ipc<number>(window.electronAPI.orders.getNextParcelNumber());
        bs.resetForTakeaway(`Parcel #${nextNum}`, nextNum);
      } else {
        bs.setOrderType('dine_in');
      }
      return instantDone('Billing Mode', 'ऑर्डर प्रकार', `Switched to ${isTakeaway ? 'Takeaway / Parcel' : 'Dine-In'}`, `${isTakeaway ? 'Takeaway / Parcel' : 'Dine-In'} मोड चालू`, `1. Order type is now **${isTakeaway ? 'Takeaway' : 'Dine-In'}**.`, `1. अब ऑर्डर प्रकार **${isTakeaway ? 'Takeaway' : 'Dine-In'}** सेट है।`, '/billing');
    }
    return instantDone('Billing Mode', 'ऑर्डर प्रकार', 'Clear or Save Cart First', 'पहले कार्ट सेव या साफ़ करें', '1. You currently have items in your cart. Hold, send KOT, or clear cart before switching mode.', '1. कार्ट में अभी आइटम हैं। मोड बदलने से पहले Hold, KOT या Clear करें।', '/billing');
  }

  // Apply discount to current cart (confirm) — supports English + Hinglish ("10% chhoot do")
  const discMatch =
    q.match(/\bapply\s+(\d+(?:\.\d{1,2})?)\s*(%|percent|rs|₹)?\s*(?:discount|chhoot)\b/) ||
    q.match(/(\d+(?:\.\d{1,2})?)\s*(%|percent|rs|₹)?\s*chhoot\s*(?:do|de|laga|lagao)\b/);
  if (discMatch) {
    if (!(await hasPerm('apply_discount'))) return deniedResult('Apply Discount', 'डिस्काउंट लगाने');
    const bs = useBillingStore.getState();
    if (bs.cart.length === 0) {
      return instantDone('Billing Discount', 'डिस्काउंट', 'Cart is Empty', 'कार्ट खाली है', '1. Add items to the cart before applying a discount.', '1. डिस्काउंट लगाने से पहले कार्ट में आइटम जोड़ें।', '/billing');
    }
    const rawVal = parseFloat(discMatch[1]);
    const isPercent = discMatch[2] === '%' || discMatch[2] === 'percent' || !discMatch[2];
    const reasonMatch = rawQuery.match(/\b(?:for|reason)\s+(.+)$/i);
    const reason = reasonMatch ? reasonMatch[1].trim() : 'Assistant discount';
    const display = isPercent ? `${rawVal}%` : formatCurrency(Math.round(rawVal * 100));
    return confirmResult(
      'Billing Discount',
      'बिल डिस्काउंट',
      `Apply ${display} Discount to Cart?`,
      `क्या कार्ट पर ${display} डिस्काउंट लगाएँ?`,
      `1. **Discount:** ${display} (${reason})\n2. **Current Subtotal:** ${formatCurrency(bs.getSubtotal())}`,
      `1. **डिस्काउंट:** ${display} (${reason})\n2. **वर्तमान सबटोटल:** ${formatCurrency(bs.getSubtotal())}`,
      'apply_cart_discount',
      `Apply ${display}`,
      `${display} लगाएँ`,
      { type: isPercent ? 'percent' : 'flat', value: isPercent ? Math.min(100, rawVal) : Math.round(rawVal * 100), reason },
      '/billing'
    );
  }

  // Send KOT / Hold / Resume Hold / Cancel (supports current cart AND explicit Table / Order #)
  if (/\b(send kot|fire kot|create kot|punch kot|kot bhejo)\b/.test(q)) {
    const tblTarget = q.match(/\b(?:for|on)\s+(?:table\s+)?([a-z0-9-]+)$/);
    if (tblTarget) {
      const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
      const tbl = resolveTable(tables, tblTarget[1]);
      if (tbl) {
        const order = await getTableActiveOrder(tbl.id);
        if (!order) {
          return instantDone('Billing / KOT', 'KOT भेजें', `${tbl.name} Has No Active Order`, `${tbl.name} पर सक्रिय ऑर्डर नहीं`, `1. **${tbl.name}** has no open bill to fire KOT.`, `1. **${tbl.name}** पर कोई सक्रिय ऑर्डर नहीं है।`, '/billing');
        }
        return confirmResult('Kitchen Order Ticket', 'KOT भेजना', `Fire Pending KOT for ${tbl.name} (#${order.orderNumber})?`, `क्या ${tbl.name} (#${order.orderNumber}) का KOT भेजें?`, `1. Sends any unsent items on **${tbl.name}** to Kitchen.`, `1. **${tbl.name}** के आइटम किचन को भेजे जाएंगे।`, 'send_current_kot', 'Send KOT', 'KOT भेजें', { orderId: order.id, tableName: tbl.name }, '/billing');
      }
    }
    const bs = useBillingStore.getState();
    if (bs.cart.length === 0) {
      return instantDone('Billing / KOT', 'KOT भेजें', 'Cart is Empty', 'कार्ट खाली है', '1. Add dishes to the cart first before sending KOT.', '1. KOT भेजने से पहले कार्ट में डिश जोड़ें।', '/billing');
    }
    return confirmResult(
      'Kitchen Order Ticket',
      'KOT भेजना',
      'Save Order & Send KOT to Kitchen?',
      'क्या ऑर्डर सेव करके किचन को KOT भेजें?',
      `1. Sends **${bs.cart.length} item(s)** (Total **${formatCurrency(bs.getGrandTotal())}**) to the kitchen display/printer.`,
      `1. कार्ट के **${bs.cart.length} आइटम** (कुल **${formatCurrency(bs.getGrandTotal())}** ) किचन को भेजे जाएंगे।`,
      'send_current_kot',
      'Send KOT',
      'KOT भेजें',
      {},
      '/billing'
    );
  }

  if (/\b(hold current order|hold order|put order on hold|park order)\b/.test(q) || /^hold\s+(?:table\s+)?([a-z0-9-]+)$/.test(q)) {
    const holdTblMatch = q.match(/^hold\s+(?:table\s+)?([a-z0-9-]+)$/);
    if (holdTblMatch) {
      const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
      const tbl = resolveTable(tables, holdTblMatch[1]);
      if (tbl) {
        const ord = await getTableActiveOrder(tbl.id);
        if (!ord) {
          return instantDone('Hold Order', 'ऑर्डर होल्ड', `${tbl.name} Has No Active Order`, `${tbl.name} पर सक्रिय ऑर्डर नहीं`, `1. **${tbl.name}** has no open bill to hold.`, `1. **${tbl.name}** पर कोई सक्रिय ऑर्डर नहीं है।`, '/billing');
        }
        return confirmResult('Hold Order', 'ऑर्डर होल्ड', `Put ${tbl.name} (#${ord.orderNumber}) On Hold?`, `क्या ${tbl.name} का ऑर्डर Hold करें?`, `1. Saves **${tbl.name}** (#${ord.orderNumber}) as **On Hold**.`, `1. **${tbl.name}** को **Hold** किया जाएगा।`, 'hold_current_order', 'Hold Order', 'ऑर्डर होल्ड करें', { orderId: ord.id }, '/billing');
      }
    }
    const bs = useBillingStore.getState();
    if (bs.cart.length === 0 && !bs.currentOrderId) {
      return instantDone('Hold Order', 'ऑर्डर होल्ड', 'No Active Cart or Order', 'कोई सक्रिय कार्ट नहीं', '1. Add items or open an active order first.', '1. होल्ड करने के लिए पहले कार्ट में आइटम जोड़ें।', '/billing');
    }
    return confirmResult(
      'Hold Order',
      'ऑर्डर होल्ड',
      'Put Current Order On Hold?',
      'क्या वर्तमान ऑर्डर को Hold पर रखें?',
      `1. Saves current cart (${bs.cart.length} items) as **On Hold** so you can take another customer immediately.`,
      `1. वर्तमान कार्ट (${bs.cart.length} आइटम) को **Hold** स्टेटस में सेव कर दिया जाएगा।`,
      'hold_current_order',
      'Hold Order',
      'ऑर्डर होल्ड करें',
      {},
      '/billing'
    );
  }

  if (/\b(resume held order|unhold order|resume hold)\b/.test(q) || /^resume\s+(?:order\s+#?(\d+)|(?:table\s+)?([a-z0-9-]+))$/.test(q)) {
    const resMatch = q.match(/^resume\s+(?:order\s+#?(\d+)|(?:table\s+)?([a-z0-9-]+))$/);
    if (resMatch?.[1]) {
      const ordId = parseInt(resMatch[1], 10);
      return confirmResult('Resume Order', 'ऑर्डर फिर शुरू करें', `Resume Order #${ordId}?`, `क्या ऑर्डर #${ordId} फिर शुरू करें?`, `1. Moves held order #${ordId} back to **Active**.`, `1. होल्ड ऑर्डर #${ordId} को वापस **Active** किया जाएगा।`, 'unhold_current_order', 'Resume Order', 'ऑर्डर शुरू करें', { orderId: ordId }, '/billing');
    }
    if (resMatch?.[2]) {
      const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
      const tbl = resolveTable(tables, resMatch[2]);
      if (tbl) {
        const ord = await getTableActiveOrder(tbl.id);
        if (ord) {
          return confirmResult('Resume Order', 'ऑर्डर फिर शुरू करें', `Resume ${tbl.name} (#${ord.orderNumber})?`, `क्या ${tbl.name} का ऑर्डर फिर शुरू करें?`, `1. Moves ${tbl.name} (#${ord.orderNumber}) back to **Active**.`, `1. ${tbl.name} का ऑर्डर वापस **Active** होगा।`, 'unhold_current_order', 'Resume Order', 'ऑर्डर शुरू करें', { orderId: ord.id }, '/billing');
        }
      }
    }
    const bs = useBillingStore.getState();
    let heldId = bs.currentOrderId;
    if (!heldId) {
      const active = await ipc<any[]>(window.electronAPI.orders.getActive()).catch(() => []);
      const held = active.filter((o) => o.status === 'hold');
      if (held.length === 1) heldId = held[0].id;
    }
    if (!heldId) {
      return instantDone('Held Orders', 'होल्ड ऑर्डर', 'Select a Held Order in Billing', 'Billing में होल्ड ऑर्डर चुनें', '1. Open **Billing → Held Orders** to pick which parked order to resume.', '1. **Billing → Held Orders** में जाकर होल्ड ऑर्डर चुनें।', '/billing');
    }
    return confirmResult(
      'Resume Order',
      'ऑर्डर फिर शुरू करें',
      `Resume Order #${heldId}?`,
      `क्या ऑर्डर #${heldId} फिर शुरू करें?`,
      `1. Moves held order #${heldId} back to **Active**.`,
      `1. होल्ड ऑर्डर #${heldId} को वापस **Active** किया जाएगा।`,
      'unhold_current_order',
      'Resume Order',
      'ऑर्डर शुरू करें',
      { orderId: heldId },
      '/billing'
    );
  }

  const cancelTargetMatch = q.match(/^cancel\s+(?:order\s+#?(\d+)|(?:table\s+)?([a-z0-9-]+)(?:\s+order)?)(?:\s+(?:reason|for|because)\s+(.+))?$/) ||
    (/\b(cancel current order|cancel this order)\b/.test(q) ? [] as string[] : null);
  if (cancelTargetMatch) {
    if (!(await hasPerm('cancel_order'))) return deniedResult('Cancel Order', 'ऑर्डर कैंसल करने');
    const reasonMatch = rawQuery.match(/\b(?:reason|because|for)\s+(.+)$/i);
    const reason = reasonMatch ? reasonMatch[1].trim() : 'Cancelled via Assistant';
    let targetOrderId: number | null = useBillingStore.getState().currentOrderId;
    let targetLabel = targetOrderId ? `#${targetOrderId}` : '';

    if (cancelTargetMatch[1]) {
      targetOrderId = parseInt(cancelTargetMatch[1], 10);
      targetLabel = `#${targetOrderId}`;
    } else if (cancelTargetMatch[2]) {
      const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
      const tbl = resolveTable(tables, cancelTargetMatch[2]);
      if (tbl) {
        const ord = await getTableActiveOrder(tbl.id);
        if (!ord) {
          return instantDone('Cancel Order', 'ऑर्डर कैंसल', `${tbl.name} Has No Active Order`, `${tbl.name} पर सक्रिय ऑर्डर नहीं`, `1. **${tbl.name}** does not have an open order to cancel.`, `1. **${tbl.name}** पर कोई सक्रिय ऑर्डर नहीं है।`, '/tables');
        }
        targetOrderId = ord.id;
        targetLabel = `${tbl.name} (#${ord.orderNumber})`;
      }
    }

    if (!targetOrderId) {
      return instantDone('Cancel Order', 'ऑर्डर कैंसल', 'No Saved Order Loaded', 'कोई सेव किया ऑर्डर खुला नहीं है', '1. Specify a table or order # (e.g. \`cancel T2 order\`), or use **Clear Cart** for unsent items.', '1. टेबल या ऑर्डर नंबर लिखें (जैसे \`cancel T2 order\`), या बिना सेव कार्ट के लिए Clear Cart करें।', '/billing');
    }
    return confirmResult(
      'Cancel Order',
      'ऑर्डर कैंसल',
      `Cancel Order ${targetLabel}?`,
      `क्या ऑर्डर ${targetLabel} कैंसल करें?`,
      `1. Marks order **${targetLabel}** as **Cancelled** (Reason: ${reason}) and frees its table if occupied.`,
      `1. ऑर्डर **${targetLabel}** को **Cancelled** (कारण: ${reason}) किया जाएगा और टेबल खाली होगी।`,
      'cancel_current_order',
      'Confirm Cancel Order',
      'ऑर्डर कैंसल करें',
      { orderId: targetOrderId, reason },
      '/billing'
    );
  }

  if (/\b(toggle kot separators?|kot separators? on|kot separators? off)\b/.test(q)) {
    useBillingStore.getState().toggleKotSeparators();
    const val = useBillingStore.getState().showKotSeparators;
    return instantDone('Billing Preference', 'बिलिंग सेटिंग', `KOT Separators ${val ? 'Enabled' : 'Disabled'}`, `KOT सेपरेटर ${val ? 'चालू' : 'बंद'}`, `1. Cart KOT grouping separators are now **${val ? 'ON' : 'OFF'}**.`, `1. कार्ट में KOT सेपरेटर लाइन अब **${val ? 'चालू' : 'बंद'}** है।`, '/billing');
  }

  // 3. Kitchen KDS Actions: filter station, mark KOT preparing/ready/served, reprint KOT
  const stationMatch = q.match(/\b(?:filter|show|switch)\s+(?:kitchen|kds)\s+(?:to\s+)?(all|main kitchen|main|tandoor|bar|dessert)\b/);
  if (stationMatch) {
    const rawStation = stationMatch[1];
    const station = rawStation.includes('main') ? 'main_kitchen' : (rawStation as any);
    useKOTStore.getState().setStation(station);
    return instantDone('Kitchen KDS', 'किचन KDS', `Filtered KDS to ${station}`, `KDS फ़िल्टर: ${station}`, `1. Kitchen station filter set to **${station}**.`, `1. किचन स्टेशन फ़िल्टर **${station}** पर सेट हो गया है।`, '/kitchen');
  }

  const kotNumMatch = q.match(/\bmark\s+kot\s*#?(\d+)\s+(?:as\s+)?(preparing|ready|served)\b/);
  if (kotNumMatch) {
    const kotNum = parseInt(kotNumMatch[1], 10);
    const nextStatus = kotNumMatch[2] as 'preparing' | 'ready' | 'served';
    await useKOTStore.getState().fetchKOTs();
    const kots = useKOTStore.getState().activeKOTs;
    const matchKot = kots.find((k) => k.id === kotNum || String(k.kotNumber).endsWith(String(kotNum)));
    if (!matchKot) {
      return instantDone('Kitchen KDS', 'किचन KDS', `KOT #${kotNum} Not Active`, `KOT #${kotNum} सक्रिय नहीं मिला`, `1. No active KOT matching **#${kotNum}** was found.`, `1. **#${kotNum}** से मेल खाता कोई सक्रिय KOT नहीं मिला।`, '/kitchen');
    }
    return confirmResult(
      'Kitchen KDS',
      'किचन KDS',
      `Mark KOT ${matchKot.kotNumber} as ${nextStatus.toUpperCase()}?`,
      `क्या KOT ${matchKot.kotNumber} को ${nextStatus.toUpperCase()} मार्क करें?`,
      `1. **Order:** ${matchKot.orderNumber} (${matchKot.tableName || matchKot.orderType})\n2. **New Status:** **${nextStatus.toUpperCase()}**`,
      `1. **ऑर्डर:** ${matchKot.orderNumber} (${matchKot.tableName || matchKot.orderType})\n2. **नया स्टेटस:** **${nextStatus.toUpperCase()}**`,
      'update_kot_status',
      `Mark ${nextStatus.toUpperCase()}`,
      `${nextStatus.toUpperCase()} करें`,
      { kotId: matchKot.id, kotNumber: matchKot.kotNumber, status: nextStatus },
      '/kitchen'
    );
  }

  const tableReadyMatch = q.match(/\bmark\s+(?:table|tbl|t)\s*([a-z0-9-]+)\s+(?:kot\s+)?(?:as\s+)?(preparing|ready|served)\b/);
  if (tableReadyMatch) {
    const tableToken = tableReadyMatch[1];
    const nextStatus = tableReadyMatch[2] as 'preparing' | 'ready' | 'served';
    await useKOTStore.getState().fetchKOTs();
    const matchKot = useKOTStore.getState().activeKOTs.find((k) => normStr(k.tableName || '').includes(tableToken));
    if (matchKot) {
      return confirmResult(
        'Kitchen KDS',
        'किचन KDS',
        `Mark ${matchKot.tableName} KOT (${matchKot.kotNumber}) as ${nextStatus.toUpperCase()}?`,
        `क्या ${matchKot.tableName} का KOT (${matchKot.kotNumber}) ${nextStatus.toUpperCase()} मार्क करें?`,
        `1. Updates KOT **${matchKot.kotNumber}** for **${matchKot.tableName}** to **${nextStatus.toUpperCase()}**.`,
        `1. **${matchKot.tableName}** का KOT **${matchKot.kotNumber}** अब **${nextStatus.toUpperCase()}** किया जाएगा।`,
        'update_kot_status',
        `Mark ${nextStatus.toUpperCase()}`,
        `${nextStatus.toUpperCase()} करें`,
        { kotId: matchKot.id, kotNumber: matchKot.kotNumber, status: nextStatus },
        '/kitchen'
      );
    }
  }

  const kotIdReprint = q.match(/\b(?:reprint|print)\s+kot\s*#?(\d+)\b/);
  if (kotIdReprint) {
    const kotId = parseInt(kotIdReprint[1], 10);
    return confirmResult(
      'Kitchen KOT',
      'KOT प्रिंट',
      `Reprint KOT #${kotId}?`,
      `क्या KOT #${kotId} फिर से प्रिंट करें?`,
      `1. Sends KOT ID **#${kotId}** to the kitchen receipt printer.`,
      `1. KOT **#${kotId}** को किचन प्रिंटर पर भेजा जाएगा।`,
      'reprint_kot_by_id',
      'Reprint KOT',
      'KOT प्रिंट करें',
      { kotId },
      '/kitchen'
    );
  }

  if (/\b(reprint|print)\s+kot\b/.test(q)) {
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const tableMatch = resolveTable(tables, q);
    if (tableMatch) {
      const ord = await getTableActiveOrder(tableMatch.id);
      if (ord) {
        return confirmResult(
          'Kitchen KOT',
          'KOT प्रिंट',
          `Reprint Latest KOT for ${tableMatch.name}?`,
          `क्या ${tableMatch.name} का ताज़ा KOT फिर से प्रिंट करें?`,
          `1. Fetches the latest KOT on **${tableMatch.name}** and prints it to the kitchen printer.`,
          `1. **${tableMatch.name}** का ताज़ा KOT किचन प्रिंटर पर भेजा जाएगा।`,
          'reprint_table_kot',
          'Reprint KOT',
          'KOT प्रिंट करें',
          { orderId: ord.id, tableName: tableMatch.name },
          '/billing'
        );
      }
    }
  }

  // 4. Table & Floor Actions: transfer, merge, create floor/table, rename floor, reset sort, pin, free/dirty/reserved
  const transferMatch = q.match(/\b(?:transfer|move|shift)\s+(?:order\s+(?:from\s+)?)?(?:table\s+)?([a-z0-9-]+)\s+(?:to|->|into)\s+(?:table\s+)?([a-z0-9-]+)\b/);
  if (transferMatch) {
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const src = resolveTable(tables, transferMatch[1]);
    const dst = resolveTable(tables, transferMatch[2]);
    if (src && dst && src.id !== dst.id) {
      const srcOrd = await getTableActiveOrder(src.id);
      if (!srcOrd) {
        return instantDone('Table Transfer', 'टेबल ट्रांसफर', `${src.name} Has No Active Order`, `${src.name} पर कोई सक्रिय ऑर्डर नहीं`, `1. **${src.name}** does not currently have an active order to move.`, `1. **${src.name}** पर ट्रांसफर करने के लिए कोई सक्रिय ऑर्डर नहीं है।`, '/tables');
      }
      if (dst.status !== 'free') {
        return instantDone('Table Transfer', 'टेबल ट्रांसफर', `${dst.name} Is Not Free`, `${dst.name} खाली नहीं है`, `1. **${dst.name}** is currently **${dst.status}**. Use **merge table X with Y** if combining two bills.`, `1. **${dst.name}** अभी **${dst.status}** है। दोनों बिल मिलाने हों तो Merge कमांड दें।`, '/tables');
      }
      return confirmResult(
        'Table Transfer',
        'टेबल ट्रांसफर',
        `Transfer ${src.name} Order → ${dst.name}?`,
        `क्या ${src.name} का ऑर्डर ${dst.name} पर भेजें?`,
        `1. Moves the active order from **${src.name}** to **${dst.name}** and frees **${src.name}**.`,
        `1. **${src.name}** का ऑर्डर **${dst.name}** पर ट्रांसफर होगा और **${src.name}** खाली होगी।`,
        'transfer_table_order',
        `Move to ${dst.name}`,
        `${dst.name} पर भेजें`,
        { orderId: srcOrd.id, sourceName: src.name, targetTableId: dst.id, targetName: dst.name },
        '/tables'
      );
    }
  }

  const mergeMatch = q.match(/\b(?:merge|combine)\s+(?:bills?|orders?|tables?)?\s*([a-z0-9-]+)\s+(?:with|and|into)\s+(?:table\s+)?([a-z0-9-]+)\b/);
  if (mergeMatch) {
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const src = resolveTable(tables, mergeMatch[1]);
    const dst = resolveTable(tables, mergeMatch[2]);
    if (src && dst && src.id !== dst.id) {
      const [srcOrd, dstOrd] = await Promise.all([getTableActiveOrder(src.id), getTableActiveOrder(dst.id)]);
      if (!srcOrd || !dstOrd) {
        return instantDone('Merge Bills', 'बिल मर्ज', 'Both Tables Must Have Active Orders', 'दोनों टेबल पर सक्रिय ऑर्डर होना चाहिए', `1. Make sure both **${src.name}** and **${dst.name}** have open orders before merging.`, `1. मर्ज करने के लिए **${src.name}** और **${dst.name}** दोनों पर सक्रिय ऑर्डर होना जरूरी है।`, '/tables');
      }
      return confirmResult(
        'Merge Bills',
        'बिल मर्ज',
        `Merge ${src.name} Bill into ${dst.name}?`,
        `क्या ${src.name} का बिल ${dst.name} में मर्ज करें?`,
        `1. Combines all items from **${src.name}** into **${dst.name}** and marks **${src.name}** free.`,
        `1. **${src.name}** के सभी आइटम **${dst.name}** के बिल में जुड़ जाएंगे और **${src.name}** खाली हो जाएगी।`,
        'merge_table_orders',
        'Merge Bills',
        'बिल मर्ज करें',
        { sourceOrderId: srcOrd.id, targetOrderId: dstOrd.id, sourceName: src.name, targetName: dst.name },
        '/tables'
      );
    }
  }

  const createFloorMatch = rawQuery.match(/\b(?:create|add|new)\s+floor\s+(?:named\s+|called\s+)?["']?([a-zA-Z0-9\s-]{2,32})["']?$/i);
  if (createFloorMatch) {
    if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'टेबल/फ़्लोर प्रबंधित करने');
    const floorName = createFloorMatch[1].trim();
    return confirmResult(
      'Floors',
      'फ़्लोर प्रबंधन',
      `Create Floor "${floorName}"?`,
      `क्या नया फ़्लोर "${floorName}" बनाएँ?`,
      `1. Adds floor **${floorName}** to Table Management.`,
      `1. टेबल प्रबंधन में नया फ़्लोर **${floorName}** जोड़ा जाएगा।`,
      'create_floor',
      'Create Floor',
      'फ़्लोर बनाएँ',
      { name: floorName },
      '/tables'
    );
  }

  const createTableMatch = rawQuery.match(/\b(?:create|add|new)\s+table\s+([a-zA-Z0-9-]+)(?:\s+(?:with|seats?|capacity)\s+(\d+))?(?:\s+(?:on|in)\s+([a-zA-Z0-9\s-]+))?/i);
  if (createTableMatch) {
    if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'टेबल जोड़ने');
    const tableName = createTableMatch[1].trim();
    const capacity = createTableMatch[2] ? parseInt(createTableMatch[2], 10) : 4;
    const floorHint = createTableMatch[3]?.trim();
    const floors = await ipc<any[]>(window.electronAPI.tables.getFloors());
    const floor = (floorHint ? findBestMatch(floors, (f) => f.name, floorHint) : floors[0]) ?? floors[0];
    if (floor) {
      return confirmResult(
        'Tables',
        'टेबल प्रबंधन',
        `Create Table ${tableName} (${capacity} seats)?`,
        `क्या टेबल ${tableName} (${capacity} सीट) बनाएँ?`,
        `1. Creates **${tableName}** (Capacity: ${capacity}) on floor **${floor.name}**.`,
        `1. **${floor.name}** फ़्लोर पर **${tableName}** (${capacity} सीट) बनाई जाएगी।`,
        'create_table',
        'Create Table',
        'टेबल बनाएँ',
        { floorId: floor.id, floorName: floor.name, name: tableName, capacity },
        '/tables'
      );
    }
  }

  if (/\b(reset table order|reset tables sort)\b/.test(q)) {
    const floors = await ipc<any[]>(window.electronAPI.tables.getFloors());
    if (floors.length > 0) {
      return confirmResult(
        'Tables',
        'टेबल क्रम',
        `Reset Table Display Order on ${floors[0].name}?`,
        `क्या ${floors[0].name} की टेबल्स का क्रम रीसेट करें?`,
        `1. Resets custom drag order on floor **${floors[0].name}**.`,
        `1. **${floors[0].name}** फ़्लोर की टेबल्स का क्रम डिफ़ॉल्ट पर रीसेट होगा।`,
        'reset_table_order',
        'Reset Order',
        'क्रम रीसेट करें',
        { floorId: floors[0].id, floorName: floors[0].name },
        '/tables'
      );
    }
  }

  if (/\b(pin|unpin)\b/.test(q) && /\btable\b/.test(q)) {
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const tableMatch = findBestMatch(tables, (t) => t.name, q);
    if (tableMatch) {
      const nextPin = !tableMatch.isPinned;
      return confirmResult(
        'Table Pinning',
        'टेबल पिन',
        `${nextPin ? 'Pin' : 'Unpin'} ${tableMatch.name}?`,
        `क्या ${tableMatch.name} को ${nextPin ? 'पिन' : 'अनपिन'} करें?`,
        `1. **${tableMatch.name}** will ${nextPin ? 'always stay pinned to top' : 'be unpinned'}.`,
        `1. **${tableMatch.name}** को ${nextPin ? 'सबसे ऊपर पिन' : 'अनपिन'} किया जाएगा।`,
        'toggle_table_pin',
        nextPin ? 'Pin Table' : 'Unpin Table',
        nextPin ? 'पिन करें' : 'अनपिन करें',
        { tableId: tableMatch.id, tableName: tableMatch.name, nextPin },
        '/tables'
      );
    }
  }

  if (/\b(mark|set|make|clean|reserve|free)\b/.test(q) && /\b(free|clean|available|dirty|reserved|reserve)\b/.test(q) && !/\ball dirty\b/.test(q)) {
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const tableMatch = resolveTable(tables, q);
    if (tableMatch) {
      if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'टेबल प्रबंधित करने');
      let targetStatus: 'free' | 'dirty' | 'reserved' = 'free';
      if (/\bdirty\b/.test(q)) targetStatus = 'dirty';
      else if (/\b(reserved|reserve)\b/.test(q)) targetStatus = 'reserved';
      const ord = await getTableActiveOrder(tableMatch.id);
      if (tableMatch.status === 'occupied' || ord) {
        return instantDone('Table Status', 'टेबल स्थिति', `Cannot Override Occupied ${tableMatch.name}`, `${tableMatch.name} अभी व्यस्त (Occupied) है`, `1. **${tableMatch.name}** has an active order. Complete/cancel it or use **transfer** first.`, `1. **${tableMatch.name}** पर सक्रिय ऑर्डर चल रहा है। पहले बिल पूरा करें या ट्रांसफर करें।`, '/tables');
      }
      return confirmResult(
        'Table Status',
        'टेबल स्थिति',
        `Set ${tableMatch.name} → ${targetStatus.toUpperCase()}?`,
        `क्या ${tableMatch.name} को ${targetStatus.toUpperCase()} सेट करें?`,
        `1. Changes **${tableMatch.name}** from \`${tableMatch.status}\` to **${targetStatus.toUpperCase()}**.`,
        `1. **${tableMatch.name}** को \`${tableMatch.status}\` से **${targetStatus.toUpperCase()}** किया जाएगा।`,
        'set_table_status',
        `Set ${targetStatus.toUpperCase()}`,
        `${targetStatus.toUpperCase()} करें`,
        { tableId: tableMatch.id, tableName: tableMatch.name, targetStatus },
        '/tables'
      );
    }
  }

  // 5. Menu & Favorites Actions
  const createCatMatch = rawQuery.match(/\b(?:create|add|new)\s+category\s+["']?([a-zA-Z0-9\s&-]{2,36})["']?$/i);
  if (createCatMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const name = createCatMatch[1].trim();
    return confirmResult(
      'Menu Categories',
      'मेनू कैटेगरी',
      `Create Category "${name}"?`,
      `क्या नई कैटेगरी "${name}" बनाएँ?`,
      `1. Creates menu category **${name}**.`,
      `1. मेनू में **${name}** कैटेगरी जोड़ी जाएगी।`,
      'create_category',
      'Create Category',
      'कैटेगरी बनाएँ',
      { name },
      '/menu'
    );
  }

  const renameCatMatch = rawQuery.match(/\brename\s+category\s+["']?(.+?)["']?\s+to\s+["']?(.+?)["']?$/i);
  if (renameCatMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const cats = await ipc<any[]>(window.electronAPI.menu.getCategories());
    const cat = findBestMatch(cats, (c) => c.name, renameCatMatch[1]);
    if (cat) {
      const newName = renameCatMatch[2].trim();
      return confirmResult(
        'Menu Categories',
        'मेनू कैटेगरी',
        `Rename "${cat.name}" → "${newName}"?`,
        `क्या "${cat.name}" का नाम "${newName}" रखें?`,
        `1. Renames category **${cat.name}** to **${newName}**.`,
        `1. कैटेगरी **${cat.name}** का नाम बदलकर **${newName}** किया जाएगा।`,
        'rename_category',
        'Rename Category',
        'नाम बदलें',
        { categoryId: cat.id, oldName: cat.name, newName },
        '/menu'
      );
    }
  }

  // Create menu dish ("add new dish Paneer Roll at 180 in Starters")
  const createDishMatch = rawQuery.match(/\b(?:create|add)\s+(?:new\s+)?(?:dish|menu item|item)\s+(.+?)\s+(?:at|price|for|₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)(?:\s+(?:in|under|category)\s+([a-zA-Z0-9\s&-]+))?$/i);
  if (createDishMatch && !/\bto\s+cart\b/i.test(rawQuery)) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const name = createDishMatch[1].trim();
    const priceRs = parseFloat(createDishMatch[2]);
    const catHint = createDishMatch[3]?.trim();
    const cats = await ipc<any[]>(window.electronAPI.menu.getCategories());
    const cat = (catHint ? findBestMatch(cats, (c) => c.name, catHint) : cats[0]) ?? cats[0];
    if (cat && priceRs > 0) {
      const isVeg = !/\b(chicken|mutton|fish|prawn|egg|non-veg|nonveg)\b/i.test(name);
      return confirmResult(
        'Add Menu Dish',
        'नई डिश जोड़ें',
        `Add "${name}" at ${formatCurrency(Math.round(priceRs * 100))}?`,
        `क्या "${name}" (${formatCurrency(Math.round(priceRs * 100))}) मेनू में जोड़ें?`,
        `1. **Dish:** ${name} (${isVeg ? 'Veg' : 'Non-Veg'})\n2. **Category:** ${cat.name}\n3. **Price:** ${formatCurrency(Math.round(priceRs * 100))} (5% GST)`,
        `1. **डिश:** ${name}\n2. **कैटेगरी:** ${cat.name}\n3. **कीमत:** ${formatCurrency(Math.round(priceRs * 100))} (5% GST)`,
        'create_menu_item',
        'Add Dish to Menu',
        'डिश जोड़ें',
        { name, categoryId: cat.id, categoryName: cat.name, basePrice: Math.round(priceRs * 100), isVeg },
        '/menu'
      );
    }
  }

  // Favorite add / remove
  if (/\b(favorite|favourite|favorites|favourites)\b/.test(q) && /\b(add|mark|remove|unfavorite)\b/.test(q)) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Manage Favorites', 'पसंदीदा बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const dish = findBestMatch(items, (i) => i.name, q);
    if (dish) {
      const add = !/\b(remove|unfavorite|delete)\b/.test(q);
      return confirmResult(
        'Favorites',
        'पसंदीदा आइटम',
        `${add ? 'Add' : 'Remove'} "${dish.name}" ${add ? 'to' : 'from'} Favorites?`,
        `क्या "${dish.name}" को Favorites ${add ? 'में जोड़ें' : 'से हटाएँ'}?`,
        `1. ${add ? 'Adds' : 'Removes'} **${dish.name}** in quick-access **Favorites**.`,
        `1. **${dish.name}** को **Favorites** ${add ? 'में जोड़ा' : 'से हटाया'} जाएगा।`,
        'toggle_favorite',
        add ? 'Add to Favorites' : 'Remove Favorite',
        add ? 'जोड़ें' : 'हटाएँ',
        { menuItemId: dish.id, name: dish.name, add },
        '/billing'
      );
    }
  }

  // Dish price change
  const priceMatch = q.match(/(?:change|update|set)\s+(?:the\s+)?price\s+(?:of\s+)?(.+?)\s+(?:to|at)\s+(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d{1,2})?)/);
  if (priceMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const item = findBestMatch(items, (i) => i.name, priceMatch[1]);
    if (item) {
      const newPaise = Math.round(parseFloat(priceMatch[2]) * 100);
      return confirmResult(
        'Menu Price Update',
        'कीमत अपडेट',
        `Change Price of "${item.name}"?`,
        `क्या "${item.name}" की कीमत बदलें?`,
        `1. **Current:** ${formatCurrency(item.basePrice)}\n2. **New Price:** **${formatCurrency(newPaise)}**`,
        `1. **वर्तमान कीमत:** ${formatCurrency(item.basePrice)}\n2. **नई कीमत:** **${formatCurrency(newPaise)}**`,
        'update_dish_price',
        `Update to ${formatCurrency(newPaise)}`,
        `${formatCurrency(newPaise)} करें`,
        { itemId: item.id, name: item.name, oldPrice: item.basePrice, newPrice: newPaise },
        '/menu'
      );
    }
  }

  // Dish tax rate / station
  const taxMatch = q.match(/(?:change|set|update)\s+tax\s+(?:of\s+|for\s+)?(.+?)\s+to\s+(\d+(?:\.\d+)?)\s*%?/);
  if (taxMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const item = findBestMatch(items, (i) => i.name, taxMatch[1]);
    if (item) {
      const rate = parseFloat(taxMatch[2]);
      return confirmResult(
        'Dish Tax Rate',
        'डिश टैक्स दर',
        `Set GST of "${item.name}" to ${rate}%?`,
        `क्या "${item.name}" पर ${rate}% GST सेट करें?`,
        `1. Updates **${item.name}** tax rate from \`${item.taxRate}%\` to **${rate}%**.`,
        `1. **${item.name}** की टैक्स दर \`${item.taxRate}%\` से **${rate}%** की जाएगी।`,
        'update_dish_tax',
        `Set ${rate}% GST`,
        `${rate}% सेट करें`,
        { itemId: item.id, name: item.name, taxRate: rate },
        '/menu'
      );
    }
  }

  const dishStationMatch = q.match(/(?:move|set|assign)\s+(.+?)\s+(?:to\s+)?(?:kitchen\s+)?station\s+(main kitchen|tandoor|bar|dessert)/);
  if (dishStationMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const item = findBestMatch(items, (i) => i.name, dishStationMatch[1]);
    if (item) {
      const station = dishStationMatch[2].includes('main') ? 'main_kitchen' : dishStationMatch[2];
      return confirmResult(
        'Kitchen Routing',
        'किचन स्टेशन',
        `Route "${item.name}" to ${station}?`,
        `क्या "${item.name}" को ${station} स्टेशन पर भेजें?`,
        `1. KOTs for **${item.name}** will print/appear under **${station}**.`,
        `1. **${item.name}** का KOT अब **${station}** पर दिखेगा।`,
        'update_dish_station',
        'Update Station',
        'स्टेशन बदलें',
        { itemId: item.id, name: item.name, station },
        '/menu'
      );
    }
  }

  // Restock tracked dish qty
  const qtyMatch = q.match(/(?:restock|set stock of|set quantity of|update stock of)\s+(.+?)\s+(?:to|at)\s+(\d+)/);
  if (qtyMatch && !/\binventory\b/.test(q)) {
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const item = findBestMatch(items, (i) => i.name, qtyMatch[1]);
    if (item && (await hasPerm('edit_menu'))) {
      const newQty = parseInt(qtyMatch[2], 10);
      return confirmResult(
        'Menu Stock Restock',
        'मेनू स्टॉक रीस्टॉक',
        `Restock "${item.name}" to ${newQty}?`,
        `क्या "${item.name}" का स्टॉक ${newQty} पर सेट करें?`,
        `1. Sets **${item.name}** \`stockQuantity = ${newQty}\` and marks **In Stock**.`,
        `1. **${item.name}** की मात्रा \`${newQty}\` और स्टेटस **उपलब्ध** सेट होगा।`,
        'restock_dish_qty',
        `Restock to ${newQty}`,
        `${newQty} सेट करें`,
        { itemId: item.id, name: item.name, newQty },
        '/menu'
      );
    }
  }

  // Pin / Unpin dish
  if (/\b(pin|unpin)\b/.test(q) && !/\btable\b/.test(q)) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const item = findBestMatch(items, (i) => i.name, q);
    if (item) {
      const nextPin = !item.isPinned;
      return confirmResult(
        'Menu Pinning',
        'डिश पिन',
        `${nextPin ? 'Pin' : 'Unpin'} "${item.name}"?`,
        `क्या "${item.name}" को ${nextPin ? 'पिन' : 'अनपिन'} करें?`,
        `1. **${item.name}** will ${nextPin ? 'stay pinned at top' : 'return to normal sort'} in Billing.`,
        `1. बिलिंग में **${item.name}** को ${nextPin ? 'सबसे ऊपर पिन' : 'सामान्य क्रम'} किया जाएगा।`,
        'toggle_dish_pin',
        nextPin ? 'Pin Dish' : 'Unpin Dish',
        nextPin ? 'पिन करें' : 'अनपिन करें',
        { itemId: item.id, name: item.name, nextPin },
        '/menu'
      );
    }
  }

  // Mark dish OOS / In Stock
  if (/\b(mark|set|make|disable|enable)\b/.test(q) && /\b(out of stock|unavailable|available|in stock)\b/.test(q)) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const item = findBestMatch(items, (i) => i.name, q);
    if (item) {
      const targetAvail = /\b(available|in stock|enable)\b/.test(q) && !/\b(out of stock|unavailable)\b/.test(q);
      return confirmResult(
        'Menu Availability',
        'मेनू उपलब्धता',
        `Mark "${item.name}" as ${targetAvail ? 'Available' : 'Out of Stock'}?`,
        `क्या "${item.name}" को ${targetAvail ? 'उपलब्ध' : 'Out of Stock'} करें?`,
        `1. Updates **${item.name}** (${formatCurrency(item.basePrice)}) to **${targetAvail ? 'Available' : 'Out of Stock'}**.`,
        `1. **${item.name}** को **${targetAvail ? 'उपलब्ध' : 'Out of Stock'}** किया जाएगा।`,
        'toggle_dish_availability',
        `Mark ${targetAvail ? 'In Stock' : 'Out of Stock'}`,
        `${targetAvail ? 'उपलब्ध' : 'Out of Stock'} करें`,
        { itemId: item.id, name: item.name, targetAvailable: targetAvail },
        '/menu'
      );
    }
  }

  // 6. Inventory, Suppliers, Purchase Orders & Recipes
  const adjustInvMatch = !/\b(coins?|points?|cart|table|menu|dish|order|recipe|kot)\b/.test(q)
    ? q.match(/(?:add|deduct|subtract|reduce|record wastage|wastage)\s+(\d+(?:\.\d+)?)\s*(?:kg|g|l|ltr|ml|pcs|nos|units?)?\s+(?:of\s+|for\s+|to\s+|from\s+)?(.+)/i)
    : null;
  if (adjustInvMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Inventory', 'इन्वेंटरी बदलने');
    const invItems = await ipc<any[]>(window.electronAPI.inventory.getAll());
    const item = findBestMatch(invItems, (i) => i.name, adjustInvMatch[2]);
    if (item) {
      const qty = parseFloat(adjustInvMatch[1]);
      const isWastage = /\bwastage\b/.test(q);
      const isSubtract = isWastage || /\b(deduct|subtract|reduce)\b/.test(q);
      const type = isWastage ? 'wastage' : 'adjustment';
      const delta = isSubtract ? -qty : qty;
      return confirmResult(
        'Inventory Adjustment',
        'इन्वेंटरी अपडेट',
        `${isWastage ? 'Record Wastage' : isSubtract ? 'Deduct' : 'Add'} ${qty} ${item.unit} of ${item.name}?`,
        `क्या ${item.name} में ${qty} ${item.unit} ${isWastage ? 'वेस्टेज दर्ज' : isSubtract ? 'कम' : 'जोड़ें'} करें?`,
        `1. **Current Stock:** ${item.currentStock} ${item.unit}\n2. **New Stock:** **${Math.max(0, item.currentStock + delta)} ${item.unit}**`,
        `1. **वर्तमान स्टॉक:** ${item.currentStock} ${item.unit}\n2. **नया स्टॉक:** **${Math.max(0, item.currentStock + delta)} ${item.unit}**`,
        'adjust_inventory_stock',
        'Update Stock',
        'स्टॉक अपडेट करें',
        { itemId: item.id, name: item.name, unit: item.unit, quantity: delta, type },
        '/inventory'
      );
    }
  }

  const createSupplierMatch = rawQuery.match(/\b(?:add|create|new)\s+supplier\s+(.+?)(?:\s+(?:phone|mobile|number)\s+([+\d\s-]{8,15}))?$/i);
  if (createSupplierMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Inventory', 'सप्लायर जोड़ने');
    const name = createSupplierMatch[1].trim();
    const phone = createSupplierMatch[2]?.trim() || '';
    return confirmResult(
      'Suppliers',
      'सप्लायर प्रबंधन',
      `Add Supplier "${name}"?`,
      `क्या नया सप्लायर "${name}" जोड़ें?`,
      `1. **Supplier:** ${name}${phone ? `\n2. **Phone:** ${phone}` : ''}`,
      `1. **सप्लायर:** ${name}${phone ? `\n2. **फ़ोन:** ${phone}` : ''}`,
      'create_supplier',
      'Add Supplier',
      'सप्लायर जोड़ें',
      { name, phone },
      '/inventory'
    );
  }

  const poReceiveMatch = q.match(/\b(?:receive|mark received)\s+(?:purchase order|po)\s*#?(\d+|[a-z0-9-]+)\b/);
  if (poReceiveMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Purchase Orders', 'PO रिसीव करने');
    const pos = await ipc<any[]>(window.electronAPI.purchaseOrders.getAll());
    const tok = poReceiveMatch[1];
    const po = pos.find((p) => String(p.id) === tok || normStr(p.poNumber || p.po_number || '').includes(tok));
    if (po) {
      if (po.status === 'received') {
        return instantDone('Purchase Order', 'परचेज़ ऑर्डर', `PO ${po.poNumber || `#${po.id}`} Already Received`, `PO पहले ही रिसीव हो चुका है`, `1. PO **${po.poNumber || `#${po.id}`}** is already marked **Received**.`, `1. यह PO पहले से **Received** है।`, '/inventory');
      }
      return confirmResult(
        'Purchase Order',
        'परचेज़ ऑर्डर',
        `Receive Purchase Order ${po.poNumber || `#${po.id}`}?`,
        `क्या PO ${po.poNumber || `#${po.id}`} रिसीव करें?`,
        `1. Marks PO **${po.poNumber || `#${po.id}`}** (${po.supplierName || 'Supplier'}) as **Received** and adds its items to inventory stock.`,
        `1. PO **${po.poNumber || `#${po.id}`}** को **Received** किया जाएगा और स्टॉक ऑटोमैटिक जुड़ जाएगा।`,
        'receive_purchase_order',
        'Receive PO',
        'PO रिसीव करें',
        { poId: po.id, poNumber: po.poNumber || `#${po.id}` },
        '/inventory'
      );
    }
  }

  // 7. Customers & Loyalty
  const createCustMatch = rawQuery.match(/\b(?:add|create|new)\s+customer\s+(.+?)(?:\s+(?:phone|mobile|number)?\s*([6-9]\d{9}|\d{10}))?$/i);
  if (createCustMatch) {
    const name = createCustMatch[1].trim();
    const phone = createCustMatch[2]?.trim() || '';
    if (!phone) {
      return instantDone('Add Customer', 'नया ग्राहक', 'Include Phone Number', 'फ़ोन नंबर भी लिखें', `1. Specify phone number too, e.g. \`add customer ${name} 9876543210\`.`, `1. कृपया फ़ोन नंबर के साथ लिखें, जैसे: \`add customer ${name} 9876543210\`।`, '/customers');
    }
    return confirmResult(
      'Customers (CRM)',
      'ग्राहक प्रबंधन',
      `Add Customer "${name}"?`,
      `क्या ग्राहक "${name}" जोड़ें?`,
      `1. **Name:** ${name}\n2. **Phone:** \`${phone}\``,
      `1. **नाम:** ${name}\n2. **फ़ोन:** \`${phone}\``,
      'create_customer',
      'Create Customer',
      'ग्राहक जोड़ें',
      { name, phone },
      '/customers'
    );
  }

  const loyaltyAddMatch = q.match(/(?:add|give|credit)\s+(\d+)\s+(?:loyalty\s+)?(?:points?|coins?)\s+(?:to|for)\s+(.+)/);
  if (loyaltyAddMatch) {
    if (!(await hasPerm('manage_customers'))) return deniedResult('Manage Customers', 'ग्राहक लॉयल्टी बदलने');
    const pts = parseInt(loyaltyAddMatch[1], 10);
    const customers = await ipc<any[]>(window.electronAPI.customers.search(loyaltyAddMatch[2].trim()));
    const cust = customers[0] ?? findBestMatch(await ipc<any[]>(window.electronAPI.customers.getAll()), (c) => `${c.name} ${c.phone}`, loyaltyAddMatch[2]);
    if (cust && pts > 0) {
      return confirmResult(
        'Customer Loyalty',
        'ग्राहक कॉइन्स',
        `Add ${pts} Coins to ${cust.name}?`,
        `क्या ${cust.name} को ${pts} कॉइन्स जोड़ें?`,
        `1. **Current Balance:** ${cust.loyaltyPoints ?? 0} coins\n2. **After Credit:** **${(cust.loyaltyPoints ?? 0) + pts} coins**`,
        `1. **वर्तमान कॉइन्स:** ${cust.loyaltyPoints ?? 0}\n2. **नया बैलेंस:** **${(cust.loyaltyPoints ?? 0) + pts} कॉइन्स**`,
        'add_customer_points',
        `Add ${pts} Coins`,
        `${pts} कॉइन्स जोड़ें`,
        { customerId: cust.id, name: cust.name, points: pts },
        '/customers'
      );
    }
  }

  // 8. Staff Attendance & Activation
  if (/\b(clock in all|clock all staff in|clock out all|clock all staff out)\b/.test(q)) {
    if (!(await hasPerm('manage_staff'))) return deniedResult('Manage Staff', 'स्टाफ प्रबंधन');
    const clockIn = /\bin\b/.test(q) && !/\bout\b/.test(q);
    return confirmResult(
      'Staff Attendance',
      'स्टाफ अटेंडेंस',
      `${clockIn ? 'Clock In' : 'Clock Out'} All Active Staff?`,
      `क्या सभी सक्रिय स्टाफ को ${clockIn ? 'Clock In' : 'Clock Out'} करें?`,
      `1. Records bulk **${clockIn ? 'Clock In' : 'Clock Out'}** for all active employees.`,
      `1. सभी सक्रिय स्टाफ की सामूहिक **${clockIn ? 'Clock In' : 'Clock Out'}** दर्ज की जाएगी।`,
      'clock_all_staff',
      clockIn ? 'Clock In All' : 'Clock Out All',
      clockIn ? 'सभी Clock In' : 'सभी Clock Out',
      { clockIn },
      '/staff'
    );
  }

  if (/\b(clock in|clock out|check in|check out)\b/.test(q)) {
    const isOut = /\b(clock out|check out)\b/.test(q);
    const staffList = await ipc<any[]>(window.electronAPI.staff.getAll());
    const currentUser = useAuthStore.getState().currentUser;
    const member = resolveStaffMember(staffList, q, currentUser?.id);
    if (member) {
      return confirmResult(
        'Staff Attendance',
        'स्टाफ उपस्थिति',
        `${isOut ? 'Clock Out' : 'Clock In'} ${member.name}?`,
        `क्या ${member.name} को ${isOut ? 'Clock Out' : 'Clock In'} करें?`,
        `1. Records **${isOut ? 'Clock Out' : 'Clock In'}** for **${member.name}** (${member.role?.name ?? member.role ?? 'Staff'}).`,
        `1. **${member.name}** (${member.role?.name ?? member.role ?? 'Staff'}) के लिए **${isOut ? 'Clock Out' : 'Clock In'}** दर्ज होगा।`,
        isOut ? 'staff_clock_out' : 'staff_clock_in',
        isOut ? 'Clock Out' : 'Clock In',
        isOut ? 'Clock Out करें' : 'Clock In करें',
        { staffId: member.id, staffName: member.name },
        '/staff?tab=attendance'
      );
    }
  }

  const staffToggleMatch = q.match(/\b(activate|deactivate|disable|enable)\s+staff\s+(.+)/);
  if (staffToggleMatch) {
    if (!(await hasPerm('manage_staff'))) return deniedResult('Manage Staff', 'स्टाफ बदलने');
    const staffList = await ipc<any[]>(window.electronAPI.staff.getAll());
    const member = findBestMatch(staffList, (s) => s.name, staffToggleMatch[2]);
    if (member) {
      const nextActive = /\b(activate|enable)\b/.test(staffToggleMatch[1]);
      if (!nextActive && member.roleId === 1) {
        const activeAdmins = staffList.filter((s) => s.isActive && s.roleId === 1);
        if (activeAdmins.length <= 1) {
          return instantDone('Staff Safety Guard', 'स्टाफ सुरक्षा', 'Cannot Deactivate Last Admin', 'आखिरी Admin बंद नहीं किया जा सकता', `1. **${member.name}** is the only active Admin. Add another Admin first.`, `1. **${member.name}** एकमात्र सक्रिय Admin हैं। इन्हें बंद करने से लॉगिन ब्लॉक हो जाएगा।`, '/staff');
        }
      }
      return confirmResult(
        'Staff Status',
        'स्टाफ स्थिति',
        `${nextActive ? 'Activate' : 'Deactivate'} Staff "${member.name}"?`,
        `क्या "${member.name}" को ${nextActive ? 'सक्रिय' : 'निष्क्रिय'} करें?`,
        `1. Sets **${member.name}** to **${nextActive ? 'Active' : 'Inactive'}**.`,
        `1. **${member.name}** का स्टेटस **${nextActive ? 'Active' : 'Inactive'}** किया जाएगा।`,
        'toggle_staff_active',
        nextActive ? 'Activate' : 'Deactivate',
        nextActive ? 'सक्रिय करें' : 'निष्क्रिय करें',
        { staffId: member.id, staffName: member.name, nextActive },
        '/staff'
      );
    }
  }

  // 9. Offers Actions: toggle or create offer
  const offerToggleMatch = q.match(/\b(enable|activate|disable|deactivate|pause|resume)\s+(?:offer|promo|coupon)\s+(.+)/);
  if (offerToggleMatch) {
    if (!(await hasPerm('manage_offers'))) return deniedResult('Manage Offers', 'ऑफर बदलने');
    const offers = await ipc<any[]>(window.electronAPI.offers.getAll());
    const offer = findBestMatch(offers, (o) => `${o.name} ${o.promoCode ?? ''}`, offerToggleMatch[2]);
    if (offer) {
      const nextActive = /\b(enable|activate|resume)\b/.test(offerToggleMatch[1]);
      return confirmResult(
        'Offers & Coupons',
        'ऑफर्स प्रबंधन',
        `${nextActive ? 'Activate' : 'Pause'} Offer "${offer.name}"?`,
        `क्या ऑफर "${offer.name}" को ${nextActive ? 'चालू' : 'बंद'} करें?`,
        `1. Sets offer **${offer.name}** to **${nextActive ? 'Active' : 'Inactive'}**.`,
        `1. ऑफर **${offer.name}** को **${nextActive ? 'चालू' : 'बंद'}** किया जाएगा।`,
        'toggle_offer_active',
        nextActive ? 'Enable Offer' : 'Disable Offer',
        nextActive ? 'चालू करें' : 'बंद करें',
        { offerId: offer.id, offerName: offer.name, nextActive },
        '/settings?section=offers'
      );
    }
  }

  const createOfferMatch = rawQuery.match(/\b(?:create|add)\s+(?:offer|coupon)\s+(.+?)\s+(?:for|at|with)?\s*(\d+)\s*(%|rs|₹)?(?:\s+(?:min(?:imum)?)\s+(\d+))?$/i);
  if (createOfferMatch) {
    if (!(await hasPerm('manage_offers'))) return deniedResult('Manage Offers', 'ऑफर बनाने');
    const name = createOfferMatch[1].trim();
    const rawVal = parseInt(createOfferMatch[2], 10);
    const isPct = createOfferMatch[3] === '%' || !createOfferMatch[3];
    const minOrder = createOfferMatch[4] ? parseInt(createOfferMatch[4], 10) * 100 : 0;
    return confirmResult(
      'Create Offer',
      'नया ऑफर',
      `Create Offer "${name}" (${isPct ? `${rawVal}%` : formatCurrency(rawVal * 100)})?`,
      `क्या नया ऑफर "${name}" बनाएँ?`,
      `1. **Offer:** ${name}\n2. **Discount:** ${isPct ? `${rawVal}%` : formatCurrency(rawVal * 100)}\n3. **Minimum Order:** ${formatCurrency(minOrder)}`,
      `1. **ऑफर:** ${name}\n2. **छूट:** ${isPct ? `${rawVal}%` : formatCurrency(rawVal * 100)}\n3. **न्यूनतम ऑर्डर:** ${formatCurrency(minOrder)}`,
      'create_offer',
      'Create Offer',
      'ऑफर बनाएँ',
      { name, type: isPct ? 'percentage' : 'flat', value: isPct ? rawVal : rawVal * 100, minOrderAmount: minOrder },
      '/settings?section=offers'
    );
  }

  // 10. Settings, Language (including Hinglish shortcuts), Country, Restaurant Info (including fssai)
  if (/\b(change|switch|set)\s+(?:app\s+|pos\s+)?language\s+(?:to\s+)?/i.test(q) || /\b(?:mein karo|bhasha .* karo|in hindi|in english)\b/.test(q)) {
    const langMatch = LANG_MATCHES.find((l) => l.re.test(q));
    if (langMatch) {
      const meta = LOCALE_DISPLAY[langMatch.code];
      return confirmResult(
        'App Language',
        'ऐप की भाषा',
        `Switch POS Language to ${meta.label} (${meta.native})?`,
        `क्या ऐप की भाषा ${meta.native} (${meta.label}) करें?`,
        `1. Switches POS UI text to **${meta.flag} ${meta.native}**.`,
        `1. पूरे POS की भाषा **${meta.flag} ${meta.native}** में बदल दी जाएगी।`,
        'change_language',
        `Switch to ${meta.label}`,
        `${meta.native} लगाएँ`,
        { code: langMatch.code, label: `${meta.flag} ${meta.native}` },
        '/settings?section=language'
      );
    }
  }

  if (/\b(change|switch|set)\s+(?:country|region|currency)\s+(?:to\s+)?/i.test(q)) {
    const cMatch = COUNTRY_MATCHES.find((c) => c.re.test(q));
    if (cMatch) {
      const def = getCountryById(cMatch.id);
      return confirmResult(
        'Country & Currency',
        'देश और मुद्रा',
        `Switch Region to ${def.flag} ${cMatch.nameEn} (${def.currency.toUpperCase()})?`,
        `क्या क्षेत्र ${def.flag} ${cMatch.nameEn} (${def.currency.toUpperCase()}) सेट करें?`,
        `1. Sets currency symbol mode to **${def.currency.toUpperCase()}**.`,
        `1. मुद्रा और क्षेत्र **${def.currency.toUpperCase()}** पर सेट होगा।`,
        'change_country',
        `Switch to ${cMatch.nameEn}`,
        `${cMatch.nameEn} सेट करें`,
        { countryId: cMatch.id, nameEn: cMatch.nameEn, currency: def.currency.toUpperCase() },
        '/settings'
      );
    }
  }

  const updateRestMatch = rawQuery.match(/\b(?:update|set|change)\s+restaurant\s+(name|phone|address|gstin|gst|fssai)\s+(?:to|as)\s+(.+)$/i);
  if (updateRestMatch) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Manage Settings', 'सेटिंग्स बदलने');
    const rawField = updateRestMatch[1].toLowerCase();
    const field = rawField === 'gst' ? 'gstin' : rawField;
    const value = updateRestMatch[2].trim();
    return confirmResult(
      'Restaurant Profile',
      'रेस्टोरेंट जानकारी',
      `Update Restaurant ${field.toUpperCase()}?`,
      `क्या रेस्टोरेंट का ${field.toUpperCase()} बदलें?`,
      `1. Updates \`${field}\` to **${value}** on receipts & settings.`,
      `1. बिल रसीद और सेटिंग्स में \`${field}\` को **${value}** किया जाएगा।`,
      'update_restaurant_field',
      `Save ${field.toUpperCase()}`,
      'सेव करें',
      { field, value },
      '/settings'
    );
  }

  // Toggle individual boolean settings
  if (/\b(enable|disable|turn on|turn off)\b/.test(q)) {
    const sMatch = SETTING_MAP.find((s) => s.re.test(q));
    if (sMatch) {
      if (!(await hasPerm('manage_settings'))) return deniedResult('Manage Settings', 'सेटिंग्स बदलने');
      const nextBool = /\b(enable|turn on)\b/.test(q) && !/\b(disable|turn off)\b/.test(q);
      return confirmResult(
        'POS Setting',
        'POS सेटिंग',
        `${nextBool ? 'Enable' : 'Disable'} ${sMatch.labelEn}?`,
        `क्या ${sMatch.labelHi} ${nextBool ? 'चालू' : 'बंद'} करें?`,
        `1. Sets **${sMatch.labelEn}** to **${nextBool ? 'ON' : 'OFF'}**.`,
        `1. **${sMatch.labelHi}** सेटिंग को **${nextBool ? 'चालू' : 'बंद'}** किया जाएगा।`,
        'set_setting_value',
        nextBool ? 'Turn ON' : 'Turn OFF',
        nextBool ? 'चालू करें' : 'बंद करें',
        { ...sMatch, value: String(nextBool), nextBool },
        '/settings'
      );
    }
  }

  // 11. Day Session, Backup, Cloud, QR Menu, Network, Updater (supports Hinglish galla kholo/band karo)
  const openDayMatch =
    q.match(/(?:open|start)\s+(?:the\s+)?(?:day|register|shift|session|galla)(?:\s+(?:with|opening cash|cash)?\s*(?:rs\.?|₹)?\s*(\d+))?/) ||
    q.match(/(?:day|register|galla)\s+(?:open|kholo|shuru)(?:\s+(?:karo|with)?\s*(?:rs\.?|₹)?\s*(\d+))?/);
  if (openDayMatch && !/\bhow\b/.test(q)) {
    if (!(await hasPerm('manage_day_session')) && !(await hasPerm('open_close_day'))) {
      return deniedResult('Open Day Session', 'डे सेशन शुरू करने');
    }
    const openingRupees = openDayMatch[1] ? parseInt(openDayMatch[1], 10) : 0;
    const current = await ipc<any>(window.electronAPI.daySession.getCurrent());
    if (current && !current.closedAt) {
      return instantDone('Day Session', 'डे सेशन', 'Day Session Already Open', 'डे सेशन पहले से खुला है', `1. A day session is already open (Opening Cash: **${formatCurrency(current.openingCash ?? 0)}**).`, `1. आज का डे सेशन पहले से खुला है (Opening Cash: **${formatCurrency(current.openingCash ?? 0)}**)।`, '/billing');
    }
    return confirmResult(
      'Open Day Session',
      'डे सेशन खोलें',
      `Open Day Session (${formatCurrency(openingRupees * 100)})?`,
      `क्या ${formatCurrency(openingRupees * 100)} के साथ डे सेशन खोलें?`,
      `1. **Opening Cash Float:** ${formatCurrency(openingRupees * 100)}`,
      `1. **ओपनिंग कैश:** ${formatCurrency(openingRupees * 100)}`,
      'day_session_open',
      'Open Day Now',
      'डे सेशन शुरू करें',
      { openingCash: openingRupees * 100 },
      '/billing'
    );
  }

  const closeDayMatch =
    q.match(/(?:close|end)\s+(?:the\s+)?(?:day|register|day session|galla)(?:\s+(?:with|at|closing cash|cash)?\s*(?:rs\.?|₹)?\s*(\d+))?/) ||
    q.match(/(?:day|register|galla)\s+(?:close|band)(?:\s+(?:karo|with|at)?\s*(?:rs\.?|₹)?\s*(\d+))?/);
  if (closeDayMatch && !/\bhow\b/.test(q)) {
    if (!(await hasPerm('manage_day_session')) && !(await hasPerm('open_close_day'))) {
      return deniedResult('Close Day Session', 'डे सेशन बंद करने');
    }
    const current = await ipc<any>(window.electronAPI.daySession.getCurrent());
    if (!current || current.closedAt) {
      return instantDone('Day Session', 'डे सेशन', 'No Open Day Session', 'कोई खुला डे सेशन नहीं है', '1. No open day session found to close.', '1. बंद करने के लिए कोई खुला डे सेशन नहीं है।', '/billing');
    }
    const today = todayYMD(0);
    const cf = await ipc<any>(window.electronAPI.reports.cashFlow({ startDate: today, endDate: today }));
    const activeOrders = await ipc<any[]>(window.electronAPI.orders.getActive());
    if (activeOrders.length > 0) {
      return instantDone('Day Session Warning', 'डे सेशन चेतावनी', `${activeOrders.length} Active Orders Still Open`, `${activeOrders.length} सक्रिय ऑर्डर अभी खुले हैं`, `1. Settle or cancel all **${activeOrders.length} active order(s)** before closing the day.`, `1. दिन बंद करने से पहले सभी **${activeOrders.length} सक्रिय ऑर्डर** निपटाएँ।`, '/billing');
    }
    const expectedCash = cf?.expectedCash ?? current.openingCash ?? 0;
    const declaredCash = closeDayMatch[1] ? parseInt(closeDayMatch[1], 10) * 100 : expectedCash;
    return confirmResult(
      'Close Day Session',
      'डे सेशन बंद करें',
      `Close Day & Count ${formatCurrency(declaredCash)}?`,
      `क्या ${formatCurrency(declaredCash)} पर डे सेशन बंद करें?`,
      `1. **Expected Cash:** ${formatCurrency(expectedCash)}\n2. **Closing Cash:** **${formatCurrency(declaredCash)}**`,
      `1. **अपेक्षित कैश:** ${formatCurrency(expectedCash)}\n2. **क्लोजिंग कैश:** **${formatCurrency(declaredCash)}**`,
      'day_session_close',
      'Close Day Session',
      'डे सेशन बंद करें',
      { sessionId: current.id, closingCash: declaredCash, expectedCash },
      '/billing'
    );
  }

  // Backup / Cloud / QR / LAN / Updater
  if (/\b(cloud backup|backup to cloud|backup cloud)\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Cloud Backup', 'क्लाउड बैकअप लेने');
    return confirmResult('Cloud Backup', 'क्लाउड बैकअप', 'Upload Database Backup to Cloud?', 'क्या डेटाबेस बैकअप क्लाउड पर अपलोड करें?', '1. Creates a fresh snapshot and uploads it to your linked cloud folder.', '1. डेटाबेस की कॉपी बनाकर आपके लिंक्ड क्लाउड फोल्डर में अपलोड की जाएगी।', 'backup_cloud', 'Backup to Cloud', 'क्लाउड बैकअप लें', {}, '/settings');
  }
  if (/\b(take backup|create backup|backup database|backup now|local backup)\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Local Backup', 'लोकल बैकअप लेने');
    return confirmResult('Local Backup', 'लोकल बैकअप', 'Create Local Database Backup?', 'क्या लोकल डेटाबेस बैकअप बनाएँ?', '1. Saves a timestamped `.db` backup in your backup folder.', '1. बैकअप फ़ोल्डर में `.db` बैकअप फ़ाइल सेव होगी।', 'backup_local', 'Create Backup', 'बैकअप बनाएँ', {}, '/settings');
  }
  if (/\b(sync now|cloud sync|sync to cloud)\b/.test(q) && !/\bstatus\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Cloud Sync', 'क्लाउड सिंक करने');
    return confirmResult('Cloud Sync', 'क्लाउड सिंक', 'Run Cloud Sync Now?', 'क्या अभी क्लाउड सिंक चलाएँ?', '1. Pushes pending local orders & menu changes to Molecule Cloud.', '1. लोकल ऑर्डर और मेनू अपडेट्स क्लाउड पर सिंक किए जाएंगे।', 'cloud_sync', 'Sync Now', 'सिंक करें', {}, '/settings');
  }
  if (/\b(disconnect cloud|unlink cloud)\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Cloud Disconnect', 'क्लाउड अनलिंक करने');
    return confirmResult('Cloud Sync', 'क्लाउड सिंक', 'Disconnect Cloud Account?', 'क्या क्लाउड अकाउंट डिस्कनेक्ट करें?', '1. Unlinks cloud sync from this POS terminal.', '1. इस POS टर्मिनल से क्लाउड सिंक लिंक हटाया जाएगा।', 'cloud_disconnect', 'Disconnect Cloud', 'डिस्कनेक्ट करें', {}, '/settings');
  }
  if (/\b(publish qr|publish qr menu|update qr menu)\b/.test(q)) {
    if (!(await hasPerm('edit_menu')) && !(await hasPerm('manage_settings'))) return deniedResult('Publish QR Menu', 'QR मेनू पब्लिश करने');
    return confirmResult('QR Digital Menu', 'QR डिजिटल मेनू', 'Publish Latest Menu to QR Cloud?', 'क्या ताज़ा मेनू QR क्लाउड पर पब्लिश करें?', '1. Uploads current dishes and prices for your QR menu link.', '1. आपके QR लिंक पर ताज़ा मेनू व कीमतें अपडेट होंगी।', 'qr_publish', 'Publish QR Menu', 'QR मेनू पब्लिश करें', {}, '/settings');
  }
  if (/\b(enable|disable)\s+qr\s*menu\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Manage QR Menu', 'QR मेनू सेटिंग बदलने');
    const nextEnabled = /\benable\b/.test(q);
    return confirmResult('QR Digital Menu', 'QR डिजिटल मेनू', `${nextEnabled ? 'Enable' : 'Disable'} QR Menu?`, `क्या QR मेनू ${nextEnabled ? 'चालू' : 'बंद'} करें?`, `1. Sets QR Digital Menu to **${nextEnabled ? 'Enabled' : 'Disabled'}**.`, `1. QR मेनू को **${nextEnabled ? 'चालू' : 'बंद'}** किया जाएगा।`, 'qr_set_enabled', nextEnabled ? 'Enable QR Menu' : 'Disable QR Menu', nextEnabled ? 'चालू करें' : 'बंद करें', { enabled: nextEnabled }, '/settings');
  }

  // LAN servers: enable/disable, port, regenerate token
  const portMatch = q.match(/\bset\s+kitchen\s+(?:lan\s+)?port\s+(?:to\s+)?(\d{4,5})\b/);
  if (portMatch) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Network Settings', 'नेटवर्क पोर्ट बदलने');
    const port = parseInt(portMatch[1], 10);
    if (port >= 1024 && port <= 65535) {
      return confirmResult('Kitchen LAN Port', 'किचन LAN पोर्ट', `Change Kitchen LAN Port to ${port}?`, `क्या किचन LAN पोर्ट ${port} पर सेट करें?`, `1. Sets Kitchen Display HTTP port to \`${port}\`.`, `1. किचन डिस्प्ले पोर्ट \`${port}\` पर सेट किया जाएगा।`, 'set_network_port', `Set Port ${port}`, 'पोर्ट बदलें', { port }, '/settings');
    }
  }

  if (/\b(regenerate|reset)\s+(kitchen|waiter)\s+token\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Network Security', 'नेटवर्क टोकन बदलने');
    const target = /\bwaiter\b/.test(q) ? 'waiter' : 'kitchen';
    return confirmResult('LAN Access Token', 'LAN टोकन रीसेट', `Regenerate ${target === 'waiter' ? 'Waiter App' : 'Kitchen KDS'} Token?`, `क्या ${target === 'waiter' ? 'वेटर ऐप' : 'किचन KDS'} टोकन रीसेट करें?`, `1. Existing paired ${target} browsers will need the new PIN/token to reconnect.`, `1. पुराने कनेक्टेड ${target} ब्राउज़रों को नए टोकन से जोड़ना होगा।`, 'regenerate_network_token', 'Regenerate Token', 'टोकन बदलें', { target }, '/settings');
  }

  if (/\b(start|enable|stop|disable)\s+(?:remote\s+)?(kitchen|waiter)\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Network Settings', 'नेटवर्क बदलने');
    const enable = /\b(start|enable)\b/.test(q);
    const target = /\bwaiter\b/.test(q) ? 'waiter' : 'kitchen';
    return confirmResult(
      target === 'waiter' ? 'Waiter LAN Server' : 'Kitchen LAN Server',
      target === 'waiter' ? 'वेटर LAN सर्वर' : 'किचन LAN सर्वर',
      `${enable ? 'Enable' : 'Disable'} ${target === 'waiter' ? 'Waiter App' : 'Kitchen Display'} LAN?`,
      `क्या ${target === 'waiter' ? 'वेटर ऐप' : 'किचन डिस्प्ले'} LAN ${enable ? 'चालू' : 'बंद'} करें?`,
      `1. Turns **${target === 'waiter' ? 'Waiter Mobile App' : 'Kitchen Web Display'}** **${enable ? 'ON' : 'OFF'}**.`,
      `1. **${target === 'waiter' ? 'वेटर ऐप' : 'किचन डिस्प्ले'}** सर्वर को **${enable ? 'चालू' : 'बंद'}** किया जाएगा।`,
      'toggle_network_access',
      enable ? 'Turn ON' : 'Turn OFF',
      enable ? 'चालू करें' : 'बंद करें',
      { target, enable },
      '/settings'
    );
  }

  // Updater controls (unwrapped via ipc)
  if (/\b(check for updates?|check pos update)\b/.test(q)) {
    const res = await ipc<any>(window.electronAPI.updater.checkForUpdates()).catch(() => null);
    const ver = res?.updateInfo?.version || res?.version;
    return instantDone('Software Updater', 'सॉफ्टवेयर अपडेट', 'Checked for Updates', 'अपडेट की जाँच पूरी हुई', `1. Update check finished${ver ? ` (Version: **${ver}**)` : '.'}`, `1. अपडेट जाँच पूरी हो गई है${ver ? ` (वर्ज़न: **${ver}**)` : '।'}`, '/settings?section=system_update');
  }

  if (/\b(download update)\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Software Updater', 'अपडेट डाउनलोड करने');
    return confirmResult('Software Updater', 'सॉफ्टवेयर अपडेट', 'Download Available POS Update?', 'क्या उपलब्ध POS अपडेट डाउनलोड करें?', '1. Downloads the latest update package in the background without closing POS.', '1. नया अपडेट पैकेज बैकग्राउंड में डाउनलोड होगा (POS बंद नहीं होगा)।', 'download_update', 'Download Update', 'डाउनलोड करें', {}, '/settings');
  }

  if (/\b(enable|disable|turn on|turn off)\s+auto[- ]?update\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Software Updater', 'ऑटो-अपडेट बदलने');
    const enabled = /\b(enable|turn on)\b/.test(q);
    return confirmResult('Auto Update', 'ऑटो अपडेट', `${enabled ? 'Enable' : 'Disable'} Automatic Updates?`, `क्या ऑटो-अपडेट ${enabled ? 'चालू' : 'बंद'} करें?`, `1. Sets POS Auto-Update check to **${enabled ? 'ON' : 'OFF'}**.`, `1. ऑटो-अपडेट को **${enabled ? 'चालू' : 'बंद'}** किया जाएगा।`, 'set_auto_update', enabled ? 'Turn ON' : 'Turn OFF', enabled ? 'चालू करें' : 'बंद करें', { enabled }, '/settings');
  }

  return { handled: false };
}

export async function executeConfirmedAgentAction(
  action: AgentActionSpec
): Promise<{ titleEn: string; titleHi: string; bodyEn: string; bodyHi: string; route?: string }> {
  const p = action.payload;

  switch (action.kind) {
    case 'clear_cart': {
      useBillingStore.getState().clearCart();
      return {
        titleEn: 'Cart Cleared',
        titleHi: 'कार्ट साफ़ किया गया',
        bodyEn: 'All unsent items were removed from the billing cart.',
        bodyHi: 'बिलिंग कार्ट से सभी बिना भेजे गए आइटम हटा दिए गए हैं।',
        route: '/billing',
      };
    }

    case 'apply_cart_discount': {
      const bs = useBillingStore.getState();
      bs.applyDiscount({ type: p.type, value: p.value, reason: p.reason });
      if (bs.currentOrderId) {
        await ipc(window.electronAPI.orders.applyDiscount(bs.currentOrderId, {
          type: p.type === 'percent' ? 'percentage' : 'flat',
          value: p.value,
          reason: p.reason,
        }));
      }
      return {
        titleEn: 'Discount Applied',
        titleHi: 'डिस्काउंट लागू हुआ',
        bodyEn: `Applied discount (${p.reason}). New Grand Total: **${formatCurrency(useBillingStore.getState().getGrandTotal())}**.`,
        bodyHi: `डिस्काउंट लागू हो गया। नई कुल राशि: **${formatCurrency(useBillingStore.getState().getGrandTotal())}**।`,
        route: '/billing',
      };
    }

    case 'send_current_kot': {
      const bs = useBillingStore.getState();
      const user = useAuthStore.getState().currentUser;
      let orderId: number | null = p.orderId ?? bs.currentOrderId;
      if (!orderId) {
        if (!user?.id) throw new Error('No staff logged in');
        const created = await ipc<any>(window.electronAPI.orders.create({
          orderType: bs.orderType,
          tableId: bs.selectedTableId,
          customerId: bs.selectedCustomerId,
          staffId: user.id,
          notes: bs.notes,
          parcelName: bs.parcelName?.trim() || undefined,
          parcelNumber: bs.parcelNumber || undefined,
          discount: bs.discount ? { type: bs.discount.type, value: bs.discount.value, reason: bs.discount.reason } : null,
          items: bs.cart.map((c) => ({
            menuItemId: c.menuItem.id || null,
            variationId: c.variation?.id ?? null,
            addonIds: c.addons.map((a) => a.id),
            name: c.menuItem.name + (c.variation ? ` (${c.variation.name})` : ''),
            quantity: c.quantity,
            unitPrice: c.unitPrice,
            taxRate: c.menuItem.taxRate,
            notes: c.notes ?? '',
          })),
        }));
        orderId = created.id;
        bs.setCurrentOrderId(orderId!);
        bs.markItemsSynced();
      } else if (!p.orderId) {
        const deltaItems = bs.cart.slice(0, bs.syncedItemCount).flatMap((c, i) => {
          const delta = c.quantity - (bs.syncedQuantities[i] ?? c.quantity);
          if (delta <= 0) return [];
          return [{
            menuItemId: c.menuItem.id || null,
            variationId: c.variation?.id ?? null,
            addonIds: c.addons.map((a) => a.id),
            name: c.menuItem.name + (c.variation ? ` (${c.variation.name})` : ''),
            quantity: delta,
            unitPrice: c.unitPrice,
            taxRate: c.menuItem.taxRate,
            notes: c.notes ?? '',
          }];
        });
        const unsent = bs.cart.slice(bs.syncedItemCount).map((c) => ({
          menuItemId: c.menuItem.id || null,
          variationId: c.variation?.id ?? null,
          addonIds: c.addons.map((a) => a.id),
          name: c.menuItem.name + (c.variation ? ` (${c.variation.name})` : ''),
          quantity: c.quantity,
          unitPrice: c.unitPrice,
          taxRate: c.menuItem.taxRate,
          notes: c.notes ?? '',
        }));
        const pending = [...deltaItems, ...unsent];
        if (pending.length > 0) {
          await ipc(window.electronAPI.orders.addItems(orderId, pending));
          bs.markItemsSynced();
        }
      }
      if (!p.orderId) {
        try {
          const full = await ipc<any>(window.electronAPI.orders.getById(orderId!));
          if (full?.items) {
            bs.syncOrderItemIds(full.items.map((oi: any) => ({ id: oi.id, menuItemId: oi.menuItemId ?? oi.menu_item_id, name: oi.name ?? '' })));
          }
        } catch { /* ignore */ }
      }
      await ipc(window.electronAPI.kot.create({ orderId }));
      return {
        titleEn: `KOT Sent (${p.tableName ? `${p.tableName} · ` : ''}Order #${orderId})`,
        titleHi: `KOT भेजा गया (${p.tableName ? `${p.tableName} · ` : ''}ऑर्डर #${orderId})`,
        bodyEn: `Order **#${orderId}** has been dispatched to Kitchen (KDS / Printer).`,
        bodyHi: `ऑर्डर **#${orderId}** किचन (KDS / प्रिंटर) को भेज दिया गया है।`,
        route: '/billing',
      };
    }

    case 'hold_current_order': {
      const bs = useBillingStore.getState();
      const user = useAuthStore.getState().currentUser;
      let orderId = bs.currentOrderId;
      if (!orderId) {
        if (!user?.id) throw new Error('No staff logged in');
        const created = await ipc<any>(window.electronAPI.orders.create({
          orderType: bs.orderType,
          tableId: bs.selectedTableId,
          customerId: bs.selectedCustomerId,
          staffId: user.id,
          notes: bs.notes,
          parcelName: bs.parcelName?.trim() || undefined,
          items: bs.cart.map((c) => ({
            menuItemId: c.menuItem.id || null,
            variationId: c.variation?.id ?? null,
            addonIds: c.addons.map((a) => a.id),
            name: c.menuItem.name + (c.variation ? ` (${c.variation.name})` : ''),
            quantity: c.quantity,
            unitPrice: c.unitPrice,
            taxRate: c.menuItem.taxRate,
            notes: c.notes ?? '',
          })),
        }));
        orderId = created.id;
      }
      await ipc(window.electronAPI.orders.updateStatus(orderId!, 'hold'));
      bs.clearCart();
      return {
        titleEn: `Order #${orderId} Placed On Hold`,
        titleHi: `ऑर्डर #${orderId} होल्ड पर रखा गया`,
        bodyEn: `Saved Order **#${orderId}** as **On Hold** and cleared the workspace for your next bill.`,
        bodyHi: `ऑर्डर **#${orderId}** को **Hold** पर रख दिया गया है और नया बिल लेने के लिए स्क्रीन साफ़ है।`,
        route: '/billing',
      };
    }

    case 'unhold_current_order': {
      await ipc(window.electronAPI.orders.updateStatus(p.orderId, 'active'));
      useBillingStore.getState().setOrderStatus('active');
      return {
        titleEn: `Order #${p.orderId} Resumed`,
        titleHi: `ऑर्डर #${p.orderId} फिर शुरू हुआ`,
        bodyEn: `Order **#${p.orderId}** is **Active** again.`,
        bodyHi: `ऑर्डर **#${p.orderId}** अब फिर से **Active** है।`,
        route: '/billing',
      };
    }

    case 'cancel_current_order': {
      const staffId = useAuthStore.getState().currentUser?.id;
      await ipc(window.electronAPI.orders.updateStatus(p.orderId, 'cancelled', p.reason, staffId));
      useBillingStore.getState().clearCart();
      return {
        titleEn: `Order #${p.orderId} Cancelled`,
        titleHi: `ऑर्डर #${p.orderId} कैंसल किया गया`,
        bodyEn: `Order **#${p.orderId}** was cancelled (Reason: ${p.reason}).`,
        bodyHi: `ऑर्डर **#${p.orderId}** कैंसल कर दिया गया है (कारण: ${p.reason})।`,
        route: '/billing',
      };
    }

    case 'update_kot_status': {
      const statusMap: Record<string, KOTStatus> = {
        preparing: KOTStatus.PREPARING,
        ready: KOTStatus.READY,
        served: KOTStatus.SERVED,
      };
      await useKOTStore.getState().updateKOTStatus(p.kotId, statusMap[p.status] ?? KOTStatus.READY);
      return {
        titleEn: `KOT ${p.kotNumber} → ${String(p.status).toUpperCase()}`,
        titleHi: `KOT ${p.kotNumber} → ${String(p.status).toUpperCase()}`,
        bodyEn: `Kitchen ticket **${p.kotNumber}** updated to **${String(p.status).toUpperCase()}**.`,
        bodyHi: `किचन टिकट **${p.kotNumber}** अब **${String(p.status).toUpperCase()}** पर अपडेट हो गया है।`,
        route: '/kitchen',
      };
    }

    case 'reprint_kot_by_id': {
      await ipc(window.electronAPI.kot.printReceipt(p.kotId));
      return {
        titleEn: `KOT #${p.kotId} Reprinted`,
        titleHi: `KOT #${p.kotId} प्रिंट भेजा गया`,
        bodyEn: `Sent KOT **#${p.kotId}** to your configured kitchen printer.`,
        bodyHi: `KOT **#${p.kotId}** को किचन प्रिंटर पर भेज दिया गया है।`,
        route: '/kitchen',
      };
    }

    case 'reprint_table_kot': {
      const kot = await ipc<number | { id: number; kotNumber?: string } | null>(window.electronAPI.kot.getLatestByOrder(p.orderId));
      const kotId = typeof kot === 'number' ? kot : kot?.id;
      if (!kotId) throw new Error(`No KOT found yet for ${p.tableName}`);
      await ipc(window.electronAPI.kot.printReceipt(kotId));
      return {
        titleEn: `Reprinted KOT for ${p.tableName}`,
        titleHi: `${p.tableName} का KOT प्रिंट हुआ`,
        bodyEn: `Sent KOT **#${kotId}** to your kitchen printer.`,
        bodyHi: `${p.tableName} का KOT **#${kotId}** किचन प्रिंटर पर भेजा गया है।`,
        route: '/billing',
      };
    }

    case 'transfer_table_order': {
      await ipc(window.electronAPI.orders.transferOrder(p.orderId, p.targetTableId));
      return {
        titleEn: `Moved ${p.sourceName} → ${p.targetName}`,
        titleHi: `${p.sourceName} → ${p.targetName} ट्रांसफर पूरा`,
        bodyEn: `Active order moved cleanly to **${p.targetName}**, and **${p.sourceName}** is now free.`,
        bodyHi: `सक्रिय ऑर्डर **${p.targetName}** पर ट्रांसफर हो गया है और **${p.sourceName}** खाली है।`,
        route: '/tables',
      };
    }

    case 'merge_table_orders': {
      await ipc(window.electronAPI.orders.mergeBills(p.sourceOrderId, p.targetOrderId));
      return {
        titleEn: `Merged ${p.sourceName} into ${p.targetName}`,
        titleHi: `${p.sourceName} का बिल ${p.targetName} में मर्ज`,
        bodyEn: `All items from **${p.sourceName}** were combined into **${p.targetName}**.`,
        bodyHi: `**${p.sourceName}** के सभी आइटम **${p.targetName}** में जुड़ गए हैं।`,
        route: '/tables',
      };
    }

    case 'create_floor': {
      // IPC handler expects raw string floor name
      await ipc(window.electronAPI.tables.createFloor(p.name));
      return {
        titleEn: `Floor "${p.name}" Created`,
        titleHi: `फ़्लोर "${p.name}" बन गया`,
        bodyEn: `Added **${p.name}** floor in **Tables**.`,
        bodyHi: `**Tables** में नया फ़्लोर **${p.name}** जोड़ दिया गया है।`,
        route: '/tables',
      };
    }

    case 'create_table': {
      await ipc(window.electronAPI.tables.create({
        floorId: p.floorId,
        name: p.name,
        capacity: p.capacity,
        posX: 10,
        posY: 10,
        shape: 'square',
      }));
      return {
        titleEn: `Created Table ${p.name}`,
        titleHi: `टेबल ${p.name} बनाई गई`,
        bodyEn: `Added **${p.name}** (${p.capacity} seats) on **${p.floorName}**.`,
        bodyHi: `**${p.floorName}** पर **${p.name}** (${p.capacity} सीट) जोड़ दी गई है।`,
        route: '/tables',
      };
    }

    case 'reset_table_order': {
      await ipc(window.electronAPI.tables.resetOrder(p.floorId));
      return {
        titleEn: 'Table Order Reset',
        titleHi: 'टेबल क्रम रीसेट हुआ',
        bodyEn: `Reset table arrangement on **${p.floorName}**.`,
        bodyHi: `**${p.floorName}** की टेबल्स का क्रम रीसेट हो गया है।`,
        route: '/tables',
      };
    }

    case 'toggle_table_pin': {
      await ipc(window.electronAPI.tables.togglePin(p.tableId));
      return {
        titleEn: `${p.tableName} ${p.nextPin ? 'Pinned' : 'Unpinned'}`,
        titleHi: `${p.tableName} ${p.nextPin ? 'पिन' : 'अनपिन'} हुआ`,
        bodyEn: `Updated pin status for **${p.tableName}**.`,
        bodyHi: `**${p.tableName}** का पिन स्टेटस अपडेट हो गया है।`,
        route: '/tables',
      };
    }

    case 'set_table_status': {
      await ipc(window.electronAPI.tables.updateStatus(p.tableId, p.targetStatus));
      return {
        titleEn: `${p.tableName} → ${String(p.targetStatus).toUpperCase()}`,
        titleHi: `${p.tableName} → ${String(p.targetStatus).toUpperCase()}`,
        bodyEn: `Marked **${p.tableName}** as **${p.targetStatus}**.`,
        bodyHi: `**${p.tableName}** को **${p.targetStatus}** सेट कर दिया गया है।`,
        route: '/tables',
      };
    }

    case 'create_category': {
      await ipc(window.electronAPI.menu.createCategory({ name: p.name }));
      return {
        titleEn: `Category "${p.name}" Created`,
        titleHi: `कैटेगरी "${p.name}" बन गई`,
        bodyEn: `Added menu category **${p.name}**.`,
        bodyHi: `मेनू में कैटेगरी **${p.name}** बना दी गई है।`,
        route: '/menu',
      };
    }

    case 'rename_category': {
      await ipc(window.electronAPI.menu.updateCategory(p.categoryId, { name: p.newName }));
      return {
        titleEn: `Category Renamed to "${p.newName}"`,
        titleHi: `कैटेगरी का नया नाम "${p.newName}"`,
        bodyEn: `Renamed **${p.oldName}** to **${p.newName}**.`,
        bodyHi: `**${p.oldName}** का नाम **${p.newName}** कर दिया गया है।`,
        route: '/menu',
      };
    }

    case 'create_menu_item': {
      await ipc(window.electronAPI.menu.createItem({
        name: p.name,
        categoryId: p.categoryId,
        basePrice: p.basePrice,
        taxRate: 5,
        isVeg: p.isVeg,
        isAvailable: true,
      }));
      return {
        titleEn: `Added "${p.name}" to Menu`,
        titleHi: `मेनू में "${p.name}" जोड़ा गया`,
        bodyEn: `Created **${p.name}** (${formatCurrency(p.basePrice)}) under **${p.categoryName}**.`,
        bodyHi: `**${p.categoryName}** में **${p.name}** (${formatCurrency(p.basePrice)}) जोड़ दिया गया है।`,
        route: '/menu',
      };
    }

    case 'toggle_favorite': {
      if (p.add) await ipc(window.electronAPI.favorites.add(p.menuItemId));
      else await ipc(window.electronAPI.favorites.remove(p.menuItemId));
      return {
        titleEn: `${p.name} ${p.add ? 'Added to' : 'Removed from'} Favorites`,
        titleHi: `${p.name} Favorites ${p.add ? 'में जुड़ा' : 'से हटाया गया'}`,
        bodyEn: `Updated **Favorites** for **${p.name}**.`,
        bodyHi: `**${p.name}** को **Favorites** से अपडेट कर दिया गया है।`,
        route: '/billing',
      };
    }

    case 'toggle_dish_availability': {
      await ipc(window.electronAPI.menu.updateItem(p.itemId, { isAvailable: p.targetAvailable }));
      return {
        titleEn: `${p.name} → ${p.targetAvailable ? 'In Stock' : 'Out of Stock'}`,
        titleHi: `${p.name} → ${p.targetAvailable ? 'उपलब्ध' : 'Out of Stock'}`,
        bodyEn: `Updated **${p.name}** availability to **${p.targetAvailable ? 'Available' : 'Out of Stock'}**.`,
        bodyHi: `**${p.name}** को **${p.targetAvailable ? 'उपलब्ध' : 'Out of Stock'}** कर दिया गया है।`,
        route: '/menu',
      };
    }

    case 'update_dish_price': {
      await ipc(window.electronAPI.menu.updateItem(p.itemId, { basePrice: p.newPrice }));
      return {
        titleEn: `Updated Price of ${p.name}`,
        titleHi: `${p.name} की कीमत अपडेट हुई`,
        bodyEn: `Changed **${p.name}** from ${formatCurrency(p.oldPrice)} to **${formatCurrency(p.newPrice)}**.`,
        bodyHi: `**${p.name}** की कीमत **${formatCurrency(p.newPrice)}** कर दी गई है।`,
        route: '/menu',
      };
    }

    case 'update_dish_tax': {
      await ipc(window.electronAPI.menu.updateItem(p.itemId, { taxRate: p.taxRate }));
      return {
        titleEn: `Updated Tax on ${p.name}`,
        titleHi: `${p.name} की टैक्स दर बदली`,
        bodyEn: `Set GST rate on **${p.name}** to **${p.taxRate}%**.`,
        bodyHi: `**${p.name}** पर GST दर **${p.taxRate}%** सेट हो गई है।`,
        route: '/menu',
      };
    }

    case 'update_dish_station': {
      await ipc(window.electronAPI.menu.updateItem(p.itemId, { station: p.station }));
      return {
        titleEn: `Moved ${p.name} to ${p.station}`,
        titleHi: `${p.name} अब ${p.station} में`,
        bodyEn: `Routed **${p.name}** KOTs to **${p.station}**.`,
        bodyHi: `**${p.name}** का KOT अब **${p.station}** स्टेशन पर जाएगा।`,
        route: '/menu',
      };
    }

    case 'restock_dish_qty': {
      await ipc(window.electronAPI.menu.updateItem(p.itemId, { stockQuantity: p.newQty, isAvailable: p.newQty > 0 }));
      return {
        titleEn: `Restocked ${p.name}`,
        titleHi: `${p.name} रीस्टॉक हुआ`,
        bodyEn: `Updated **${p.name}** stock quantity to **${p.newQty}**.`,
        bodyHi: `**${p.name}** का स्टॉक **${p.newQty}** सेट हो गया है।`,
        route: '/menu',
      };
    }

    case 'toggle_dish_pin': {
      await ipc(window.electronAPI.menu.togglePin(p.itemId));
      return {
        titleEn: `${p.name} ${p.nextPin ? 'Pinned' : 'Unpinned'}`,
        titleHi: `${p.name} ${p.nextPin ? 'पिन' : 'अनपिन'} हुआ`,
        bodyEn: `Updated pin status for **${p.name}**.`,
        bodyHi: `**${p.name}** का पिन स्टेटस अपडेट हो गया है।`,
        route: '/menu',
      };
    }

    case 'adjust_inventory_stock': {
      await ipc(window.electronAPI.inventory.adjustStock(p.itemId, {
        quantity: p.quantity,
        type: p.type,
        notes: 'Adjusted via Molecule Assistant',
      }));
      return {
        titleEn: `Updated ${p.name} Stock`,
        titleHi: `${p.name} का स्टॉक अपडेट हुआ`,
        bodyEn: `Recorded \`${p.quantity > 0 ? `+${p.quantity}` : p.quantity} ${p.unit}\` (${p.type}) for **${p.name}**.`,
        bodyHi: `**${p.name}** के लिए \`${p.quantity > 0 ? `+${p.quantity}` : p.quantity} ${p.unit}\` दर्ज किया गया है।`,
        route: '/inventory',
      };
    }

    case 'create_supplier': {
      await ipc(window.electronAPI.suppliers.create({ name: p.name, phone: p.phone || '' }));
      return {
        titleEn: `Added Supplier "${p.name}"`,
        titleHi: `सप्लायर "${p.name}" जोड़ा गया`,
        bodyEn: `Saved supplier **${p.name}** to **Inventory → Suppliers**.`,
        bodyHi: `सप्लायर **${p.name}** को सेव कर दिया गया है।`,
        route: '/inventory',
      };
    }

    case 'receive_purchase_order': {
      await ipc(window.electronAPI.purchaseOrders.receive(p.poId, {}));
      return {
        titleEn: `Received PO ${p.poNumber}`,
        titleHi: `PO ${p.poNumber} रिसीव हुआ`,
        bodyEn: `PO **${p.poNumber}** marked **Received** and stock quantities updated.`,
        bodyHi: `PO **${p.poNumber}** रिसीव हो गया है और स्टॉक जुड़ गया है।`,
        route: '/inventory',
      };
    }

    case 'create_customer': {
      await ipc(window.electronAPI.customers.create({ name: p.name, phone: p.phone }));
      return {
        titleEn: `Customer "${p.name}" Added`,
        titleHi: `ग्राहक "${p.name}" जोड़ा गया`,
        bodyEn: `Created customer **${p.name}** (\`${p.phone}\`).`,
        bodyHi: `ग्राहक **${p.name}** (\`${p.phone}\`) जोड़ दिया गया है।`,
        route: '/customers',
      };
    }

    case 'add_customer_points': {
      await ipc(window.electronAPI.customers.addLoyalty(p.customerId, p.points));
      const isDebit = Number(p.points) < 0;
      const absPts = Math.abs(Number(p.points));
      return {
        titleEn: `${isDebit ? 'Deducted' : 'Added'} ${absPts} Coins ${isDebit ? 'from' : 'to'} ${p.name}`,
        titleHi: `${p.name} ${isDebit ? 'से' : 'को'} ${absPts} कॉइन्स ${isDebit ? 'कटे' : 'मिले'}`,
        bodyEn: `${isDebit ? 'Deducted' : 'Credited'} **${absPts} loyalty coins** ${isDebit ? 'from' : 'to'} **${p.name}**.`,
        bodyHi: `**${p.name}** के खाते ${isDebit ? 'से' : 'में'} **${absPts} कॉइन्स** ${isDebit ? 'काटे' : 'जोड़ दिए'} गए हैं।`,
        route: '/customers',
      };
    }

    case 'staff_clock_in': {
      await ipc(window.electronAPI.staff.clockIn(p.staffId));
      return {
        titleEn: `${p.staffName} Clocked In`,
        titleHi: `${p.staffName} Clock In हो गए`,
        bodyEn: `Recorded **Clock In** for **${p.staffName}**.`,
        bodyHi: `**${p.staffName}** की **Clock In** दर्ज हो गई है।`,
        route: '/staff',
      };
    }

    case 'staff_clock_out': {
      await ipc(window.electronAPI.staff.clockOut(p.staffId));
      return {
        titleEn: `${p.staffName} Clocked Out`,
        titleHi: `${p.staffName} Clock Out हो गए`,
        bodyEn: `Recorded **Clock Out** for **${p.staffName}**.`,
        bodyHi: `**${p.staffName}** की **Clock Out** दर्ज हो गई है।`,
        route: '/staff',
      };
    }

    case 'clock_all_staff': {
      const list = await ipc<any[]>(window.electronAPI.staff.getAll());
      const active = list.filter((s) => s.isActive);
      let count = 0;
      for (const s of active) {
        try {
          if (p.clockIn) await ipc(window.electronAPI.staff.clockIn(s.id));
          else await ipc(window.electronAPI.staff.clockOut(s.id));
          count += 1;
        } catch {
          /* skip already clocked in/out */
        }
      }
      return {
        titleEn: `${p.clockIn ? 'Clocked In' : 'Clocked Out'} ${count} Staff`,
        titleHi: `${count} स्टाफ ${p.clockIn ? 'Clock In' : 'Clock Out'} हुए`,
        bodyEn: `Updated attendance for **${count} staff member(s)**.`,
        bodyHi: `**${count} स्टाफ सदस्यों** की उपस्थिति दर्ज हो गई है।`,
        route: '/staff',
      };
    }

    case 'toggle_staff_active': {
      await ipc(window.electronAPI.staff.update(p.staffId, { isActive: p.nextActive }));
      return {
        titleEn: `${p.staffName} → ${p.nextActive ? 'Active' : 'Inactive'}`,
        titleHi: `${p.staffName} → ${p.nextActive ? 'सक्रिय' : 'निष्क्रिय'}`,
        bodyEn: `Updated **${p.staffName}** to **${p.nextActive ? 'Active' : 'Inactive'}**.`,
        bodyHi: `**${p.staffName}** को **${p.nextActive ? 'सक्रिय' : 'निष्क्रिय'}** कर दिया गया है।`,
        route: '/staff',
      };
    }

    case 'logout_user': {
      useAuthStore.getState().logout();
      return {
        titleEn: 'Signed Out',
        titleHi: 'लॉगआउट पूरा हुआ',
        bodyEn: 'Signed out safely to the PIN login screen.',
        bodyHi: 'सुरक्षित रूप से लॉगआउट हो गया है।',
      };
    }

    case 'toggle_offer_active': {
      await ipc(window.electronAPI.offers.update(p.offerId, { isActive: p.nextActive }));
      return {
        titleEn: `Offer "${p.offerName}" ${p.nextActive ? 'Enabled' : 'Paused'}`,
        titleHi: `ऑफर "${p.offerName}" ${p.nextActive ? 'चालू' : 'बंद'} हुआ`,
        bodyEn: `Offer **${p.offerName}** is now **${p.nextActive ? 'Active' : 'Inactive'}**.`,
        bodyHi: `ऑफर **${p.offerName}** अब **${p.nextActive ? 'चालू' : 'बंद'}** है।`,
        route: '/settings?section=offers',
      };
    }

    case 'create_offer': {
      await ipc(window.electronAPI.offers.create({
        name: p.name,
        type: p.type,
        value: p.value,
        minOrderAmount: p.minOrderAmount || 0,
        maxDiscount: null,
        isActive: true,
      }));
      return {
        titleEn: `Offer "${p.name}" Created`,
        titleHi: `ऑफर "${p.name}" बन गया`,
        bodyEn: `Created active offer **${p.name}**.`,
        bodyHi: `नया ऑफर **${p.name}** चालू कर दिया गया है।`,
        route: '/settings?section=offers',
      };
    }

    case 'set_setting_value': {
      await ipc(window.electronAPI.settings.set(p.key, p.value, p.category || 'general'));
      if (p.alsoKey) {
        await ipc(window.electronAPI.settings.set(p.alsoKey, p.value, p.category || 'general'));
      }
      if (p.storageKey) {
        try {
          localStorage.setItem(p.storageKey, p.value);
        } catch {
          /* ignore */
        }
      }
      const valDisplayEn = p.rawValueMode ? String(p.value) : (p.nextBool ? 'ON' : 'OFF');
      const valDisplayHi = p.rawValueMode ? String(p.value) : (p.nextBool ? 'चालू' : 'बंद');
      return {
        titleEn: `${p.labelEn} → ${valDisplayEn}`,
        titleHi: `${p.labelHi} → ${valDisplayHi}`,
        bodyEn: `Saved setting **${p.labelEn}** = **${valDisplayEn}**.`,
        bodyHi: `सेटिंग **${p.labelHi}** अब **${valDisplayHi}** सेव है।`,
        route: '/settings',
      };
    }

    case 'update_restaurant_field': {
      await ipc(window.electronAPI.settings.updateRestaurant({ [p.field]: p.value }));
      return {
        titleEn: `Updated Restaurant ${String(p.field).toUpperCase()}`,
        titleHi: `रेस्टोरेंट ${String(p.field).toUpperCase()} अपडेट हुआ`,
        bodyEn: `Saved \`${p.field}\` = **${p.value}**.`,
        bodyHi: `\`${p.field}\` को **${p.value}** के रूप में सेव कर दिया गया है।`,
        route: '/settings',
      };
    }

    case 'change_language': {
      try {
        localStorage.setItem('app_language', p.code);
      } catch {
        /* ignore */
      }
      await i18n.changeLanguage(p.code);
      return {
        titleEn: `Language Changed (${p.label})`,
        titleHi: `भाषा बदली गई (${p.label})`,
        bodyEn: `POS interface switched to **${p.label}**.`,
        bodyHi: `POS की भाषा **${p.label}** में बदल दी गई है।`,
        route: '/settings',
      };
    }

    case 'change_country': {
      useCountryStore.getState().setCountryId(p.countryId);
      return {
        titleEn: `Region Switched to ${p.nameEn}`,
        titleHi: `क्षेत्र ${p.nameEn} सेट हुआ`,
        bodyEn: `Updated region to **${p.nameEn}** (Display Currency: **${p.currency}**).`,
        bodyHi: `क्षेत्र **${p.nameEn}** (मुद्रा: **${p.currency}**) सेट कर दिया गया है।`,
        route: '/settings',
      };
    }

    case 'day_session_open': {
      const user = useAuthStore.getState().currentUser;
      const session = await ipc<any>(window.electronAPI.daySession.open({
        openingCash: p.openingCash,
        openedBy: user?.id ?? 1,
        notes: 'Opened via Molecule Assistant',
      }));
      useDaySessionStore.getState().setSession(session);
      return {
        titleEn: 'Day Session Opened',
        titleHi: 'डे सेशन खुल गया',
        bodyEn: `Started today's register with opening cash **${formatCurrency(p.openingCash)}**.`,
        bodyHi: `**${formatCurrency(p.openingCash)}** ओपनिंग कैश के साथ डे सेशन शुरू हो गया है।`,
        route: '/billing',
      };
    }

    case 'day_session_close': {
      const user = useAuthStore.getState().currentUser;
      await ipc<any>(window.electronAPI.daySession.close({
        closingCash: p.closingCash,
        closedBy: user?.id ?? 1,
        notes: 'Closed via Molecule Assistant',
      }));
      useDaySessionStore.getState().setSession(null);
      return {
        titleEn: 'Day Session Closed',
        titleHi: 'डे सेशन बंद हो गया',
        bodyEn: `Day closed with closing cash **${formatCurrency(p.closingCash)}** (Expected: ${formatCurrency(p.expectedCash)}).`,
        bodyHi: `**${formatCurrency(p.closingCash)}** क्लोजिंग कैश पर दिन बंद हो गया है।`,
        route: '/billing',
      };
    }

    case 'backup_local': {
      const res = await ipc<{ savedTo?: string; path?: string }>(window.electronAPI.backup.create());
      const loc = res?.savedTo || res?.path;
      return {
        titleEn: 'Local Backup Complete',
        titleHi: 'लोकल बैकअप पूरा हुआ',
        bodyEn: `Saved backup file${loc ? ` at \`${loc}\`` : ' successfully'}.`,
        bodyHi: `डेटाबेस बैकअप सफलतापूर्वक सेव हो गया है।`,
        route: '/settings?section=backup',
      };
    }

    case 'backup_cloud': {
      await ipc(window.electronAPI.backup.cloudBackup());
      return {
        titleEn: 'Cloud Backup Complete',
        titleHi: 'क्लाउड बैकअप पूरा हुआ',
        bodyEn: 'Database snapshot uploaded to your cloud backup folder.',
        bodyHi: 'डेटाबेस बैकअप क्लाउड पर सफलतापूर्वक अपलोड हो गया है।',
        route: '/settings?section=backup',
      };
    }

    case 'cloud_sync': {
      const res = await ipc<{ lastSyncAt?: string; connected?: boolean }>(window.electronAPI.cloud.syncNow());
      return {
        titleEn: 'Cloud Sync Finished',
        titleHi: 'क्लाउड सिंक पूरा हुआ',
        bodyEn: `Cloud sync completed${res?.lastSyncAt ? ` (Last synced: \`${res.lastSyncAt}\`)` : '.'}`,
        bodyHi: `क्लाउड सिंक सफलतापूर्वक पूरा हो गया है।`,
        route: '/settings?section=cloud',
      };
    }

    case 'cloud_disconnect': {
      await ipc(window.electronAPI.cloud.disconnect());
      return {
        titleEn: 'Cloud Disconnected',
        titleHi: 'क्लाउड डिस्कनेक्ट हुआ',
        bodyEn: 'Cloud account has been unlinked from this POS terminal.',
        bodyHi: 'इस POS से क्लाउड अकाउंट डिस्कनेक्ट कर दिया गया है।',
        route: '/settings',
      };
    }

    case 'qr_publish': {
      await ipc(window.electronAPI.qrMenu.publishToCloud());
      return {
        titleEn: 'QR Menu Published',
        titleHi: 'QR मेनू पब्लिश हो गया',
        bodyEn: 'Updated digital menu items & prices on your QR menu link.',
        bodyHi: 'आपका QR डिजिटल मेनू ताज़ा कीमतों के साथ अपडेट हो गया है।',
        route: '/settings',
      };
    }

    case 'qr_set_enabled': {
      await ipc(window.electronAPI.qrMenu.setEnabled(p.enabled));
      return {
        titleEn: `QR Menu ${p.enabled ? 'Enabled' : 'Disabled'}`,
        titleHi: `QR मेनू ${p.enabled ? 'चालू' : 'बंद'} हुआ`,
        bodyEn: `QR Digital Menu is now **${p.enabled ? 'Enabled' : 'Disabled'}**.`,
        bodyHi: `QR डिजिटल मेनू अब **${p.enabled ? 'चालू' : 'बंद'}** है।`,
        route: '/settings',
      };
    }

    case 'toggle_network_access': {
      if (p.target === 'waiter') await ipc(window.electronAPI.waiterNetwork.setEnabled(p.enable));
      else await ipc(window.electronAPI.kitchenNetwork.setEnabled(p.enable));
      return {
        titleEn: `${p.target === 'waiter' ? 'Waiter' : 'Kitchen'} LAN ${p.enable ? 'Enabled' : 'Disabled'}`,
        titleHi: `${p.target === 'waiter' ? 'वेटर' : 'किचन'} LAN ${p.enable ? 'चालू' : 'बंद'}`,
        bodyEn: `LAN access is now **${p.enable ? 'Enabled' : 'Disabled'}**.`,
        bodyHi: `LAN नेटवर्क अब **${p.enable ? 'चालू' : 'बंद'}** है।`,
        route: '/settings',
      };
    }

    case 'set_network_port': {
      await ipc(window.electronAPI.kitchenNetwork.setPort(p.port));
      return {
        titleEn: `Kitchen Port Set to ${p.port}`,
        titleHi: `किचन पोर्ट ${p.port} पर सेट`,
        bodyEn: `Kitchen LAN server port updated to \`${p.port}\`.`,
        bodyHi: `किचन LAN पोर्ट बदलकर \`${p.port}\` कर दिया गया है।`,
        route: '/settings',
      };
    }

    case 'regenerate_network_token': {
      if (p.target === 'waiter') await ipc(window.electronAPI.waiterNetwork.regenerateToken());
      else await ipc(window.electronAPI.kitchenNetwork.regenerateToken());
      return {
        titleEn: `${p.target === 'waiter' ? 'Waiter' : 'Kitchen'} Token Regenerated`,
        titleHi: `${p.target === 'waiter' ? 'वेटर' : 'किचन'} टोकन बदल गया`,
        bodyEn: `Generated a new security token in **Settings → LAN**.`,
        bodyHi: `**Settings** में नया LAN सुरक्षा टोकन बन गया है।`,
        route: '/settings',
      };
    }

    case 'set_auto_update': {
      await window.electronAPI.updater.setAutoUpdate(p.enabled);
      return {
        titleEn: `Auto-Update ${p.enabled ? 'Enabled' : 'Disabled'}`,
        titleHi: `ऑटो-अपडेट ${p.enabled ? 'चालू' : 'बंद'}`,
        bodyEn: `POS automatic update checks set to **${p.enabled ? 'ON' : 'OFF'}**.`,
        bodyHi: `ऑटो-अपडेट अब **${p.enabled ? 'चालू' : 'बंद'}** है।`,
        route: '/settings',
      };
    }

    case 'download_update': {
      await ipc(window.electronAPI.updater.downloadUpdate());
      return {
        titleEn: 'Downloading Update',
        titleHi: 'अपडेट डाउनलोड शुरू',
        bodyEn: 'Downloading the POS update in the background. Check **Settings → About & Updates** to restart once ready.',
        bodyHi: 'बैकग्राउंड में अपडेट डाउनलोड हो रहा है। पूरा होने पर **Settings** से रीस्टार्ट करें।',
        route: '/settings?section=system_update',
      };
    }

    default: {
      const extDone = await executeExtendedAction(action);
      if (extDone) return extDone;
      throw new Error(`Unsupported agent action: ${action.kind}`);
    }
  }
}
