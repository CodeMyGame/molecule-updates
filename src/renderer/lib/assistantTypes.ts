import { ipc } from './ipc';
import { useAuthStore } from '../stores/auth.store';

export type AgentActionKind =
  // Menu & Favorites
  | 'toggle_dish_availability'
  | 'update_dish_price'
  | 'restock_dish_qty'
  | 'update_dish_tax'
  | 'update_dish_station'
  | 'toggle_dish_pin'
  | 'rename_dish'
  | 'toggle_dish_veg'
  | 'create_category'
  | 'rename_category'
  | 'create_menu_item'
  | 'create_variation'
  | 'create_addon_group'
  | 'create_addon'
  | 'link_addon_group'
  | 'create_combo'
  | 'toggle_combo_active'
  | 'update_variation'
  | 'delete_variation'
  | 'update_addon_group'
  | 'delete_addon_group'
  | 'update_addon'
  | 'delete_addon'
  | 'delete_combo'
  | 'toggle_favorite'
  // Billing & Cart
  | 'clear_cart'
  | 'clear_cart_discount'
  | 'apply_cart_discount'
  | 'set_parcel_name'
  | 'attach_customer'
  | 'add_items_to_table_order'
  | 'remove_order_item'
  | 'pay_order'
  | 'split_table_bill'
  | 'print_bill_receipt'
  | 'hold_current_order'
  | 'unhold_current_order'
  | 'send_current_kot'
  | 'cancel_current_order'
  // Tables & Floors
  | 'toggle_table_pin'
  | 'set_table_status'
  | 'clean_dirty_tables'
  | 'create_floor'
  | 'rename_floor'
  | 'delete_empty_floor'
  | 'create_table'
  | 'update_table'
  | 'delete_empty_table'
  | 'reset_table_order'
  | 'transfer_table_order'
  | 'merge_table_orders'
  // Kitchen & Printers
  | 'update_kot_status'
  | 'mark_all_ready_served'
  | 'reprint_table_kot'
  | 'reprint_kot_by_id'
  | 'test_print'
  // Inventory, Recipes, Suppliers & POs
  | 'adjust_inventory_stock'
  | 'create_inventory_item'
  | 'update_inventory_item'
  | 'create_supplier'
  | 'update_supplier'
  | 'receive_purchase_order'
  | 'cancel_purchase_order'
  | 'create_purchase_order'
  | 'add_recipe_ingredient'
  | 'update_recipe_ingredient'
  | 'remove_recipe_ingredient'
  // Customers
  | 'create_customer'
  | 'update_customer'
  | 'add_customer_points'
  // Staff & Auth
  | 'create_staff'
  | 'update_staff_role'
  | 'delete_staff'
  | 'staff_clock_in'
  | 'staff_clock_out'
  | 'clock_all_staff'
  | 'toggle_staff_active'
  | 'logout_user'
  // Offers
  | 'toggle_offer_active'
  | 'create_offer'
  | 'delete_offer'
  // Settings & Locale
  | 'set_setting_value'
  | 'update_restaurant_field'
  | 'change_language'
  | 'change_country'
  // Day Session, WhatsApp, QR & System
  | 'day_session_open'
  | 'day_session_close'
  | 'backup_local'
  | 'backup_cloud'
  | 'cloud_sync'
  | 'cloud_disconnect'
  | 'qr_publish'
  | 'qr_set_enabled'
  | 'qr_save_setting'
  | 'qr_export_menu'
  | 'whatsapp_init'
  | 'whatsapp_disconnect'
  | 'whatsapp_send_bill'
  | 'toggle_network_access'
  | 'toggle_kitchen_server'
  | 'set_network_port'
  | 'regenerate_network_token'
  | 'set_auto_update'
  | 'download_update';

export interface AgentActionSpec {
  id: string;
  kind: AgentActionKind;
  labelEn: string;
  labelHi: string;
  payload: Record<string, any>;
}

export interface AgentResult {
  handled: boolean;
  titleEn?: string;
  titleHi?: string;
  bodyEn?: string;
  bodyHi?: string;
  route?: string;
  moduleEn?: string;
  moduleHi?: string;
  navigateImmediate?: string;
  triggerTour?: boolean;
  pendingAction?: AgentActionSpec;
}

export interface DateRangeResult {
  startDate: string;
  endDate: string;
  labelEn: string;
  labelHi: string;
}

export function formatYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayYMD(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return formatYMD(d);
}

function subtractMonthsYMD(months: number): string {
  const now = new Date();
  const targetMonthIndex = now.getMonth() - months;
  const target = new Date(now.getFullYear(), targetMonthIndex, 1);
  const maxDayInMonth = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(now.getDate(), maxDayInMonth));
  return formatYMD(target);
}

const WORD_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, che: 6,
  saat: 7, aath: 8, nau: 9, das: 10,
};

const MONTH_NAMES: Record<string, { idx: number; en: string; hi: string }> = {
  january: { idx: 0, en: 'January', hi: 'जनवरी' },
  jan: { idx: 0, en: 'January', hi: 'जनवरी' },
  february: { idx: 1, en: 'February', hi: 'फ़रवरी' },
  feb: { idx: 1, en: 'February', hi: 'फ़रवरी' },
  march: { idx: 2, en: 'March', hi: 'मार्च' },
  mar: { idx: 2, en: 'March', hi: 'मार्च' },
  april: { idx: 3, en: 'April', hi: 'अप्रैल' },
  apr: { idx: 3, en: 'April', hi: 'अप्रैल' },
  may: { idx: 4, en: 'May', hi: 'मई' },
  june: { idx: 5, en: 'June', hi: 'जून' },
  jun: { idx: 5, en: 'June', hi: 'जून' },
  july: { idx: 6, en: 'July', hi: 'जुलाई' },
  jul: { idx: 6, en: 'July', hi: 'जुलाई' },
  august: { idx: 7, en: 'August', hi: 'अगस्त' },
  aug: { idx: 7, en: 'August', hi: 'अगस्त' },
  september: { idx: 8, en: 'September', hi: 'सितंबर' },
  sep: { idx: 8, en: 'September', hi: 'सितंबर' },
  sept: { idx: 8, en: 'September', hi: 'सितंबर' },
  october: { idx: 9, en: 'October', hi: 'अक्टूबर' },
  oct: { idx: 9, en: 'October', hi: 'अक्टूबर' },
  november: { idx: 10, en: 'November', hi: 'नवंबर' },
  nov: { idx: 10, en: 'November', hi: 'नवंबर' },
  december: { idx: 11, en: 'December', hi: 'दिसंबर' },
  dec: { idx: 11, en: 'December', hi: 'दिसंबर' },
};

function parseCountToken(raw: string): number {
  const num = parseInt(raw, 10);
  if (Number.isFinite(num) && num > 0) return num;
  return WORD_NUMBERS[raw] ?? 1;
}

export function extractDateRange(rawQ: string): DateRangeResult {
  const q = rawQ.toLowerCase();
  const today = todayYMD(0);
  const now = new Date();

  const relMatch = q.match(
    /\b(?:(?:last|past|previous|prev|pichle|pichli)\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ek|do|teen|char|paanch|panch|che|saat|aath|nau|das)\s*(days?|din|weeks?|hafte|hafta|months?|mahine|mahina|years?|saal)\b/
  );
  if (relMatch) {
    const count = Math.min(365, parseCountToken(relMatch[1]));
    const unit = relMatch[2];
    if (/^(day|days|din)$/.test(unit)) {
      return {
        startDate: todayYMD(-(count - 1)),
        endDate: today,
        labelEn: `Last ${count} Day${count > 1 ? 's' : ''}`,
        labelHi: `पिछले ${count} दिन`,
      };
    }
    if (/^(week|weeks|hafte|hafta)$/.test(unit)) {
      return {
        startDate: todayYMD(-(count * 7 - 1)),
        endDate: today,
        labelEn: `Last ${count} Week${count > 1 ? 's' : ''}`,
        labelHi: `पिछले ${count} हफ्ते`,
      };
    }
    if (/^(month|months|mahine|mahina)$/.test(unit)) {
      return {
        startDate: subtractMonthsYMD(count),
        endDate: today,
        labelEn: `Last ${count} Month${count > 1 ? 's' : ''}`,
        labelHi: `पिछले ${count} महीने`,
      };
    }
    if (/^(year|years|saal)$/.test(unit)) {
      return {
        startDate: subtractMonthsYMD(count * 12),
        endDate: today,
        labelEn: `Last ${count} Year${count > 1 ? 's' : ''}`,
        labelHi: `पिछले ${count} साल`,
      };
    }
  }

  if (/\b(day before yesterday|parso)\b/.test(q)) {
    const dbYest = todayYMD(-2);
    return { startDate: dbYest, endDate: dbYest, labelEn: 'Day Before Yesterday', labelHi: 'परसों' };
  }
  if (/\b(yesterday|kal)\b/.test(q)) {
    const yest = todayYMD(-1);
    return { startDate: yest, endDate: yest, labelEn: 'Yesterday', labelHi: 'कल' };
  }
  if (/\b(last week|previous week|pichla hafta|pichle hafte)\b/.test(q)) {
    const dayOfWeek = now.getDay();
    const endLastWeek = new Date(now);
    endLastWeek.setDate(now.getDate() - dayOfWeek - 1);
    const startLastWeek = new Date(endLastWeek);
    startLastWeek.setDate(endLastWeek.getDate() - 6);
    return {
      startDate: formatYMD(startLastWeek),
      endDate: formatYMD(endLastWeek),
      labelEn: 'Last Week',
      labelHi: 'पिछला हफ्ता',
    };
  }
  if (/\b(last month|previous month|pichla mahina|pichle mahine)\b/.test(q)) {
    const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endPrev = new Date(now.getFullYear(), now.getMonth(), 0);
    return {
      startDate: formatYMD(startPrev),
      endDate: formatYMD(endPrev),
      labelEn: 'Last Month',
      labelHi: 'पिछला महीना',
    };
  }
  if (/\b(this week|weekly|is hafte|hafta)\b/.test(q)) {
    const dayOfWeek = now.getDay();
    const startWeek = new Date(now);
    startWeek.setDate(now.getDate() - dayOfWeek);
    return {
      startDate: formatYMD(startWeek),
      endDate: today,
      labelEn: 'This Week',
      labelHi: 'इस हफ्ते',
    };
  }
  if (/\b(this month|monthly|is mahine|mahina)\b/.test(q)) {
    const first = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    return { startDate: first, endDate: today, labelEn: 'This Month', labelHi: 'इस महीने' };
  }
  if (/\b(last year|previous year|pichla saal|pichle saal)\b/.test(q)) {
    const y = now.getFullYear() - 1;
    return { startDate: `${y}-01-01`, endDate: `${y}-12-31`, labelEn: `${y}`, labelHi: `${y}` };
  }
  if (/\b(this year|yearly|is saal)\b/.test(q)) {
    return { startDate: `${now.getFullYear()}-01-01`, endDate: today, labelEn: 'This Year', labelHi: 'इस साल' };
  }
  if (/\b(all time|overall|ab tak|lifetime)\b/.test(q)) {
    return { startDate: '2000-01-01', endDate: today, labelEn: 'All Time', labelHi: 'अब तक का कुल' };
  }

  const tokens = q.split(/\s+/);
  for (const tok of tokens) {
    const mInfo = MONTH_NAMES[tok];
    if (mInfo) {
      const yearMatch = q.match(/\b(20\d{2})\b/);
      let yr = yearMatch ? parseInt(yearMatch[1], 10) : now.getFullYear();
      if (!yearMatch && mInfo.idx > now.getMonth()) {
        yr -= 1;
      }
      const startM = new Date(yr, mInfo.idx, 1);
      const endM = new Date(yr, mInfo.idx + 1, 0);
      return {
        startDate: formatYMD(startM),
        endDate: formatYMD(endM),
        labelEn: `${mInfo.en} ${yr}`,
        labelHi: `${mInfo.hi} ${yr}`,
      };
    }
  }

  return { startDate: today, endDate: today, labelEn: 'Today', labelHi: 'आज' };
}

export function isHowToQuestion(q: string): boolean {
  if (/\b(how many|how much|kitna|kitne|kitni)\b/.test(q)) return false;
  if (/\b(how to|how do i|how can i|how does|steps to|guide|tutorial|kaise|tarika|sikhao)\b/.test(q)) {
    return true;
  }
  return false;
}

let cachedRoles: any[] | null = null;

export async function getUserPermissions(): Promise<{ isAdmin: boolean; perms: Set<string> }> {
  const user = useAuthStore.getState().currentUser;
  if (!user) return { isAdmin: false, perms: new Set() };
  if (user.roleId === 1 || user.role.toLowerCase() === 'admin') {
    return { isAdmin: true, perms: new Set(['*']) };
  }
  try {
    if (!cachedRoles && window.electronAPI?.settings?.getRoles) {
      cachedRoles = await ipc<any[]>(window.electronAPI.settings.getRoles());
    }
    const roleObj = cachedRoles?.find((r) => r.id === user.roleId);
    const rawPerms = roleObj?.permissions;
    const list: string[] = Array.isArray(rawPerms)
      ? rawPerms
      : typeof rawPerms === 'string'
        ? JSON.parse(rawPerms)
        : [];
    return { isAdmin: false, perms: new Set(list) };
  } catch {
    return { isAdmin: false, perms: new Set() };
  }
}

const PERM_ALIASES: Record<string, string[]> = {
  view_reports: ['view_reports', 'reports.view'],
  edit_menu: ['edit_menu', 'menu.update', 'menu.create', 'menu.edit'],
  view_menu: ['view_menu', 'menu.view'],
  manage_inventory: ['manage_inventory', 'inventory.update', 'inventory.create', 'inventory.edit'],
  view_inventory: ['view_inventory', 'inventory.view'],
  manage_tables: ['manage_tables', 'tables.update', 'tables.create'],
  view_customers: ['view_customers', 'customers.view'],
  manage_customers: ['manage_customers', 'customers.update', 'customers.create'],
  apply_discount: ['apply_discount', 'orders.discount', 'orders.update'],
  cancel_order: ['cancel_order', 'orders.cancel', 'orders.update'],
  accept_payment: ['accept_payment', 'payments.create'],
  manage_staff: ['manage_staff', 'staff.update', 'staff.create'],
  view_staff: ['view_staff', 'staff.view'],
  manage_offers: ['manage_offers', 'offers.update', 'menu.update'],
  manage_day_session: ['manage_day_session', 'day_session.open', 'day_session.close'],
  open_close_day: ['open_close_day', 'day_session.open', 'day_session.close'],
  manage_settings: ['manage_settings', 'settings.update'],
  export_data: ['export_data', 'reports.view', 'orders.export'],
};

export async function hasPerm(perm: string): Promise<boolean> {
  const { isAdmin, perms } = await getUserPermissions();
  if (isAdmin || perms.has('*')) return true;
  const candidates = PERM_ALIASES[perm] ?? [perm];
  return candidates.some((c) => {
    if (perms.has(c)) return true;
    const mod = c.split('.')[0];
    return Boolean(mod && perms.has(`${mod}.*`));
  });
}

export function deniedResult(permLabelEn: string, permLabelHi: string): AgentResult {
  return {
    handled: true,
    moduleEn: 'Access Restricted',
    moduleHi: 'अनुमति सीमित',
    titleEn: 'Permission Required',
    titleHi: 'अनुमति आवश्यक है',
    bodyEn: `Your current role does not have **${permLabelEn}** permission. Please ask an Admin or Manager to check this or grant permission under **Staff → Roles & Permissions**.`,
    bodyHi: `आपके वर्तमान रोल के पास **${permLabelHi}** की अनुमति नहीं है। कृपया Admin या Manager से पूछें या **Staff → Roles & Permissions** से अनुमति लें।`,
    route: '/staff',
  };
}

export function normStr(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s.#-]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function findBestMatch<T>(items: T[], getName: (item: T) => string, query: string): T | null {
  const nq = normStr(query);
  if (!nq) return null;

  // 1. Exact full match
  const exact = items.find((item) => normStr(getName(item)) === nq);
  if (exact) return exact;

  // 2. Word-boundary longest match in query
  let best: T | null = null;
  let bestLen = 0;
  for (const item of items) {
    const name = normStr(getName(item));
    if (name.length >= 2 && new RegExp(`(?:^|\\s)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\s)`).test(nq) && name.length > bestLen) {
      best = item;
      bestLen = name.length;
    }
  }
  if (best) return best;

  // 3. Token overlap fallback
  const qTokens = new Set(nq.split(' ').filter((w) => w.length >= 2));
  let bestScore = 0;
  for (const item of items) {
    const nameTokens = normStr(getName(item)).split(' ').filter((w) => w.length >= 2);
    let score = 0;
    for (const t of nameTokens) {
      if (qTokens.has(t)) score += 1;
    }
    if (score > 0 && score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best;
}

/** Resolve table accurately across T1 vs T11 and "T2" <-> "Table 2" forms */
export function resolveTable<T extends { name: string }>(tables: T[], tokenOrQuery: string): T | null {
  const nq = normStr(tokenOrQuery);
  if (!nq) return null;
  const normalizedVariants = (name: string): string[] => {
    const base = normStr(name);
    const out = [base];
    const mNum = base.match(/^(?:table|tbl|t)\s*0*([a-z0-9-]+)$/);
    if (mNum) {
      out.push(`t${mNum[1]}`, `t ${mNum[1]}`, `table ${mNum[1]}`);
    }
    return out;
  };
  for (const tbl of tables) {
    for (const v of normalizedVariants(tbl.name)) {
      if (v === nq) return tbl;
    }
  }
  let best: T | null = null;
  let bestLen = 0;
  for (const tbl of tables) {
    for (const v of normalizedVariants(tbl.name)) {
      if (v.length >= 2 && new RegExp(`(?:^|\\s)${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\s)`).test(nq) && v.length > bestLen) {
        best = tbl;
        bestLen = v.length;
      }
    }
  }
  return best;
}

/** Lookup the active/held order on a table using orders:getByTable (since tables.getAll does not embed currentOrderId) */
export async function getTableActiveOrder(tableId: number): Promise<any | null> {
  return ipc<any>(window.electronAPI.orders.getByTable(tableId)).catch(() => null);
}

/** Resolve a staff member safely without silently falling back to currentUser when an unknown name was typed */
export function resolveStaffMember<T extends { id: number; name: string }>(
  staffList: T[],
  query: string,
  currentUserId?: number
): T | null {
  const q = query.toLowerCase();
  const isSelf = /\b(me|myself|my|mera|meri)\b/.test(q);
  if (isSelf && currentUserId != null) {
    return staffList.find((s) => s.id === currentUserId) ?? null;
  }
  const stripped = q.replace(/\b(clock in|clock out|check in|check out|shift|sales|summary|delete|remove|staff)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (!stripped && currentUserId != null) {
    return staffList.find((s) => s.id === currentUserId) ?? null;
  }
  return findBestMatch(staffList, (s) => s.name, stripped);
}
