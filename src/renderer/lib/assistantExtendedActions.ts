import { ipc } from './ipc';
import { formatCurrency } from './formatters';
import { KOTStatus } from '../../shared/enums';
import { useAuthStore } from '../stores/auth.store';
import { useUIStore } from '../stores/ui.store';
import { useBillingStore } from '../stores/billing.store';
import { useKOTStore } from '../stores/kot.store';
import {
  deniedResult,
  findBestMatch,
  getTableActiveOrder,
  hasPerm,
  normStr,
  resolveStaffMember,
  resolveTable,
  type AgentActionKind,
  type AgentActionSpec,
  type AgentResult,
} from './assistantTypes';

function aid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function confirmRes(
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
    pendingAction: { id: aid(kind), kind, labelEn, labelHi, payload },
  };
}

function instantRes(
  moduleEn: string,
  moduleHi: string,
  titleEn: string,
  titleHi: string,
  bodyEn: string,
  bodyHi: string,
  route?: string,
  navigateImmediate?: string
): AgentResult {
  return { handled: true, moduleEn, moduleHi, titleEn, titleHi, bodyEn, bodyHi, route, navigateImmediate };
}

function buildSimpleReceiptText(rest: any, order: any): string {
  const name = rest?.name || 'Restaurant';
  const lines = [
    name.toUpperCase(),
    rest?.address || '',
    rest?.gstin ? `GSTIN: ${rest.gstin}` : '',
    '--------------------------------',
    `Bill: #${order.orderNumber}${order.tableName ? `  Table: ${order.tableName}` : ''}`,
    '--------------------------------',
    ...(order.items ?? []).map((it: any) => {
      const amt = ((it.total ?? it.unitPrice * it.quantity) / 100).toFixed(2);
      return `${it.quantity}x ${it.name}   Rs.${amt}`;
    }),
    '--------------------------------',
    `Subtotal: Rs.${((order.subtotal ?? 0) / 100).toFixed(2)}`,
    ...(order.discountAmount > 0 ? [`Discount: -Rs.${(order.discountAmount / 100).toFixed(2)}`] : []),
    `Tax:      Rs.${((order.taxAmount ?? 0) / 100).toFixed(2)}`,
    `TOTAL:    Rs.${((order.grandTotal ?? 0) / 100).toFixed(2)}`,
    '--------------------------------',
    'Thank you! Visit Again.',
  ].filter(Boolean);
  return lines.join('\n');
}

export async function tryRunExtendedAction(q: string, rawQuery: string): Promise<AgentResult> {
  // 1. UI Workspace controls (Sidebar + Kitchen Sound)
  if (/\b(collapse|hide|expand|open|toggle)\s+sidebar\b/.test(q)) {
    const ui = useUIStore.getState();
    const collapsed = /\b(collapse|hide)\b/.test(q) ? true : /\b(expand|open)\b/.test(q) ? false : !ui.sidebarCollapsed;
    ui.setSidebarCollapsed(collapsed);
    return instantRes('Workspace UI', 'वर्कस्पेस UI', `Sidebar ${collapsed ? 'Collapsed' : 'Expanded'}`, `साइडबार ${collapsed ? 'छोटा' : 'बड़ा'} किया गया`, `1. Navigation sidebar is now **${collapsed ? 'collapsed' : 'expanded'}**.`, `1. साइडबार अब **${collapsed ? 'छोटा' : 'बंद'}** है।`);
  }

  if (/\b(mute|disable|turn off|unmute|enable|turn on)\s+(?:kitchen|kds)\s+(?:sound|audio|alert)\b/.test(q)) {
    const enable = /\b(unmute|enable|turn on)\b/.test(q);
    try { localStorage.setItem('kitchen.soundEnabled', String(enable)); } catch { /* ignore */ }
    return instantRes('Kitchen Alerts', 'किचन अलर्ट', `Kitchen Sound ${enable ? 'Unmuted' : 'Muted'}`, `किचन साउंड ${enable ? 'चालू' : 'बंद'}`, `1. Kitchen new-KOT chime is now **${enable ? 'ON' : 'Muted'}**.`, `1. किचन KDS अलर्ट ध्वनि अब **${enable ? 'चालू' : 'बंद'}** है।`, '/kitchen');
  }

  // Load occupied table in Billing screen
  const loadTableMatch = q.match(/^(?:load|open)\s+(?:table\s+)?([a-z0-9-]+)(?:\s+order)?\s+in\s+billing$/);
  if (loadTableMatch) {
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const tbl = resolveTable(tables, loadTableMatch[1]);
    if (tbl) {
      return instantRes('Billing Screen', 'बिलिंग स्क्रीन', `Opening ${tbl.name} in Billing`, `Billing में ${tbl.name} खुल रही है`, `1. Redirecting to **Billing** with **${tbl.name}** selected.`, `1. **Billing** में **${tbl.name}** खोली जा रही है।`, `/billing?tableId=${tbl.id}`, `/billing?tableId=${tbl.id}`);
    }
  }

  // 2. Cart Item Qty / +/- Increment / Discount Clear / Customer Clear / Notes / Parcel / Customer Attach
  const cartQtyMatch =
    q.match(/^(?:set|change|update)\s+(?:qty|quantity)\s+(?:of\s+)?(.+?)\s+(?:to|as)\s+(\d+)(?:\s+in\s+(?:the\s+|my\s+)?cart)?$/) ||
    q.match(/^(?:set|change|update)\s+(.+?)\s+(?:qty|quantity)\s+(?:to|as)\s+(\d+)(?:\s+in\s+(?:the\s+|my\s+)?cart)?$/);
  if (cartQtyMatch) {
    const targetName = normStr(cartQtyMatch[1]);
    const newQty = Math.min(99, Math.max(1, parseInt(cartQtyMatch[2], 10)));
    const bs = useBillingStore.getState();
    const idx = bs.cart.findIndex((c, i) => i >= bs.syncedItemCount && normStr(c.menuItem.name).includes(targetName));
    if (idx >= 0) {
      const item = bs.cart[idx];
      bs.updateQuantity(idx, newQty);
      return instantRes('Billing Cart', 'बिलिंग कार्ट', `Updated ${item.menuItem.name} Qty → ${newQty}`, `${item.menuItem.name} मात्रा → ${newQty}`, `1. Set **${item.menuItem.name}** quantity to **${newQty}** in cart.\n2. **Cart Total:** ${formatCurrency(useBillingStore.getState().getGrandTotal())}`, `1. कार्ट में **${item.menuItem.name}** की मात्रा **${newQty}** कर दी गई है।\n2. **कुल राशि:** ${formatCurrency(useBillingStore.getState().getGrandTotal())}`, '/billing');
    }
  }

  const deltaQtyMatch = q.match(/^(?:increase|increment|decrease|decrement|reduce)\s+(.+?)\s+(?:qty|quantity)(?:\s+by\s+(\d+))?$/);
  if (deltaQtyMatch) {
    const isDec = /\b(decrease|decrement|reduce)\b/.test(q);
    const delta = parseInt(deltaQtyMatch[2] || '1', 10) * (isDec ? -1 : 1);
    const bs = useBillingStore.getState();
    const idx = bs.cart.findIndex((c) => normStr(c.menuItem.name).includes(normStr(deltaQtyMatch[1])));
    if (idx >= 0) {
      const item = bs.cart[idx];
      if (item.quantity + delta < 1) {
        return instantRes('Billing Cart', 'बिलिंग कार्ट', 'Minimum Quantity is 1', 'न्यूनतम मात्रा 1 है', `1. Use **remove ${item.menuItem.name} from cart** to delete the item completely.`, `1. पूरा हटाने के लिए **remove ${item.menuItem.name} from cart** कहें।`, '/billing');
      }
      bs.incrementQuantity(idx, delta);
      return instantRes('Billing Cart', 'बिलिंग कार्ट', `Updated ${item.menuItem.name} Qty → ${item.quantity + delta}`, `${item.menuItem.name} मात्रा → ${item.quantity + delta}`, `1. **${item.menuItem.name}** quantity is now **${item.quantity + delta}**.`, `1. **${item.menuItem.name}** की मात्रा अब **${item.quantity + delta}** है।`, '/billing');
    }
  }

  if (/\b(remove|clear|delete)\s+discount\b|\bdiscount\s+hatao\b/.test(q)) {
    const bs = useBillingStore.getState();
    if (!bs.discount && !bs.currentOrderId) {
      return instantRes('Discount', 'डिस्काउंट', 'No Discount Applied', 'कोई डिस्काउंट नहीं लगा है', '1. Current cart has no active discount.', '1. वर्तमान कार्ट में कोई डिस्काउंट नहीं लगा है।', '/billing');
    }
    return confirmRes('Remove Discount', 'डिस्काउंट हटाएँ', 'Clear Discount from Current Order?', 'क्या वर्तमान ऑर्डर से डिस्काउंट हटाएँ?', '1. Removes the discount and recalculates tax & grand total.', '1. डिस्काउंट हटाकर कुल बिल फिर से गिना जाएगा।', 'clear_cart_discount', 'Remove Discount', 'डिस्काउंट हटाएँ', { orderId: bs.currentOrderId }, '/billing');
  }

  if (/\b(remove|clear|unlink)\s+(?:attached\s+)?customer\b/.test(q) && !/\bcustomer\s+\w+\b/.test(q)) {
    const bs = useBillingStore.getState();
    if (!bs.selectedCustomerId) {
      return instantRes('Billing Customer', 'ग्राहक हटाएँ', 'No Customer Attached', 'कोई ग्राहक जुड़ा नहीं है', '1. No customer is linked to the current cart.', '1. कार्ट में कोई ग्राहक लिंक नहीं है।', '/billing');
    }
    bs.setCustomer(null);
    return instantRes('Billing Customer', 'ग्राहक हटाएँ', 'Cleared Attached Customer', 'ग्राहक हटाया गया', '1. Unlinked customer from the current cart.', '1. वर्तमान कार्ट से ग्राहक हटा दिया गया है।', '/billing');
  }

  const itemNoteMatch = rawQuery.match(/^(?:add|set)\s+note\s+["']?(.+?)["']?\s+(?:to|for|on)\s+(.+?)(?:\s+in\s+cart)?$/i);
  if (itemNoteMatch) {
    const note = itemNoteMatch[1].trim();
    const targetName = normStr(itemNoteMatch[2]);
    const bs = useBillingStore.getState();
    const idx = bs.cart.findIndex((c) => normStr(c.menuItem.name).includes(targetName));
    if (idx >= 0) {
      bs.updateItemNotes(idx, note);
      return instantRes('Billing Item Note', 'आइटम नोट', `Added Note to ${bs.cart[idx].menuItem.name}`, `${bs.cart[idx].menuItem.name} पर नोट जोड़ा`, `1. Saved kitchen note **"${note}"** on **${bs.cart[idx].menuItem.name}**.`, `1. **${bs.cart[idx].menuItem.name}** पर नोट **"${note}"** सेव हो गया है।`, '/billing');
    }
  }

  const orderNoteMatch = rawQuery.match(/^(?:set|add)\s+(?:order|bill|cart)\s+note\s+(?:to|as)?\s*["']?(.+?)["']?$/i);
  if (orderNoteMatch) {
    const note = orderNoteMatch[1].trim();
    useBillingStore.getState().setNotes(note);
    return instantRes('Order Note', 'ऑर्डर नोट', 'Updated Order Note', 'ऑर्डर नोट अपडेट हुआ', `1. Order note set to **"${note}"**.`, `1. ऑर्डर नोट **"${note}"** सेट हो गया है।`, '/billing');
  }

  const parcelMatch = rawQuery.match(/^(?:set|rename|update)\s+parcel\s+name\s+(?:to|as)?\s*["']?(.+?)["']?$/i);
  if (parcelMatch) {
    const parcelName = parcelMatch[1].trim();
    const bs = useBillingStore.getState();
    if (!bs.currentOrderId) {
      bs.setParcelName(parcelName);
      return instantRes('Parcel Name', 'पार्सल नाम', `Parcel Name Set: ${parcelName}`, `पार्सल नाम सेट: ${parcelName}`, `1. Current takeaway parcel labeled **${parcelName}**.`, `1. वर्तमान पार्सल का नाम **${parcelName}** सेट हो गया है।`, '/billing');
    }
    return confirmRes('Parcel Name', 'पार्सल नाम', `Rename Parcel Order #${bs.currentOrderId} to "${parcelName}"?`, `क्या पार्सल ऑर्डर #${bs.currentOrderId} का नाम "${parcelName}" करें?`, `1. Updates parcel label on Order **#${bs.currentOrderId}** to **${parcelName}**.`, `1. ऑर्डर **#${bs.currentOrderId}** पर पार्सल नाम **${parcelName}** सेव होगा।`, 'set_parcel_name', 'Save Parcel Name', 'नाम सेव करें', { orderId: bs.currentOrderId, parcelName }, '/billing');
  }

  const attachCustMatch = rawQuery.match(/^(?:attach|link|assign|set)\s+customer\s+(.+?)(?:\s+(?:to|for)\s+(?:current\s+)?(?:cart|order|bill))?$/i);
  if (attachCustMatch) {
    const queryTxt = attachCustMatch[1].trim();
    const customers = await ipc<any[]>(window.electronAPI.customers.search(queryTxt)).catch(() => []);
    const cust = customers[0] ?? findBestMatch(await ipc<any[]>(window.electronAPI.customers.getAll()), (c) => `${c.name} ${c.phone}`, queryTxt);
    if (cust) {
      const bs = useBillingStore.getState();
      if (!bs.currentOrderId) {
        bs.setCustomer(cust.id);
        return instantRes('Billing Customer', 'बिलिंग ग्राहक', `Attached ${cust.name} (${cust.phone})`, `ग्राहक जुड़ा: ${cust.name}`, `1. Linked **${cust.name}** (\`${cust.phone}\`) to the current billing cart.`, `1. **${cust.name}** (\`${cust.phone}\`) को वर्तमान कार्ट से जोड़ दिया गया है।`, '/billing');
      }
      return confirmRes('Billing Customer', 'बिलिंग ग्राहक', `Link ${cust.name} to Order #${bs.currentOrderId}?`, `क्या ${cust.name} को ऑर्डर #${bs.currentOrderId} से जोड़ें?`, `1. Attaches **${cust.name}** (\`${cust.phone}\`) to Order **#${bs.currentOrderId}**.`, `1. **${cust.name}** को ऑर्डर **#${bs.currentOrderId}** से जोड़ा जाएगा।`, 'attach_customer', 'Link Customer', 'ग्राहक जोड़ें', { orderId: bs.currentOrderId, customerId: cust.id, name: cust.name }, '/billing');
    }
  }

  // 3. Add Dish Directly to Table Order / Remove Item from Table Order / Split Table Bill / Print Bill Receipt
  const addToTableMatch = q.match(/^(?:add|put)\s+(?:(\d+)\s+)?(.+?)\s+(?:to|on|in)\s+(?:table\s+)?([a-z0-9-]+)(?:\s+order)?$/);
  if (addToTableMatch && !/\bcart\b/.test(q) && !/\b(favorites?|recipe|addon|group)\b/.test(q)) {
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const tbl = resolveTable(tables, addToTableMatch[3]);
    if (tbl) {
      const qty = Math.min(50, Math.max(1, parseInt(addToTableMatch[1] || '1', 10)));
      const menuItems = await ipc<any[]>(window.electronAPI.menu.getItems());
      const dish = findBestMatch(menuItems, (i) => i.name, addToTableMatch[2]);
      if (dish) {
        if (!dish.isAvailable) {
          return instantRes('Menu Availability', 'मेनू स्थिति', `${dish.name} is Out of Stock`, `${dish.name} स्टॉक में नहीं है`, `1. **${dish.name}** is currently marked **Out of Stock**.`, `1. **${dish.name}** अभी **Out of Stock** है।`, '/menu');
        }
        const existingOrd = await getTableActiveOrder(tbl.id);
        return confirmRes(
          'Table Order Update',
          'टेबल ऑर्डर अपडेट',
          `Add ${qty}× ${dish.name} to ${tbl.name}?`,
          `क्या ${tbl.name} पर ${qty}× ${dish.name} जोड़ें?`,
          existingOrd
            ? `1. Appends **${qty}× ${dish.name}** (${formatCurrency(dish.basePrice * qty)}) to **${tbl.name}** (#${existingOrd.orderNumber}).`
            : `1. Starts a new **Dine-In** bill on **${tbl.name}** with **${qty}× ${dish.name}** (${formatCurrency(dish.basePrice * qty)}).`,
          existingOrd
            ? `1. **${tbl.name}** (#${existingOrd.orderNumber}) में **${qty}× ${dish.name}** जोड़ा जाएगा।`
            : `1. **${tbl.name}** पर **${qty}× ${dish.name}** के साथ नया बिल शुरू होगा।`,
          'add_items_to_table_order',
          `Add to ${tbl.name}`,
          `${tbl.name} में जोड़ें`,
          { tableId: tbl.id, tableName: tbl.name, orderId: existingOrd?.id ?? null, dish, qty },
          '/billing'
        );
      }
    }
  }

  const remOrdItemMatch = q.match(/^remove\s+(.+?)\s+from\s+(?:table\s+)?([a-z0-9-]+)(?:\s+order)?$/);
  if (remOrdItemMatch && !/\bcart\b/.test(q) && !/\brecipe\b/.test(q)) {
    if (!(await hasPerm('cancel_order'))) return deniedResult('Cancel/Void Item', 'ऑर्डर आइटम हटाने');
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const table = resolveTable(tables, remOrdItemMatch[2]);
    if (table) {
      const order = await getTableActiveOrder(table.id);
      const item = order?.items ? findBestMatch<any>(order.items, (i) => i.name, remOrdItemMatch[1]) : null;
      if (item) {
        return confirmRes('Order Item Void', 'ऑर्डर आइटम हटाएँ', `Remove ${item.name} from ${table.name}?`, `क्या ${table.name} से ${item.name} हटाएँ?`, `1. Voids **${item.name}** from **${table.name}** (Order #${order.orderNumber}).`, `1. **${table.name}** के ऑर्डर से **${item.name}** हटाया जाएगा।`, 'remove_order_item', 'Remove Item', 'आइटम हटाएँ', { orderId: order.id, orderItemId: item.id, itemName: item.name, tableName: table.name }, '/billing');
      }
    }
  }

  // Split bill by item from table ("split Paneer Tikka from T2") or redirect ("split T2 bill")
  const splitItemMatch = q.match(/^split\s+(.+?)\s+(?:from|off)\s+(?:table\s+)?([a-z0-9-]+)(?:\s+(?:to|into)\s+(?:table\s+)?([a-z0-9-]+))?$/);
  if (splitItemMatch) {
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const srcTbl = resolveTable(tables, splitItemMatch[2]);
    if (srcTbl) {
      const ord = await getTableActiveOrder(srcTbl.id);
      const item = ord?.items ? findBestMatch<any>(ord.items, (i) => i.name, splitItemMatch[1]) : null;
      const dstTbl = splitItemMatch[3] ? resolveTable(tables, splitItemMatch[3]) : null;
      if (ord && item) {
        return confirmRes(
          'Split Bill',
          'बिल स्प्लिट',
          `Split ${item.name} from ${srcTbl.name}?`,
          `क्या ${srcTbl.name} से ${item.name} अलग बिल में करें?`,
          `1. Moves **${item.name}** from **${srcTbl.name}** (#${ord.orderNumber}) into a split bill${dstTbl ? ` on **${dstTbl.name}**` : ''}.`,
          `1. **${item.name}** को **${srcTbl.name}** से अलग बिल में भेजा जाएगा${dstTbl ? ` (**${dstTbl.name}**)` : ''}।`,
          'split_table_bill',
          'Split Item Bill',
          'बिल स्प्लिट करें',
          { orderId: ord.id, itemIds: [item.id], itemName: item.name, sourceName: srcTbl.name, targetTableId: dstTbl?.id },
          '/tables'
        );
      }
    }
  }

  if (/\bsplit\s+(?:bill|table)\b|\bsplit\s+t\d+\s+bill\b/.test(q)) {
    return instantRes('Split Bill', 'बिल स्प्लिट', 'Opening Tables for Bill Split', 'बिल स्प्लिट के लिए टेबल्स खुल रहे हैं', '1. Open **Tables** (or click an item inside Billing) to select which items to split into a separate bill.', '1. **Tables** या Billing में जाकर आइटम चुनें और Split Bill पर क्लिक करें।', '/tables', '/tables');
  }

  // Print Last Bill / Print Order # / Print Table Bill / Hinglish ("bill print karo", "parchi nikalo")
  const printBillMatch = q.match(/\b(?:print|reprint)\s+(?:last\s+bill|bill\s*(?:#?(\d+))|(?:table\s+)?([a-z0-9-]+)\s+bill)\b/) ||
    (/\b(bill print karo|last bill print|parchi nikalo)\b/.test(q) ? ([] as string[]) : null);
  if (printBillMatch) {
    let targetOrder: any = null;
    if (printBillMatch[1]) {
      targetOrder = await ipc<any>(window.electronAPI.orders.getById(parseInt(printBillMatch[1], 10))).catch(() => null);
    } else if (printBillMatch[2]) {
      const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
      const tbl = resolveTable(tables, printBillMatch[2]);
      if (tbl) targetOrder = await getTableActiveOrder(tbl.id);
    } else {
      const recent = await ipc<any[]>(window.electronAPI.orders.getAll({ limit: 5 })).catch(() => []);
      targetOrder = recent[0] ? await ipc<any>(window.electronAPI.orders.getById(recent[0].id)).catch(() => recent[0]) : null;
    }
    if (targetOrder) {
      return confirmRes(
        'Receipt Print',
        'बिल प्रिंट',
        `Print Bill #${targetOrder.orderNumber}?`,
        `क्या बिल #${targetOrder.orderNumber} प्रिंट करें?`,
        `1. Sends **#${targetOrder.orderNumber}** (**${formatCurrency(targetOrder.grandTotal ?? 0)}**) to your configured receipt printer.`,
        `1. बिल **#${targetOrder.orderNumber}** (**${formatCurrency(targetOrder.grandTotal ?? 0)}**) को प्रिंटर पर भेजा जाएगा।`,
        'print_bill_receipt',
        'Print Bill Now',
        'बिल प्रिंट करें',
        { order: targetOrder },
        '/billing'
      );
    }
  }

  // 4. Direct Order Settlement / Pay by Cash / UPI / Card / Wallet (preposition optional!)
  const payMatch = q.match(/^(?:pay|settle|mark paid)\s+(?:order\s+#?(\d+)|(?:table\s+)?([a-z0-9-]+))(?:\s+(?:bill|order))?(?:\s+(?:(?:by|with|via|via mode)\s+)?(cash|upi|card|wallet))?$/);
  if (payMatch) {
    if (!(await hasPerm('accept_payment'))) return deniedResult('Accept Payments', 'पेमेंट लेने');
    const mode = payMatch[3] as ('cash' | 'upi' | 'card' | 'wallet' | undefined);
    let order: any = null;
    let matchedTblId: number | null = null;
    if (payMatch[1]) {
      const idOrNum = payMatch[1];
      const active = await ipc<any[]>(window.electronAPI.orders.getActive()).catch(() => []);
      order = active.find((o) => String(o.id) === idOrNum || String(o.orderNumber).toLowerCase().includes(idOrNum));
      if (!order) order = await ipc<any>(window.electronAPI.orders.getById(parseInt(idOrNum, 10))).catch(() => null);
    } else if (payMatch[2]) {
      const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
      const tbl = resolveTable(tables, payMatch[2]);
      if (tbl) {
        matchedTblId = tbl.id;
        order = await getTableActiveOrder(tbl.id);
      }
    }
    if (order && !mode && matchedTblId) {
      return instantRes('Billing Checkout', 'बिल पेमेंट', `Opening Checkout for #${order.orderNumber}`, `#${order.orderNumber} का पेमेंट खुल रहा है`, `1. Opening **Payment Modal** in Billing (${formatCurrency(order.grandTotal ?? 0)}).`, `1. Billing में **Payment** विंडो खोली जा रही है।`, `/billing?tableId=${matchedTblId}&action=pay`, `/billing?tableId=${matchedTblId}&action=pay`);
    }
    if (order && mode && order.status !== 'completed' && order.status !== 'cancelled') {
      const amount = order.grandTotal ?? 0;
      return confirmRes(
        'Settle Bill Payment',
        'बिल पेमेंट',
        `Settle #${order.orderNumber} (${formatCurrency(amount)}) by ${mode.toUpperCase()}?`,
        `क्या ऑर्डर #${order.orderNumber} (${formatCurrency(amount)}) ${mode.toUpperCase()} से बंद करें?`,
        `1. Records **${formatCurrency(amount)}** via **${mode.toUpperCase()}**, marks order completed, and frees the table.`,
        `1. **${mode.toUpperCase()}** द्वारा **${formatCurrency(amount)}** दर्ज कर ऑर्डर पूरा व टेबल खाली की जाएगी।`,
        'pay_order',
        `Pay ${formatCurrency(amount)} (${mode.toUpperCase()})`,
        `${formatCurrency(amount)} पेमेंट करें`,
        { orderId: order.id, orderNumber: order.orderNumber, mode, amount },
        '/billing'
      );
    }
  }

  // 5. Kitchen: Mark all Ready KOTs Served & Test Print
  if (/\b(mark all ready|clear ready|serve all ready)\b/.test(q) && /\bkots?\b/.test(q)) {
    await useKOTStore.getState().fetchKOTs();
    const readyList = useKOTStore.getState().activeKOTs.filter((k) => k.status === KOTStatus.READY);
    if (readyList.length === 0) {
      return instantRes('Kitchen KDS', 'किचन KDS', 'No Ready KOTs Found', 'कोई Ready KOT नहीं मिला', '1. There are currently **0** Ready KOTs waiting to be served.', '1. अभी सर्व करने के लिए कोई **Ready** KOT नहीं है।', '/kitchen');
    }
    return confirmRes('Kitchen KDS', 'किचन KDS', `Mark All ${readyList.length} Ready KOTs Served?`, `क्या सभी ${readyList.length} Ready KOT सर्व मार्क करें?`, `1. Moves **${readyList.length} Ready ticket(s)** out of the active KDS screen to Served.`, `1. सभी **${readyList.length} Ready टिकट** को Served कर दिया जाएगा।`, 'mark_all_ready_served', `Serve All (${readyList.length})`, 'सभी Served करें', { kotIds: readyList.map((k) => k.id) }, '/kitchen');
  }

  if (/\btest\s+print\b/.test(q) && /\b(bill|receipt|kot|kitchen)\b/.test(q)) {
    const target = /\b(kot|kitchen)\b/.test(q) ? 'kot' : 'bill';
    return confirmRes('Printer Test', 'प्रिंटर टेस्ट', `Send Test Print to ${target === 'kot' ? 'KOT' : 'Bill'} Printer?`, `क्या ${target === 'kot' ? 'KOT' : 'बिल'} प्रिंटर पर टेस्ट प्रिंट भेजें?`, `1. Sends a calibration test slip to the configured **${target}** printer.`, `1. सेट किए गए **${target}** प्रिंटर पर टेस्ट प्रिंट भेजा जाएगा।`, 'test_print', 'Send Test Print', 'टेस्ट प्रिंट भेजें', { target }, '/settings?section=printer');
  }

  // 6. Tables & Floors: rename floor, update/rename table, clean all dirty tables, delete empty table/floor
  const renameFloorMatch = rawQuery.match(/\brename\s+floor\s+["']?(.+?)["']?\s+to\s+["']?(.+?)["']?$/i);
  if (renameFloorMatch) {
    if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'फ़्लोर बदलने');
    const floors = await ipc<any[]>(window.electronAPI.tables.getFloors());
    const fl = findBestMatch(floors, (f) => f.name, renameFloorMatch[1]);
    if (fl) {
      const newName = renameFloorMatch[2].trim();
      return confirmRes('Floor Management', 'फ़्लोर प्रबंधन', `Rename Floor "${fl.name}" → "${newName}"?`, `क्या फ़्लोर "${fl.name}" का नाम "${newName}" रखें?`, `1. Renames floor **${fl.name}** to **${newName}**.`, `1. फ़्लोर **${fl.name}** का नाम **${newName}** किया जाएगा।`, 'rename_floor', 'Rename Floor', 'नाम बदलें', { floorId: fl.id, oldName: fl.name, newName }, '/tables');
    }
  }

  const renameTableMatch = rawQuery.match(/\brename\s+table\s+([a-z0-9-]+)\s+to\s+([a-z0-9-\s]{1,20})$/i);
  if (renameTableMatch) {
    if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'टेबल बदलने');
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const tbl = resolveTable(tables, renameTableMatch[1]);
    if (tbl) {
      const newName = renameTableMatch[2].trim();
      return confirmRes('Table Management', 'टेबल प्रबंधन', `Rename Table ${tbl.name} → ${newName}?`, `क्या टेबल ${tbl.name} का नाम ${newName} रखें?`, `1. Renames **${tbl.name}** to **${newName}**.`, `1. टेबल **${tbl.name}** का नाम **${newName}** किया जाएगा।`, 'update_table', 'Rename Table', 'नाम बदलें', { tableId: tbl.id, oldName: tbl.name, data: { name: newName } }, '/tables');
    }
  }

  const capTableMatch = q.match(/\b(?:set|change|update)\s+table\s+([a-z0-9-]+)\s+capacity\s+(?:to\s+)?(\d+)\b/);
  if (capTableMatch) {
    if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'टेबल बदलने');
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const tbl = resolveTable(tables, capTableMatch[1]);
    if (tbl) {
      const capacity = parseInt(capTableMatch[2], 10);
      return confirmRes('Table Capacity', 'टेबल क्षमता', `Set ${tbl.name} Capacity → ${capacity} Seats?`, `क्या ${tbl.name} की क्षमता ${capacity} सीट करें?`, `1. Changes **${tbl.name}** seating capacity to **${capacity}**.`, `1. **${tbl.name}** की सीट क्षमता **${capacity}** की जाएगी।`, 'update_table', `Set ${capacity} Seats`, `${capacity} सीट सेट करें`, { tableId: tbl.id, oldName: tbl.name, data: { capacity } }, '/tables');
    }
  }

  if (/\b(clean|free|clear)\s+(?:all\s+)?dirty\s+tables?\b/.test(q)) {
    if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'टेबल बदलने');
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const dirty = tables.filter((t) => t.status === 'dirty');
    if (dirty.length === 0) {
      return instantRes('Floor Cleanup', 'टेबल सफाई', 'No Dirty Tables Found', 'कोई गंदी टेबल नहीं मिली', '1. All tables are already clean or occupied.', '1. कोई भी टेबल अभी `dirty` स्टेटस में नहीं है।', '/tables');
    }
    return confirmRes('Floor Cleanup', 'टेबल सफाई', `Mark All ${dirty.length} Dirty Tables Free?`, `क्या सभी ${dirty.length} Dirty टेबल्स को Free करें?`, `1. Sets **${dirty.map((d) => d.name).join(', ')}** to **FREE**.`, `1. **${dirty.map((d) => d.name).join(', ')}** को **FREE** किया जाएगा।`, 'clean_dirty_tables', `Clean All (${dirty.length})`, 'सभी साफ़ करें', { tableIds: dirty.map((d) => d.id) }, '/tables');
  }

  const delTableMatch = q.match(/^delete\s+table\s+([a-z0-9-]+)$/);
  if (delTableMatch) {
    if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'टेबल हटाने');
    const tables = await ipc<any[]>(window.electronAPI.tables.getAll());
    const tbl = resolveTable(tables, delTableMatch[1]);
    if (tbl) {
      const ord = await getTableActiveOrder(tbl.id);
      if (tbl.status === 'occupied' || ord) {
        return instantRes('Table Safety', 'टेबल सुरक्षा', `Cannot Delete Occupied ${tbl.name}`, `व्यस्त टेबल ${tbl.name} नहीं हटेगी`, `1. **${tbl.name}** currently has an active bill. Clear/complete it first.`, `1. **${tbl.name}** पर सक्रिय बिल चल रहा है।`, '/tables');
      }
      return confirmRes('Delete Table', 'टेबल हटाएँ', `Delete Empty Table ${tbl.name}?`, `क्या खाली टेबल ${tbl.name} हटाएँ?`, `1. Removes empty table **${tbl.name}** from your floor plan.`, `1. खाली टेबल **${tbl.name}** हटा दी जाएगी।`, 'delete_empty_table', 'Delete Table', 'टेबल हटाएँ', { tableId: tbl.id, name: tbl.name }, '/tables');
    }
  }

  const delFloorMatch = rawQuery.match(/^delete\s+floor\s+["']?(.+?)["']?$/i);
  if (delFloorMatch) {
    if (!(await hasPerm('manage_tables'))) return deniedResult('Manage Tables', 'फ़्लोर हटाने');
    const [floors, tables] = await Promise.all([
      ipc<any[]>(window.electronAPI.tables.getFloors()),
      ipc<any[]>(window.electronAPI.tables.getAll()),
    ]);
    const fl = findBestMatch(floors, (f) => f.name, delFloorMatch[1]);
    if (fl) {
      const countOnFloor = tables.filter((t) => t.floorId === fl.id).length;
      if (countOnFloor > 0) {
        return instantRes('Floor Safety', 'फ़्लोर सुरक्षा', `Floor "${fl.name}" Has ${countOnFloor} Tables`, `फ़्लोर "${fl.name}" खाली नहीं है`, `1. Remove or move its **${countOnFloor} tables** first before deleting **${fl.name}**.`, `1. **${fl.name}** पर अभी **${countOnFloor} टेबल्स** हैं। पहले उन्हें हटाएँ।`, '/tables');
      }
      return confirmRes('Delete Floor', 'फ़्लोर हटाएँ', `Delete Empty Floor "${fl.name}"?`, `क्या खाली फ़्लोर "${fl.name}" हटाएँ?`, `1. Removes empty floor **${fl.name}**.`, `1. खाली फ़्लोर **${fl.name}** हटाया जाएगा।`, 'delete_empty_floor', 'Delete Floor', 'फ़्लोर हटाएँ', { floorId: fl.id, name: fl.name }, '/tables');
    }
  }

  // 7. Menu Variations, Addons, Combos, Dish Rename & Veg Toggle (flexible word orders!)
  const varMatch =
    rawQuery.match(/\badd\s+(?:variation|size)\s+["']?([a-zA-Z0-9\s-]{2,20})["']?\s+(?:to|for)\s+(.+?)\s+(?:at|for|price|₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)$/i) ||
    rawQuery.match(/\badd\s+["']?([a-zA-Z0-9-]{2,16})["']?\s+(?:variation|size)\s+(?:to|for)\s+(.+?)\s+(?:at|for|price|₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)$/i);
  if (varMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const varName = varMatch[1].trim();
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const dish = findBestMatch(items, (i) => i.name, varMatch[2]);
    if (dish) {
      const targetPaise = Math.round(parseFloat(varMatch[3]) * 100);
      const priceDelta = targetPaise - (dish.basePrice ?? 0);
      return confirmRes('Menu Variation', 'मेनू वेरिएशन', `Add "${varName}" (${formatCurrency(targetPaise)}) to ${dish.name}?`, `क्या ${dish.name} में "${varName}" वेरिएशन जोड़ें?`, `1. **Dish:** ${dish.name} (Base: ${formatCurrency(dish.basePrice)})\n2. **Variation:** **${varName}** → Final Price **${formatCurrency(targetPaise)}**`, `1. **डिश:** ${dish.name}\n2. **नया वेरिएशन:** **${varName}** → कीमत **${formatCurrency(targetPaise)}**`, 'create_variation', 'Add Variation', 'वेरिएशन जोड़ें', { menuItemId: dish.id, dishName: dish.name, name: varName, priceDelta }, '/menu');
    }
  }

  const updVarMatch = rawQuery.match(/\b(?:update|set|change)\s+variation\s+["']?([a-zA-Z0-9\s-]{2,20})["']?\s+(?:on|of|for)\s+(.+?)\s+(?:to|at|price|₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)$/i);
  if (updVarMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'वेरिएशन बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const dish = findBestMatch(items, (i) => i.name, updVarMatch[2]);
    if (dish) {
      const vars = await ipc<any[]>(window.electronAPI.menu.getVariations(dish.id));
      const v = findBestMatch(vars, (x) => x.name, updVarMatch[1]);
      if (v) {
        const targetPaise = Math.round(parseFloat(updVarMatch[3]) * 100);
        const priceDelta = targetPaise - (dish.basePrice ?? 0);
        return confirmRes('Menu Variation', 'वेरिएशन अपडेट', `Set "${v.name}" on ${dish.name} → ${formatCurrency(targetPaise)}?`, `क्या ${dish.name} पर "${v.name}" कीमत ${formatCurrency(targetPaise)} करें?`, `1. Updates variation **${v.name}** final price to **${formatCurrency(targetPaise)}**.`, `1. **${dish.name}** के **${v.name}** वेरिएशन की कीमत **${formatCurrency(targetPaise)}** होगी।`, 'update_variation', 'Update Variation', 'अपडेट करें', { variationId: v.id, name: v.name, dishName: dish.name, priceDelta }, '/menu');
      }
    }
  }

  const delVarMatch = rawQuery.match(/\b(?:delete|remove)\s+variation\s+["']?([a-zA-Z0-9\s-]{2,20})["']?\s+(?:from|on|of)\s+(.+)$/i);
  if (delVarMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'वेरिएशन हटाने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const dish = findBestMatch(items, (i) => i.name, delVarMatch[2]);
    if (dish) {
      const vars = await ipc<any[]>(window.electronAPI.menu.getVariations(dish.id));
      const v = findBestMatch(vars, (x) => x.name, delVarMatch[1]);
      if (v) {
        return confirmRes('Delete Variation', 'वेरिएशन हटाएँ', `Delete Variation "${v.name}" from ${dish.name}?`, `क्या ${dish.name} से "${v.name}" वेरिएशन हटाएँ?`, `1. Removes size/variation **${v.name}** from **${dish.name}**.`, `1. **${dish.name}** से **${v.name}** वेरिएशन हट जाएगा।`, 'delete_variation', 'Delete Variation', 'हटाएँ', { variationId: v.id, name: v.name, dishName: dish.name }, '/menu');
      }
    }
  }

  const grpMatch = rawQuery.match(/\b(?:create|add)\s+addon\s+group\s+["']?(.+?)["']?$/i);
  if (grpMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const name = grpMatch[1].trim();
    return confirmRes('Addon Groups', 'ऐडऑन ग्रुप', `Create Addon Group "${name}"?`, `क्या ऐडऑन ग्रुप "${name}" बनाएँ?`, `1. Creates addon group **${name}**.`, `1. **${name}** नाम से नया ऐडऑन ग्रुप बनेगा।`, 'create_addon_group', 'Create Addon Group', 'ग्रुप बनाएँ', { name }, '/menu?tab=addons');
  }

  const renameGrpMatch = rawQuery.match(/\brename\s+addon\s+group\s+["']?(.+?)["']?\s+to\s+["']?(.+?)["']?$/i);
  if (renameGrpMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'ऐडऑन ग्रुप बदलने');
    const groups = await ipc<any[]>(window.electronAPI.menu.getAddonGroups());
    const grp = findBestMatch(groups, (g) => g.name, renameGrpMatch[1]);
    if (grp) {
      const newName = renameGrpMatch[2].trim();
      return confirmRes('Addon Groups', 'ऐडऑन ग्रुप', `Rename Addon Group "${grp.name}" → "${newName}"?`, `क्या ऐडऑन ग्रुप "${grp.name}" का नाम "${newName}" रखें?`, `1. Renames addon group **${grp.name}** to **${newName}**.`, `1. **${grp.name}** का नया नाम **${newName}** होगा।`, 'update_addon_group', 'Rename Group', 'नाम बदलें', { groupId: grp.id, oldName: grp.name, newName }, '/menu?tab=addons');
    }
  }

  const delGrpMatch = rawQuery.match(/\bdelete\s+addon\s+group\s+["']?(.+?)["']?$/i);
  if (delGrpMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'ऐडऑन ग्रुप हटाने');
    const groups = await ipc<any[]>(window.electronAPI.menu.getAddonGroups());
    const grp = findBestMatch(groups, (g) => g.name, delGrpMatch[1]);
    if (grp) {
      return confirmRes('Addon Groups', 'ऐडऑन ग्रुप हटाएँ', `Delete Addon Group "${grp.name}"?`, `क्या ऐडऑन ग्रुप "${grp.name}" हटाएँ?`, `1. Deletes addon group **${grp.name}** and its addon options.`, `1. ऐडऑन ग्रुप **${grp.name}** हट जाएगा।`, 'delete_addon_group', 'Delete Group', 'हटाएँ', { groupId: grp.id, name: grp.name }, '/menu?tab=addons');
    }
  }

  const updAddonMatch = rawQuery.match(/\b(?:update|set|change)\s+addon\s+["']?(.+?)["']?\s+(?:price\s+)?(?:to|at|₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)$/i);
  if (updAddonMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'ऐडऑन बदलने');
    const groups = await ipc<any[]>(window.electronAPI.menu.getAddonGroups());
    const allAddons = groups.flatMap((g) => g.addons || []);
    const addon = findBestMatch(allAddons, (a: any) => a.name, updAddonMatch[1]);
    if (addon) {
      const price = Math.round(parseFloat(updAddonMatch[2]) * 100);
      return confirmRes('Menu Addon', 'ऐडऑन कीमत अपडेट', `Set Addon "${addon.name}" Price → ${formatCurrency(price)}?`, `क्या ऐडऑन "${addon.name}" की कीमत ${formatCurrency(price)} करें?`, `1. Updates **${addon.name}** price from ${formatCurrency(addon.price)} to **${formatCurrency(price)}**.`, `1. **${addon.name}** की नई कीमत **${formatCurrency(price)}** होगी।`, 'update_addon', 'Update Price', 'कीमत बदलें', { addonId: addon.id, name: addon.name, price }, '/menu?tab=addons');
    }
  }

  const delAddonMatch = rawQuery.match(/\bdelete\s+addon\s+["']?(.+?)["']?$/i);
  if (delAddonMatch && !/\baddon\s+group\b/.test(q)) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'ऐडऑन हटाने');
    const groups = await ipc<any[]>(window.electronAPI.menu.getAddonGroups());
    const allAddons = groups.flatMap((g) => g.addons || []);
    const addon = findBestMatch(allAddons, (a: any) => a.name, delAddonMatch[1]);
    if (addon) {
      return confirmRes('Delete Addon', 'ऐडऑन हटाएँ', `Delete Addon "${addon.name}"?`, `क्या ऐडऑन "${addon.name}" हटाएँ?`, `1. Removes addon **${addon.name}**.`, `1. ऐडऑन **${addon.name}** हटा दिया जाएगा।`, 'delete_addon', 'Delete Addon', 'हटाएँ', { addonId: addon.id, name: addon.name }, '/menu?tab=addons');
    }
  }

  const addonMatch = rawQuery.match(/\badd\s+addon\s+["']?(.+?)["']?\s+(?:at|for|₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)\s+(?:in|to|under)\s+["']?(.+?)["']?$/i);
  if (addonMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const groups = await ipc<any[]>(window.electronAPI.menu.getAddonGroups());
    const grp = findBestMatch(groups, (g) => g.name, addonMatch[3]);
    if (grp) {
      const name = addonMatch[1].trim();
      const price = Math.round(parseFloat(addonMatch[2]) * 100);
      return confirmRes('Menu Addon', 'नया ऐडऑन', `Add Addon "${name}" (${formatCurrency(price)}) to ${grp.name}?`, `क्या "${name}" ऐडऑन ${grp.name} में जोड़ें?`, `1. Adds **${name}** (${formatCurrency(price)}) inside **${grp.name}**.`, `1. **${grp.name}** में **${name}** (${formatCurrency(price)}) जोड़ा जाएगा।`, 'create_addon', 'Add Addon', 'ऐडऑन जोड़ें', { addonGroupId: grp.id, groupName: grp.name, name, price }, '/menu?tab=addons');
    }
  }

  const linkGrpMatch = rawQuery.match(/\b(link|unlink)\s+(?:addon\s+group\s+)?["']?(.+?)["']?\s+(?:to|from)\s+["']?(.+?)["']?$/i);
  if (linkGrpMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const isLink = linkGrpMatch[1].toLowerCase() === 'link';
    const [groups, items] = await Promise.all([
      ipc<any[]>(window.electronAPI.menu.getAddonGroups()),
      ipc<any[]>(window.electronAPI.menu.getItems()),
    ]);
    const grp = findBestMatch(groups, (g) => g.name, linkGrpMatch[2]);
    const dish = findBestMatch(items, (i) => i.name, linkGrpMatch[3]);
    if (grp && dish) {
      return confirmRes('Dish Addons Link', 'डिश ऐडऑन लिंक', `${isLink ? 'Link' : 'Unlink'} "${grp.name}" ${isLink ? 'to' : 'from'} ${dish.name}?`, `क्या "${grp.name}" को ${dish.name} से ${isLink ? 'जोड़ें' : 'हटाएँ'}?`, `1. ${isLink ? 'Attaches' : 'Detaches'} addon group **${grp.name}** on **${dish.name}**.`, `1. **${dish.name}** के लिए **${grp.name}** ${isLink ? 'जोड़ा' : 'हटाया'} जाएगा।`, 'link_addon_group', isLink ? 'Link Group' : 'Unlink Group', isLink ? 'लिंक करें' : 'हटाएँ', { menuItemId: dish.id, addonGroupId: grp.id, dishName: dish.name, groupName: grp.name, link: isLink }, '/menu?tab=addons');
    }
  }

  const createComboMatch = rawQuery.match(/\b(?:create|add)\s+(?:new\s+)?combo\s+["']?(.+?)["']?\s+(?:at|for|price|₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)(?:\s+with\s+(.+))?$/i);
  if (createComboMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'कॉम्बो बनाने');
    const name = createComboMatch[1].trim();
    const price = Math.round(parseFloat(createComboMatch[2]) * 100);
    const items: { menuItemId: number; quantity: number }[] = [];
    if (createComboMatch[3]) {
      const allMenu = await ipc<any[]>(window.electronAPI.menu.getItems());
      for (const part of createComboMatch[3].split(/[,&+]/)) {
        const m = findBestMatch(allMenu, (x) => x.name, part.trim());
        if (m) items.push({ menuItemId: m.id, quantity: 1 });
      }
    }
    return confirmRes('Create Combo', 'नया कॉम्बो', `Create Combo "${name}" at ${formatCurrency(price)}?`, `क्या कॉम्बो "${name}" (${formatCurrency(price)}) बनाएँ?`, `1. Creates combo **${name}** priced at **${formatCurrency(price)}**${items.length ? ` with **${items.length} dish(es)**` : ''}.`, `1. **${formatCurrency(price)}** में कॉम्बो **${name}** बनाया जाएगा।`, 'create_combo', 'Create Combo', 'कॉम्बो बनाएँ', { name, price, items }, '/menu?tab=combos');
  }

  const comboToggle = q.match(/\b(enable|activate|disable|deactivate)\s+combo\s+(.+)/);
  if (comboToggle) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'कॉम्बो बदलने');
    const combos = await ipc<any[]>(window.electronAPI.menu.getCombos());
    const combo = findBestMatch(combos, (c) => c.name, comboToggle[2]);
    if (combo) {
      const nextActive = /\b(enable|activate)\b/.test(comboToggle[1]);
      return confirmRes('Combo Menu', 'कॉम्बो मेनू', `${nextActive ? 'Enable' : 'Disable'} Combo "${combo.name}"?`, `क्या कॉम्बो "${combo.name}" ${nextActive ? 'चालू' : 'बंद'} करें?`, `1. Sets **${combo.name}** active status to **${nextActive ? 'Active' : 'Inactive'}**.`, `1. कॉम्बो **${combo.name}** को **${nextActive ? 'चालू' : 'बंद'}** किया जाएगा।`, 'toggle_combo_active', nextActive ? 'Enable Combo' : 'Disable Combo', nextActive ? 'चालू करें' : 'बंद करें', { comboId: combo.id, name: combo.name, isActive: nextActive }, '/menu?tab=combos');
    }
  }

  const delComboMatch = rawQuery.match(/^delete\s+combo\s+["']?(.+?)["']?$/i);
  if (delComboMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'कॉम्बो हटाने');
    const combos = await ipc<any[]>(window.electronAPI.menu.getCombos());
    const combo = findBestMatch(combos, (c) => c.name, delComboMatch[1]);
    if (combo) {
      return confirmRes('Delete Combo', 'कॉम्बो हटाएँ', `Delete Combo "${combo.name}"?`, `क्या कॉम्बो "${combo.name}" हटाएँ?`, `1. Deletes combo **${combo.name}**.`, `1. कॉम्बो **${combo.name}** हट जाएगा।`, 'delete_combo', 'Delete Combo', 'हटाएँ', { comboId: combo.id, name: combo.name }, '/menu?tab=combos');
    }
  }

  const renameDishMatch = rawQuery.match(/\brename\s+(?:dish|item)\s+["']?(.+?)["']?\s+to\s+["']?(.+?)["']?$/i);
  if (renameDishMatch) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const dish = findBestMatch(items, (i) => i.name, renameDishMatch[1]);
    if (dish) {
      const newName = renameDishMatch[2].trim();
      return confirmRes('Rename Dish', 'डिश नाम बदलें', `Rename "${dish.name}" → "${newName}"?`, `क्या "${dish.name}" का नाम "${newName}" रखें?`, `1. Updates dish display name on Billing & receipts.`, `1. मेनू व बिलिंग में **${dish.name}** का नाम **${newName}** हो जाएगा।`, 'rename_dish', 'Rename Dish', 'नाम बदलें', { itemId: dish.id, oldName: dish.name, newName }, '/menu');
    }
  }

  const vegToggleMatch = q.match(/\b(?:mark|set|make)\s+(.+?)\s+(?:as\s+)?(non-?veg|veg)\b/);
  if (vegToggleMatch && !/\btable\b/.test(q)) {
    if (!(await hasPerm('edit_menu'))) return deniedResult('Edit Menu', 'मेनू बदलने');
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const dish = findBestMatch(items, (i) => i.name, vegToggleMatch[1]);
    if (dish) {
      const isVeg = !/non/.test(vegToggleMatch[2]);
      return confirmRes('Dish Diet Tag', 'वेज / नॉन-वेज', `Mark "${dish.name}" as ${isVeg ? 'Veg' : 'Non-Veg'}?`, `क्या "${dish.name}" को ${isVeg ? 'Veg' : 'Non-Veg'} मार्क करें?`, `1. Sets dietary indicator for **${dish.name}** to **${isVeg ? 'Veg' : 'Non-Veg'}**.`, `1. **${dish.name}** को **${isVeg ? 'शाकाहारी (Veg)' : 'मांसाहारी (Non-Veg)'}** सेट किया जाएगा।`, 'toggle_dish_veg', `Set ${isVeg ? 'Veg' : 'Non-Veg'}`, `${isVeg ? 'Veg' : 'Non-Veg'} करें`, { itemId: dish.id, name: dish.name, isVeg }, '/menu');
    }
  }

  // 8. Inventory Create / Update, Recipes Create / Update / Delete, Supplier Update, PO Create / Cancel
  const createInvMatch = rawQuery.match(/\b(?:create|add)\s+(?:inventory|raw material|ingredient)\s+(?:item\s+)?(.+?)\s+(\d+(?:\.\d+)?)\s*(kg|g|l|ltr|ml|pcs|nos|packets?|bottles?)(?:\s+(?:min|minimum)\s+(\d+(?:\.\d+)?))?(?:\s+(?:cost|at|₹|rs\.?)\s*(\d+(?:\.\d+)?))?$/i);
  if (createInvMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Inventory', 'इन्वेंटरी जोड़ने');
    const name = createInvMatch[1].trim();
    const currentStock = parseFloat(createInvMatch[2]);
    const unit = createInvMatch[3].toLowerCase();
    const minStock = createInvMatch[4] ? parseFloat(createInvMatch[4]) : Math.max(1, Math.round(currentStock * 0.25));
    const costPerUnit = createInvMatch[5] ? Math.round(parseFloat(createInvMatch[5]) * 100) : 0;
    return confirmRes('Create Raw Material', 'नई कच्ची सामग्री', `Add Inventory "${name}" (${currentStock} ${unit})?`, `क्या सामग्री "${name}" (${currentStock} ${unit}) जोड़ें?`, `1. **Opening Stock:** ${currentStock} ${unit}\n2. **Min Alert:** ${minStock} ${unit} · **Unit Cost:** ${formatCurrency(costPerUnit)}`, `1. **शुरुआती स्टॉक:** ${currentStock} ${unit}\n2. **न्यूनतम सीमा:** ${minStock} ${unit} · **लागत:** ${formatCurrency(costPerUnit)}`, 'create_inventory_item', 'Create Material', 'सामग्री जोड़ें', { name, unit, currentStock, minStock, costPerUnit }, '/inventory');
  }

  const updateInvThresh = q.match(/\b(?:set|change|update)\s+(min stock|minimum stock|cost)\s+(?:of|for)\s+(.+?)\s+(?:to|at)\s+(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?)/);
  if (updateInvThresh) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Inventory', 'इन्वेंटरी बदलने');
    const inv = await ipc<any[]>(window.electronAPI.inventory.getAll());
    const item = findBestMatch(inv, (i) => i.name, updateInvThresh[2]);
    if (item) {
      const isCost = updateInvThresh[1].includes('cost');
      const val = parseFloat(updateInvThresh[3]);
      const data = isCost ? { costPerUnit: Math.round(val * 100) } : { minStock: val };
      return confirmRes('Update Inventory Rule', 'इन्वेंटरी सेटिंग', `Update ${isCost ? 'Cost' : 'Min Stock'} of ${item.name}?`, `क्या ${item.name} का ${isCost ? 'दाम' : 'न्यूनतम स्टॉक'} बदलें?`, `1. Sets **${item.name}** ${isCost ? `unit cost to **${formatCurrency(data.costPerUnit!)}**` : `min alert threshold to **${val} ${item.unit}**`}.`, `1. **${item.name}** अपडेट किया जाएगा।`, 'update_inventory_item', 'Save Update', 'अपडेट करें', { itemId: item.id, name: item.name, data }, '/inventory');
    }
  }

  const addRecipeMatch = q.match(/\b(?:add|update|set)\s+(?:recipe(?:\s+ingredient)?|ingredient)\s+(\d+(?:\.\d+)?)\s*(kg|g|l|ltr|ml|pcs|nos)\s+(?:of\s+)?(.+?)\s+(?:to|for|in)\s+(.+)$/);
  if (addRecipeMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Recipes', 'रेसिपी जोड़ने');
    const qty = parseFloat(addRecipeMatch[1]);
    const unit = addRecipeMatch[2];
    const [inv, menuItems] = await Promise.all([
      ipc<any[]>(window.electronAPI.inventory.getAll()),
      ipc<any[]>(window.electronAPI.menu.getItems()),
    ]);
    const ing = findBestMatch(inv, (i) => i.name, addRecipeMatch[3]);
    const dish = findBestMatch(menuItems, (m) => m.name, addRecipeMatch[4]);
    if (ing && dish) {
      const existingRecs = await ipc<any[]>(window.electronAPI.recipes.getByItem(dish.id)).catch(() => []);
      const existing = existingRecs.find((r) => r.inventoryItemId === ing.id);
      if (existing) {
        return confirmRes('Dish Recipe', 'डिश रेसिपी', `Update ${ing.name} → ${qty} ${unit} in ${dish.name}?`, `क्या ${dish.name} रेसिपी में ${ing.name} (${qty} ${unit}) अपडेट करें?`, `1. Updates existing recipe link for **${ing.name}** in **${dish.name}** to **${qty} ${unit}**.`, `1. **${dish.name}** की रेसिपी में **${ing.name}** बदलकर **${qty} ${unit}** होगा।`, 'update_recipe_ingredient', 'Update Recipe', 'अपडेट करें', { recipeId: existing.id, dishName: dish.name, ingredientName: ing.name, quantityUsed: qty, unit }, '/inventory?tab=recipes');
      }
      return confirmRes('Dish Recipe', 'डिश रेसिपी', `Link ${qty} ${unit} ${ing.name} → ${dish.name}?`, `क्या ${dish.name} में ${qty} ${unit} ${ing.name} जोड़ें?`, `1. Auto-deducts **${qty} ${unit}** of **${ing.name}** whenever **1× ${dish.name}** is sold.`, `1. **${dish.name}** बिकने पर **${qty} ${unit} ${ing.name}** स्टॉक से स्वतः कम होगा।`, 'add_recipe_ingredient', 'Save Recipe Link', 'रेसिपी जोड़ें', { menuItemId: dish.id, dishName: dish.name, inventoryItemId: ing.id, ingredientName: ing.name, quantityUsed: qty, unit }, '/inventory?tab=recipes');
    }
  }

  const remRecipeMatch = q.match(/\bremove\s+(.+?)\s+from\s+(.+?)\s+recipe\b/);
  if (remRecipeMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Recipes', 'रेसिपी बदलने');
    const menuItems = await ipc<any[]>(window.electronAPI.menu.getItems());
    const dish = findBestMatch(menuItems, (m) => m.name, remRecipeMatch[2]);
    if (dish) {
      const recs = await ipc<any[]>(window.electronAPI.recipes.getByItem(dish.id));
      const rec = findBestMatch(recs, (r) => r.ingredientName || r.ingredient_name || '', remRecipeMatch[1]);
      if (rec) {
        return confirmRes('Dish Recipe', 'डिश रेसिपी', `Remove ${rec.ingredientName || rec.ingredient_name} from ${dish.name} Recipe?`, `क्या ${dish.name} रेसिपी से सामग्री हटाएँ?`, `1. Removes ingredient **${rec.ingredientName || rec.ingredient_name}** from **${dish.name}**.`, `1. **${dish.name}** की रेसिपी से यह सामग्री हट जाएगी।`, 'remove_recipe_ingredient', 'Remove Ingredient', 'सामग्री हटाएँ', { recipeId: rec.id, dishName: dish.name, ingredientName: rec.ingredientName || rec.ingredient_name }, '/inventory?tab=recipes');
      }
    }
  }

  const updSupMatch = rawQuery.match(/\bupdate\s+supplier\s+(.+?)\s+phone\s+(?:to\s+)?([+\d\s-]{8,15})$/i);
  if (updSupMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Inventory', 'सप्लायर बदलने');
    const sups = await ipc<any[]>(window.electronAPI.suppliers.getAll());
    const sup = findBestMatch(sups, (s) => s.name, updSupMatch[1]);
    if (sup) {
      const phone = updSupMatch[2].trim();
      return confirmRes('Suppliers', 'सप्लायर अपडेट', `Update ${sup.name} Phone → ${phone}?`, `क्या ${sup.name} का नंबर ${phone} करें?`, `1. Sets phone for supplier **${sup.name}** to \`${phone}\`.`, `1. **${sup.name}** का फ़ोन नंबर \`${phone}\` सेव होगा।`, 'update_supplier', 'Save Phone', 'नंबर सेव करें', { supplierId: sup.id, name: sup.name, data: { phone } }, '/inventory?tab=suppliers');
    }
  }

  const createPoMatch = rawQuery.match(/\b(?:create|order)\s+(?:purchase order|po)\s+(?:of\s+)?(\d+(?:\.\d+)?)\s*(?:kg|g|l|ltr|ml|pcs|nos)?\s+(.+?)\s+(?:from|via)\s+(.+)$/i);
  if (createPoMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Purchase Orders', 'PO बनाने');
    const [inv, sups] = await Promise.all([
      ipc<any[]>(window.electronAPI.inventory.getAll()),
      ipc<any[]>(window.electronAPI.suppliers.getAll()),
    ]);
    const qty = parseFloat(createPoMatch[1]);
    const ing = findBestMatch(inv, (i) => i.name, createPoMatch[2]);
    const sup = findBestMatch(sups, (s) => s.name, createPoMatch[3]);
    if (ing && sup) {
      return confirmRes(
        'Purchase Order',
        'नया परचेज़ ऑर्डर',
        `Create PO: ${qty} ${ing.unit} ${ing.name} from ${sup.name}?`,
        `क्या ${sup.name} से ${qty} ${ing.unit} ${ing.name} का PO बनाएँ?`,
        `1. Creates PO for **${qty} ${ing.unit} ${ing.name}** from **${sup.name}**.`,
        `1. **${sup.name}** से **${qty} ${ing.unit} ${ing.name}** का Purchase Order बनेगा।`,
        'create_purchase_order',
        'Create PO',
        'PO बनाएँ',
        { supplierId: sup.id, supplierName: sup.name, items: [{ inventoryItemId: ing.id, quantity: qty, unitCost: ing.costPerUnit ?? 0 }] },
        '/inventory?tab=purchaseOrders'
      );
    }
  }

  const cancelPoMatch = q.match(/\bcancel\s+(?:purchase order|po)\s*#?(\d+|[a-z0-9-]+)\b/);
  if (cancelPoMatch) {
    if (!(await hasPerm('manage_inventory'))) return deniedResult('Manage Purchase Orders', 'PO कैंसल करने');
    const pos = await ipc<any[]>(window.electronAPI.purchaseOrders.getAll());
    const tok = cancelPoMatch[1];
    const po = pos.find((p) => String(p.id) === tok || normStr(p.poNumber || p.po_number || '').includes(tok));
    if (po && po.status !== 'received' && po.status !== 'cancelled') {
      return confirmRes('Purchase Order', 'परचेज़ ऑर्डर', `Cancel Purchase Order ${po.poNumber || `#${po.id}`}?`, `क्या PO ${po.poNumber || `#${po.id}`} कैंसल करें?`, `1. Marks PO **${po.poNumber || `#${po.id}`}** as **Cancelled**.`, `1. PO **${po.poNumber || `#${po.id}`}** कैंसल हो जाएगा।`, 'cancel_purchase_order', 'Cancel PO', 'PO कैंसल करें', { poId: po.id, poNumber: po.poNumber || `#${po.id}` }, '/inventory?tab=purchaseOrders');
    }
  }

  // 9. Customer update, Offer delete, Staff Create/Delete/Role Change
  const updCustMatch = rawQuery.match(/\bupdate\s+customer\s+(.+?)\s+phone\s+(?:to\s+)?([6-9]\d{9}|\d{10})$/i);
  if (updCustMatch) {
    if (!(await hasPerm('manage_customers'))) return deniedResult('Manage Customers', 'ग्राहक बदलने');
    const all = await ipc<any[]>(window.electronAPI.customers.getAll());
    const cust = findBestMatch(all, (c) => `${c.name} ${c.phone}`, updCustMatch[1]);
    if (cust) {
      const phone = updCustMatch[2].trim();
      return confirmRes('Customer CRM', 'ग्राहक अपडेट', `Update ${cust.name} Phone → ${phone}?`, `क्या ${cust.name} का नंबर बदलें?`, `1. Updates **${cust.name}** phone to \`${phone}\`.`, `1. **${cust.name}** का नया फ़ोन \`${phone}\` होगा।`, 'update_customer', 'Update Phone', 'अपडेट करें', { customerId: cust.id, name: cust.name, data: { phone } }, '/customers');
    }
  }

  const deductPtsMatch = q.match(/(?:deduct|redeem|remove)\s+(\d+)\s+(?:loyalty\s+)?(?:points?|coins?)\s+(?:from|of)\s+(.+)/);
  if (deductPtsMatch) {
    if (!(await hasPerm('manage_customers'))) return deniedResult('Manage Customers', 'ग्राहक लॉयल्टी बदलने');
    const pts = parseInt(deductPtsMatch[1], 10);
    const all = await ipc<any[]>(window.electronAPI.customers.getAll());
    const cust = findBestMatch(all, (c) => `${c.name} ${c.phone}`, deductPtsMatch[2]);
    if (cust && pts > 0) {
      const avail = cust.loyaltyPoints ?? 0;
      if (pts > avail) {
        return instantRes('Loyalty Balance', 'कॉइन्स बैलेंस', `Only ${avail} Coins Available`, `केवल ${avail} कॉइन्स उपलब्ध`, `1. **${cust.name}** has **${avail} coins**, cannot deduct **${pts}**.`, `1. **${cust.name}** के पास केवल **${avail} कॉइन्स** हैं।`, '/customers');
      }
      return confirmRes('Customer Loyalty', 'ग्राहक कॉइन्स', `Deduct ${pts} Coins from ${cust.name}?`, `क्या ${cust.name} से ${pts} कॉइन्स काटें?`, `1. New balance after deduction: **${avail - pts} coins**.`, `1. नया बैलेंस: **${avail - pts} कॉइन्स**।`, 'add_customer_points', `Deduct ${pts} Coins`, `${pts} कॉइन्स काटें`, { customerId: cust.id, name: cust.name, points: -pts }, '/customers');
    }
  }

  const createStaffMatch = rawQuery.match(/\b(?:add|create)\s+staff\s+([a-zA-Z\s]{2,24})\s+(admin|manager|cashier|waiter|chef)(?:\s+(?:pin)\s+(\d{4,6}))?(?:\s+(?:phone)\s+([+\d\s-]{8,15}))?$/i);
  if (createStaffMatch) {
    if (!(await hasPerm('manage_staff'))) return deniedResult('Manage Staff', 'स्टाफ जोड़ने');
    const name = createStaffMatch[1].trim();
    const roleName = createStaffMatch[2].toLowerCase();
    const pin = createStaffMatch[3];
    if (!pin) {
      return instantRes('Add Staff', 'स्टाफ जोड़ें', 'Include a 4-Digit Login PIN', '4-अंकीय लॉगिन PIN भी लिखें', `1. Specify a login PIN, e.g. \`add staff ${name} ${roleName} pin 4567\`.`, `1. कृपया PIN लिखें, जैसे: \`add staff ${name} ${roleName} pin 4567\`।`, '/staff');
    }
    const roles = await ipc<any[]>(window.electronAPI.settings.getRoles());
    const roleObj = roles.find((r) => r.name.toLowerCase() === roleName);
    if (roleObj) {
      return confirmRes('Create Staff', 'नया स्टाफ', `Add Staff "${name}" (${roleObj.name})?`, `क्या स्टाफ "${name}" (${roleObj.name}) जोड़ें?`, `1. Creates account **${name}** with role **${roleObj.name}** and PIN \`****\`.`, `1. **${name}** (${roleObj.name}) का नया स्टाफ अकाउंट बनेगा।`, 'create_staff', 'Create Staff', 'स्टाफ जोड़ें', { name, roleId: roleObj.id, roleName: roleObj.name, pin, phone: createStaffMatch[4]?.trim() || '' }, '/staff');
    }
  }

  const roleMatch = rawQuery.match(/\b(?:change|set|update)\s+(.+?)\s+role\s+(?:to|as)\s+(admin|manager|cashier|waiter|chef)$/i);
  if (roleMatch) {
    if (!(await hasPerm('manage_staff'))) return deniedResult('Manage Staff', 'स्टाफ रोल बदलने');
    const [staffList, roles] = await Promise.all([
      ipc<any[]>(window.electronAPI.staff.getAll()),
      ipc<any[]>(window.electronAPI.settings.getRoles()),
    ]);
    const member = findBestMatch(staffList, (s) => s.name, roleMatch[1]);
    const roleObj = roles.find((r) => r.name.toLowerCase() === roleMatch[2].toLowerCase());
    if (member && roleObj) {
      if (member.roleId === 1 && roleObj.id !== 1) {
        const activeAdmins = staffList.filter((s) => s.isActive && s.roleId === 1);
        if (activeAdmins.length <= 1) {
          return instantRes('Staff Safety Guard', 'स्टाफ सुरक्षा', 'Cannot Demote Last Admin', 'आखिरी Admin का रोल नहीं बदल सकते', `1. **${member.name}** is the only active Admin.`, `1. **${member.name}** एकमात्र सक्रिय Admin हैं।`, '/staff');
        }
      }
      return confirmRes('Staff Role', 'स्टाफ रोल', `Change ${member.name} Role → ${roleObj.name}?`, `क्या ${member.name} का रोल ${roleObj.name} करें?`, `1. Updates **${member.name}** permissions to **${roleObj.name}**.`, `1. **${member.name}** का रोल **${roleObj.name}** कर दिया जाएगा।`, 'update_staff_role', `Set ${roleObj.name}`, 'रोल बदलें', { staffId: member.id, staffName: member.name, roleId: roleObj.id, roleName: roleObj.name }, '/staff');
    }
  }

  const delStaffMatch = q.match(/^(?:delete|remove)\s+staff\s+(.+)$/);
  if (delStaffMatch) {
    if (!(await hasPerm('manage_staff'))) return deniedResult('Manage Staff', 'स्टाफ हटाने');
    const staffList = await ipc<any[]>(window.electronAPI.staff.getAll());
    const member = resolveStaffMember(staffList, delStaffMatch[1]);
    if (member) {
      if (member.roleId === 1) {
        const activeAdmins = staffList.filter((s) => s.isActive && s.roleId === 1);
        if (activeAdmins.length <= 1) {
          return instantRes('Staff Safety Guard', 'स्टाफ सुरक्षा', 'Cannot Delete Last Admin', 'आखिरी Admin नहीं हट सकते', `1. **${member.name}** is the only active Admin.`, `1. **${member.name}** एकमात्र सक्रिय Admin हैं।`, '/staff');
        }
      }
      return confirmRes('Deactivate / Remove Staff', 'स्टाफ हटाएँ', `Remove Staff "${member.name}"?`, `क्या स्टाफ "${member.name}" को हटाएँ?`, `1. Marks **${member.name}** inactive and disables their login PIN.`, `1. **${member.name}** निष्क्रिय हो जाएंगे और PIN काम नहीं करेगा।`, 'delete_staff', 'Remove Staff', 'हटाएँ', { staffId: member.id, staffName: member.name }, '/staff');
    }
  }

  const delOfferMatch = rawQuery.match(/^delete\s+(?:offer|coupon|promo)\s+["']?(.+?)["']?$/i);
  if (delOfferMatch) {
    if (!(await hasPerm('manage_offers'))) return deniedResult('Manage Offers', 'ऑफर हटाने');
    const offers = await ipc<any[]>(window.electronAPI.offers.getAll());
    const offer = findBestMatch(offers, (o) => `${o.name} ${o.promoCode ?? ''}`, delOfferMatch[1]);
    if (offer) {
      return confirmRes('Delete Offer', 'ऑफर हटाएँ', `Delete Offer "${offer.name}"?`, `क्या ऑफर "${offer.name}" हटाएँ?`, `1. Permanently removes offer **${offer.name}**.`, `1. ऑफर **${offer.name}** हमेशा के लिए हट जाएगा।`, 'delete_offer', 'Delete Offer', 'ऑफर हटाएँ', { offerId: offer.id, offerName: offer.name }, '/settings?section=offers');
    }
  }

  // 10. WhatsApp, QR Menu slug/export, Kitchen LAN start/stop, & Additional Settings Values
  if (/\b(connect|initialize|start)\s+whatsapp\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Manage Settings', 'व्हाट्सऐप जोड़ने');
    return confirmRes('WhatsApp Integration', 'व्हाट्सऐप कनेक्ट', 'Initialize WhatsApp Client?', 'क्या व्हाट्सऐप कनेक्शन शुरू करें?', '1. Starts background WhatsApp Web client; scan QR in **Settings** if not linked yet.', '1. व्हाट्सऐप क्लाइंट शुरू होगा; पहली बार **Settings** में QR स्कैन करें।', 'whatsapp_init', 'Start WhatsApp', 'व्हाट्सऐप शुरू करें', {}, '/settings?section=billing');
  }
  if (/\bdisconnect\s+whatsapp\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Manage Settings', 'व्हाट्सऐप बंद करने');
    return confirmRes('WhatsApp Integration', 'व्हाट्सऐप डिस्कनेक्ट', 'Disconnect WhatsApp Session?', 'क्या व्हाट्सऐप डिस्कनेक्ट करें?', '1. Signs out from linked WhatsApp Web session.', '1. जुड़ा हुआ व्हाट्सऐप सेशन लॉगआउट हो जाएगा।', 'whatsapp_disconnect', 'Disconnect', 'डिस्कनेक्ट करें', {}, '/settings?section=billing');
  }

  const waSendMatch = q.match(/\bsend\s+bill\s+#?(\d+)\s+(?:to\s+)?(\d{10})\s+(?:on|via)\s+whatsapp\b/);
  if (waSendMatch) {
    return confirmRes('WhatsApp Receipt', 'व्हाट्सऐप बिल भेजें', `Send Bill #${waSendMatch[1]} to ${waSendMatch[2]}?`, `क्या बिल #${waSendMatch[1]} नंबर ${waSendMatch[2]} पर भेजें?`, `1. Sends digital receipt of Order **#${waSendMatch[1]}** to **${waSendMatch[2]}** via WhatsApp.`, `1. ऑर्डर **#${waSendMatch[1]}** का बिल **${waSendMatch[2]}** पर व्हाट्सऐप होगा।`, 'whatsapp_send_bill', 'Send on WhatsApp', 'व्हाट्सऐप भेजें', { orderId: parseInt(waSendMatch[1], 10), phone: waSendMatch[2] }, '/reports');
  }

  const qrSlugMatch = rawQuery.match(/\b(?:set|change|update)\s+qr\s+(?:menu\s+)?slug\s+(?:to|as)\s+([a-z0-9-]{3,40})$/i);
  if (qrSlugMatch) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Manage QR Menu', 'QR स्लग बदलने');
    const slug = qrSlugMatch[1].toLowerCase().trim();
    return confirmRes('QR Menu Link', 'QR मेनू लिंक', `Set QR Menu Slug to "${slug}"?`, `क्या QR मेनू स्लग "${slug}" सेट करें?`, `1. Saves \`qr_menu_customer_slug\` = \`${slug}\` for QR Digital Menu.`, `1. QR डिजिटल मेनू का स्लग \`${slug}\` सेव होगा।`, 'qr_save_setting', 'Save Slug', 'स्लग सेव करें', { settings: { qr_menu_customer_slug: slug }, summary: `qr_menu_customer_slug = ${slug}` }, '/qr-menu');
  }

  if (/\bexport\s+(?:firebase|qr)\s+menu\b/.test(q)) {
    if (!(await hasPerm('manage_settings')) && !(await hasPerm('edit_menu'))) return deniedResult('Export QR Menu', 'QR मेनू एक्सपोर्ट करने');
    return confirmRes('QR Menu Export', 'QR मेनू एक्सपोर्ट', 'Export QR Firebase Menu File?', 'क्या QR मेनू फ़ाइल एक्सपोर्ट करें?', '1. Generates hosted JSON payload for your QR digital menu.', '1. QR डिजिटल मेनू का एक्सपोर्ट तैयार किया जाएगा।', 'qr_export_menu', 'Export QR Menu', 'एक्सपोर्ट करें', {}, '/qr-menu');
  }

  if (/\b(start|stop)\s+kitchen\s+server\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Network Settings', 'किचन सर्वर बदलने');
    const start = /\bstart\b/.test(q);
    return confirmRes('Kitchen LAN Server', 'किचन सर्वर', `${start ? 'Start' : 'Stop'} Kitchen HTTP Server?`, `क्या किचन सर्वर ${start ? 'चालू' : 'बंद'} करें?`, `1. Calls Kitchen LAN server **${start ? 'Start' : 'Stop'}** directly.`, `1. किचन LAN सर्वर **${start ? 'चालू' : 'बंद'}** होगा।`, 'toggle_kitchen_server', start ? 'Start Server' : 'Stop Server', start ? 'चालू करें' : 'बंद करें', { start }, '/settings?section=kitchen_network');
  }

  // Value settings (UPI ID, prefixes, paper width with mm, default tax rate, default order type)
  if (/\b(disable|turn off)\s+cancel(?:lation)?\s+password\b/.test(q)) {
    return {
      handled: true,
      moduleEn: 'Protected Security Setting',
      moduleHi: 'सुरक्षित सेटिंग',
      titleEn: 'Master Password Required in Settings',
      titleHi: 'Settings में मास्टर पासवर्ड जरूरी है',
      bodyEn: 'Disabling **Cancellation Password Check** requires entering your master password directly inside **Settings → Billing & Cancellation**.',
      bodyHi: '**Cancellation Password Check** बंद करने के लिए **Settings** में मास्टर पासवर्ड दर्ज करना आवश्यक है।',
      route: '/settings?section=billing',
    };
  }

  const extraBoolMap = [
    { re: /\bwhatsapp\s+bill(?:s|ing)?\b|\bwhatsapp\s+feature\b/, key: 'whatsapp_enabled', storageKey: 'whatsapp_enabled', labelEn: 'WhatsApp Billing', labelHi: 'व्हाट्सऐप बिलिंग' },
    { re: /\bdynamic\s+qr\b|\bupi\s+qr\b/, key: 'dynamic_qr_bill', storageKey: 'dynamic_qr_bill', labelEn: 'Dynamic UPI QR on Bill', labelHi: 'बिल पर UPI QR' },
    { re: /\btax\s+inclusive\b/, key: 'tax_inclusive', storageKey: 'tax_inclusive', labelEn: 'Tax-Inclusive Pricing', labelHi: 'टैक्स-इनक्लूसिव दाम' },
    { re: /\bmulti[- ]station\s+kot\b/, key: 'multi_station_kot_printing', storageKey: 'multi_station_kot_printing', labelEn: 'Multi-Station KOT Printing', labelHi: 'मल्टी-स्टेशन KOT प्रिंटिंग' },
    { re: /\bcancel(?:lation)?\s+password\b/, key: 'require_cancel_password', storageKey: 'require_cancel_password', labelEn: 'Cancellation Password Check', labelHi: 'कैंसलेशन पासवर्ड चेक' },
  ];
  if (/\b(enable|disable|turn on|turn off)\b/.test(q)) {
    const m = extraBoolMap.find((x) => x.re.test(q));
    if (m) {
      if (!(await hasPerm('manage_settings'))) return deniedResult('Manage Settings', 'सेटिंग्स बदलने');
      const nextBool = /\b(enable|turn on)\b/.test(q) && !/\b(disable|turn off)\b/.test(q);
      return confirmRes('POS Setting', 'POS सेटिंग', `${nextBool ? 'Enable' : 'Disable'} ${m.labelEn}?`, `क्या ${m.labelHi} ${nextBool ? 'चालू' : 'बंद'} करें?`, `1. Sets **${m.labelEn}** to **${nextBool ? 'ON' : 'OFF'}**.`, `1. **${m.labelHi}** अब **${nextBool ? 'चालू' : 'बंद'}** होगा।`, 'set_setting_value', nextBool ? 'Turn ON' : 'Turn OFF', nextBool ? 'चालू करें' : 'बंद करें', { ...m, category: 'general', value: String(nextBool), nextBool }, '/settings');
    }
  }

  const valSetters: { re: RegExp; key: string; alsoKey?: string; labelEn: string; labelHi: string; transform?: (v: string) => string }[] = [
    { re: /\b(?:set|change|update)\s+upi\s+id\s+(?:to|as)\s+([a-z0-9._-]+@[a-z0-9.-]+)/i, key: 'upi_id', labelEn: 'UPI ID', labelHi: 'UPI ID' },
    { re: /\b(?:set|change|update)\s+(?:bill|order)\s+prefix\s+(?:to|as)\s+([a-z0-9-]{1,10})/i, key: 'order_prefix', alsoKey: 'bill_prefix', labelEn: 'Order Prefix', labelHi: 'बिल प्रीफ़िक्स', transform: (v) => v.toUpperCase() },
    { re: /\b(?:set|change|update)\s+kot\s+prefix\s+(?:to|as)\s+([a-z0-9-]{1,10})/i, key: 'kot_prefix', labelEn: 'KOT Prefix', labelHi: 'KOT प्रीफ़िक्स', transform: (v) => v.toUpperCase() },
    { re: /\b(?:set|change|update)\s+paper\s+width\s+(?:to|as)\s+(58|80)\s*(?:mm)?/i, key: 'paper_width', labelEn: 'Printer Paper Width', labelHi: 'प्रिंटर पेपर चौड़ाई', transform: (v) => `${v}mm` },
    { re: /\b(?:set|change|update)\s+default\s+tax\s+(?:rate\s+)?(?:to|as)\s+(\d+(?:\.\d+)?)\s*%?/i, key: 'default_tax_rate', labelEn: 'Default GST %', labelHi: 'डिफ़ॉल्ट GST %' },
    { re: /\b(?:set|change|update)\s+default\s+order\s+type\s+(?:to|as)\s+(dine_in|dine in|takeaway|delivery)/i, key: 'default_order_type', labelEn: 'Default Order Type', labelHi: 'डिफ़ॉल्ट ऑर्डर प्रकार', transform: (v) => (v.includes('dine') ? 'dine_in' : v.toLowerCase()) },
  ];
  for (const s of valSetters) {
    const m = rawQuery.match(s.re);
    if (m) {
      if (!(await hasPerm('manage_settings'))) return deniedResult('Manage Settings', 'सेटिंग्स बदलने');
      const val = s.transform ? s.transform(m[1].trim()) : m[1].trim();
      return confirmRes('POS Configuration', 'POS सेटिंग', `Set ${s.labelEn} → "${val}"?`, `क्या ${s.labelHi} "${val}" सेट करें?`, `1. Saves \`${s.key}\` = **${val}**.`, `1. \`${s.key}\` को **${val}** पर सेव किया जाएगा।`, 'set_setting_value', 'Save Setting', 'सेव करें', { key: s.key, alsoKey: s.alsoKey, category: 'general', labelEn: s.labelEn, labelHi: s.labelHi, value: val, rawValueMode: true }, '/settings?section=billing');
    }
  }

  return { handled: false };
}

export async function executeExtendedAction(
  action: AgentActionSpec
): Promise<{ titleEn: string; titleHi: string; bodyEn: string; bodyHi: string; route?: string } | null> {
  const p = action.payload;

  switch (action.kind) {
    case 'clear_cart_discount': {
      useBillingStore.getState().applyDiscount(null);
      if (p.orderId) {
        await ipc(window.electronAPI.orders.applyDiscount(p.orderId, null));
      }
      return { titleEn: 'Discount Cleared', titleHi: 'डिस्काउंट हटाया गया', bodyEn: `Removed discount. New Grand Total: **${formatCurrency(useBillingStore.getState().getGrandTotal())}**.`, bodyHi: `डिस्काउंट हटाकर नई राशि: **${formatCurrency(useBillingStore.getState().getGrandTotal())}**।`, route: '/billing' };
    }
    case 'set_parcel_name': {
      await ipc(window.electronAPI.orders.updateParcelName(p.orderId, p.parcelName));
      useBillingStore.getState().setParcelName(p.parcelName);
      return { titleEn: `Parcel Name → ${p.parcelName}`, titleHi: `पार्सल नाम → ${p.parcelName}`, bodyEn: `Updated Order **#${p.orderId}** label to **${p.parcelName}**.`, bodyHi: `ऑर्डर **#${p.orderId}** का पार्सल नाम **${p.parcelName}** हो गया।`, route: '/billing' };
    }
    case 'attach_customer': {
      await ipc(window.electronAPI.orders.updateCustomer(p.orderId, p.customerId));
      useBillingStore.getState().setCustomer(p.customerId);
      return { titleEn: `Linked ${p.name}`, titleHi: `${p.name} जोड़े गए`, bodyEn: `Attached customer **${p.name}** to Order **#${p.orderId}**.`, bodyHi: `ग्राहक **${p.name}** को ऑर्डर **#${p.orderId}** से जोड़ दिया गया है।`, route: '/billing' };
    }
    case 'add_items_to_table_order': {
      const user = useAuthStore.getState().currentUser;
      const itemPayload = {
        menuItemId: p.dish.id,
        variationId: null,
        addonIds: [],
        name: p.dish.name,
        quantity: p.qty,
        unitPrice: p.dish.basePrice,
        taxRate: p.dish.taxRate ?? 5,
        notes: '',
      };
      if (p.orderId) {
        await ipc(window.electronAPI.orders.addItems(p.orderId, [itemPayload]));
      } else {
        await ipc(window.electronAPI.orders.create({
          orderType: 'dine_in',
          tableId: p.tableId,
          staffId: user?.id ?? 1,
          items: [itemPayload],
        }));
      }
      return { titleEn: `Added ${p.qty}× ${p.dish.name} to ${p.tableName}`, titleHi: `${p.tableName} पर ${p.qty}× ${p.dish.name} जुड़ा`, bodyEn: `Saved **${p.qty}× ${p.dish.name}** onto **${p.tableName}**.`, bodyHi: `**${p.tableName}** के ऑर्डर में **${p.qty}× ${p.dish.name}** जुड़ गया।`, route: `/billing?tableId=${p.tableId}` };
    }
    case 'remove_order_item': {
      const staffId = useAuthStore.getState().currentUser?.id;
      await ipc(window.electronAPI.orders.removeItem(p.orderId, p.orderItemId, 'Removed via Assistant', staffId));
      return { titleEn: `Removed ${p.itemName} from ${p.tableName}`, titleHi: `${p.tableName} से ${p.itemName} हटाया गया`, bodyEn: `Voided **${p.itemName}** from **${p.tableName}**.`, bodyHi: `**${p.tableName}** के ऑर्डर से **${p.itemName}** हटा दिया गया है।`, route: '/billing' };
    }
    case 'split_table_bill': {
      const newOrd = await ipc<any>(window.electronAPI.orders.splitBill(p.orderId, p.itemIds, p.targetTableId));
      return { titleEn: `Split ${p.itemName} → #${newOrd?.orderNumber || 'New Bill'}`, titleHi: `${p.itemName} अलग बिल में हुआ`, bodyEn: `Split **${p.itemName}** from **${p.sourceName}** into a separate bill.`, bodyHi: `**${p.sourceName}** से **${p.itemName}** अलग बिल में स्प्लिट हो गया।`, route: '/tables' };
    }
    case 'print_bill_receipt': {
      const rest = await ipc<any>(window.electronAPI.settings.getRestaurant()).catch(() => null);
      const receiptText = buildSimpleReceiptText(rest, p.order);
      await ipc(window.electronAPI.bill.printReceipt(receiptText, { orderNo: String(p.order.orderNumber), amount: p.order.grandTotal }));
      return { titleEn: `Printed Bill #${p.order.orderNumber}`, titleHi: `बिल #${p.order.orderNumber} प्रिंट हुआ`, bodyEn: `Sent receipt **#${p.order.orderNumber}** to printer.`, bodyHi: `बिल **#${p.order.orderNumber}** प्रिंटर पर भेजा गया।`, route: '/billing' };
    }
    case 'pay_order': {
      await ipc(window.electronAPI.payments.create({
        orderId: p.orderId,
        payments: [{ mode: p.mode, amount: p.amount }],
        tip: 0,
      }));
      if (useBillingStore.getState().currentOrderId === p.orderId) {
        useBillingStore.getState().clearCart();
      }
      return { titleEn: `Order #${p.orderNumber} Paid`, titleHi: `ऑर्डर #${p.orderNumber} का पेमेंट पूरा`, bodyEn: `Settled **${formatCurrency(p.amount)}** via **${String(p.mode).toUpperCase()}**.`, bodyHi: `**${String(p.mode).toUpperCase()}** से **${formatCurrency(p.amount)}** का पेमेंट दर्ज हो गया है।`, route: '/reports?tab=order_history' };
    }
    case 'mark_all_ready_served': {
      let count = 0;
      for (const id of p.kotIds as number[]) {
        await useKOTStore.getState().updateKOTStatus(id, KOTStatus.SERVED);
        count += 1;
      }
      return { titleEn: `Marked ${count} KOTs Served`, titleHi: `${count} KOT Served हुए`, bodyEn: `Moved **${count} Ready ticket(s)** to Served.`, bodyHi: `**${count} Ready टिकट** को Served मार्क कर दिया गया है।`, route: '/kitchen' };
    }
    case 'test_print': {
      if (p.target === 'kot') await ipc(window.electronAPI.kot.testPrint());
      else await ipc(window.electronAPI.bill.testPrint());
      return { titleEn: `${p.target === 'kot' ? 'KOT' : 'Bill'} Test Print Sent`, titleHi: `${p.target === 'kot' ? 'KOT' : 'बिल'} टेस्ट प्रिंट भेजा गया`, bodyEn: `Check your **${p.target}** thermal printer for the test receipt.`, bodyHi: `कृपया **${p.target}** प्रिंटर में टेस्ट रसीद जांचें।`, route: '/settings?section=printer' };
    }
    case 'rename_floor': {
      await ipc(window.electronAPI.tables.updateFloor(p.floorId, p.newName));
      return { titleEn: `Floor Renamed to "${p.newName}"`, titleHi: `फ़्लोर का नया नाम "${p.newName}"`, bodyEn: `Renamed **${p.oldName}** → **${p.newName}**.`, bodyHi: `**${p.oldName}** का नाम **${p.newName}** कर दिया गया है।`, route: '/tables' };
    }
    case 'update_table': {
      await ipc(window.electronAPI.tables.update(p.tableId, p.data));
      return { titleEn: `Updated Table ${p.oldName}`, titleHi: `टेबल ${p.oldName} अपडेट हुई`, bodyEn: `Saved table update on **${p.oldName}**.`, bodyHi: `टेबल **${p.oldName}** की जानकारी अपडेट हो गई है।`, route: '/tables' };
    }
    case 'clean_dirty_tables': {
      for (const id of p.tableIds as number[]) {
        await ipc(window.electronAPI.tables.updateStatus(id, 'free'));
      }
      return { titleEn: `Cleaned ${(p.tableIds as number[]).length} Tables`, titleHi: `${(p.tableIds as number[]).length} टेबल्स साफ़ हुईं`, bodyEn: `All **${(p.tableIds as number[]).length}** dirty tables are now **FREE**.`, bodyHi: `सभी **${(p.tableIds as number[]).length}** टेबल्स अब **FREE** हैं।`, route: '/tables' };
    }
    case 'delete_empty_table': {
      await ipc(window.electronAPI.tables.delete(p.tableId));
      return { titleEn: `Deleted Table ${p.name}`, titleHi: `टेबल ${p.name} हटाई गई`, bodyEn: `Removed **${p.name}** from Tables.`, bodyHi: `**${p.name}** हटा दी गई है।`, route: '/tables' };
    }
    case 'delete_empty_floor': {
      await ipc(window.electronAPI.tables.deleteFloor(p.floorId));
      return { titleEn: `Deleted Floor "${p.name}"`, titleHi: `फ़्लोर "${p.name}" हटाया गया`, bodyEn: `Removed floor **${p.name}**.`, bodyHi: `फ़्लोर **${p.name}** हटा दिया गया है।`, route: '/tables' };
    }
    case 'create_variation': {
      await ipc(window.electronAPI.menu.createVariation({ menuItemId: p.menuItemId, name: p.name, priceDelta: p.priceDelta, isDefault: false }));
      return { titleEn: `Added Variation "${p.name}"`, titleHi: `वेरिएशन "${p.name}" जुड़ा`, bodyEn: `Added **${p.name}** variation to **${p.dishName}**.`, bodyHi: `**${p.dishName}** में **${p.name}** वेरिएशन जोड़ दिया गया है।`, route: '/menu' };
    }
    case 'update_variation': {
      await ipc(window.electronAPI.menu.updateVariation(p.variationId, { priceDelta: p.priceDelta }));
      return { titleEn: `Updated "${p.name}"`, titleHi: `"${p.name}" अपडेट हुआ`, bodyEn: `Updated variation **${p.name}** on **${p.dishName}**.`, bodyHi: `**${p.dishName}** का **${p.name}** वेरिएशन अपडेट हो गया है।`, route: '/menu' };
    }
    case 'delete_variation': {
      await ipc(window.electronAPI.menu.deleteVariation(p.variationId));
      return { titleEn: `Deleted Variation "${p.name}"`, titleHi: `वेरिएशन "${p.name}" हटा`, bodyEn: `Removed **${p.name}** from **${p.dishName}**.`, bodyHi: `**${p.dishName}** से **${p.name}** वेरिएशन हटा दिया गया।`, route: '/menu' };
    }
    case 'create_addon_group': {
      await ipc(window.electronAPI.menu.createAddonGroup({ name: p.name, minSelect: 0, maxSelect: 5, isRequired: false }));
      return { titleEn: `Addon Group "${p.name}" Created`, titleHi: `ऐडऑन ग्रुप "${p.name}" बना`, bodyEn: `Created addon group **${p.name}**.`, bodyHi: `ऐडऑन ग्रुप **${p.name}** बना दिया गया है।`, route: '/menu?tab=addons' };
    }
    case 'update_addon_group': {
      await ipc(window.electronAPI.menu.updateAddonGroup(p.groupId, { name: p.newName }));
      return { titleEn: `Renamed Group "${p.newName}"`, titleHi: `ग्रुप नाम "${p.newName}" हुआ`, bodyEn: `Renamed addon group **${p.oldName}** → **${p.newName}**.`, bodyHi: `ऐडऑन ग्रुप का नाम **${p.newName}** हो गया है।`, route: '/menu?tab=addons' };
    }
    case 'delete_addon_group': {
      await ipc(window.electronAPI.menu.deleteAddonGroup(p.groupId));
      return { titleEn: `Deleted Group "${p.name}"`, titleHi: `ग्रुप "${p.name}" हटा`, bodyEn: `Removed addon group **${p.name}**.`, bodyHi: `ऐडऑन ग्रुप **${p.name}** हटा दिया गया।`, route: '/menu?tab=addons' };
    }
    case 'create_addon': {
      await ipc(window.electronAPI.menu.createAddon({ addonGroupId: p.addonGroupId, name: p.name, price: p.price }));
      return { titleEn: `Added Addon "${p.name}"`, titleHi: `ऐडऑन "${p.name}" जुड़ा`, bodyEn: `Added **${p.name}** (${formatCurrency(p.price)}) to **${p.groupName}**.`, bodyHi: `**${p.groupName}** में **${p.name}** जोड़ा गया।`, route: '/menu?tab=addons' };
    }
    case 'update_addon': {
      await ipc(window.electronAPI.menu.updateAddon(p.addonId, { price: p.price }));
      return { titleEn: `Updated "${p.name}"`, titleHi: `"${p.name}" अपडेट हुआ`, bodyEn: `Updated addon **${p.name}** to **${formatCurrency(p.price)}**.`, bodyHi: `ऐडऑन **${p.name}** की कीमत **${formatCurrency(p.price)}** हो गई।`, route: '/menu?tab=addons' };
    }
    case 'delete_addon': {
      await ipc(window.electronAPI.menu.deleteAddon(p.addonId));
      return { titleEn: `Deleted Addon "${p.name}"`, titleHi: `ऐडऑन "${p.name}" हटा`, bodyEn: `Removed addon **${p.name}**.`, bodyHi: `ऐडऑन **${p.name}** हटा दिया गया।`, route: '/menu?tab=addons' };
    }
    case 'link_addon_group': {
      if (p.link) await ipc(window.electronAPI.menu.linkAddonGroupToItem(p.menuItemId, p.addonGroupId));
      else await ipc(window.electronAPI.menu.unlinkAddonGroupFromItem(p.menuItemId, p.addonGroupId));
      return { titleEn: `${p.groupName} ${p.link ? 'Linked' : 'Unlinked'}`, titleHi: `${p.groupName} ${p.link ? 'लिंक हुआ' : 'हटा'}`, bodyEn: `${p.link ? 'Linked' : 'Unlinked'} **${p.groupName}** on **${p.dishName}**.`, bodyHi: `**${p.dishName}** पर **${p.groupName}** अपडेट हो गया।`, route: '/menu?tab=addons' };
    }
    case 'create_combo': {
      await ipc(window.electronAPI.menu.createCombo({ name: p.name, price: p.price, taxRate: 5, isActive: true, items: p.items ?? [] }));
      return { titleEn: `Combo "${p.name}" Created`, titleHi: `कॉम्बो "${p.name}" बन गया`, bodyEn: `Created combo **${p.name}** (${formatCurrency(p.price)}).`, bodyHi: `**${formatCurrency(p.price)}** में कॉम्बो **${p.name}** बन गया।`, route: '/menu?tab=combos' };
    }
    case 'toggle_combo_active': {
      await ipc(window.electronAPI.menu.updateCombo(p.comboId, { isActive: p.isActive }));
      return { titleEn: `Combo "${p.name}" ${p.isActive ? 'Enabled' : 'Disabled'}`, titleHi: `कॉम्बो "${p.name}" ${p.isActive ? 'चालू' : 'बंद'}`, bodyEn: `Updated combo **${p.name}**.`, bodyHi: `कॉम्बो **${p.name}** अपडेट हो गया है।`, route: '/menu?tab=combos' };
    }
    case 'delete_combo': {
      await ipc(window.electronAPI.menu.deleteCombo(p.comboId));
      return { titleEn: `Deleted Combo "${p.name}"`, titleHi: `कॉम्बो "${p.name}" हटा`, bodyEn: `Removed combo **${p.name}**.`, bodyHi: `कॉम्बो **${p.name}** हटा दिया गया।`, route: '/menu?tab=combos' };
    }
    case 'rename_dish': {
      await ipc(window.electronAPI.menu.updateItem(p.itemId, { name: p.newName }));
      return { titleEn: `Renamed to "${p.newName}"`, titleHi: `नया नाम "${p.newName}"`, bodyEn: `Renamed **${p.oldName}** → **${p.newName}**.`, bodyHi: `**${p.oldName}** का नाम **${p.newName}** हो गया है।`, route: '/menu' };
    }
    case 'toggle_dish_veg': {
      await ipc(window.electronAPI.menu.updateItem(p.itemId, { isVeg: p.isVeg }));
      return { titleEn: `${p.name} → ${p.isVeg ? 'Veg' : 'Non-Veg'}`, titleHi: `${p.name} → ${p.isVeg ? 'Veg' : 'Non-Veg'}`, bodyEn: `Marked **${p.name}** as **${p.isVeg ? 'Veg' : 'Non-Veg'}**.`, bodyHi: `**${p.name}** अब **${p.isVeg ? 'Veg' : 'Non-Veg'}** है।`, route: '/menu' };
    }
    case 'create_inventory_item': {
      await ipc(window.electronAPI.inventory.create({ name: p.name, unit: p.unit, currentStock: p.currentStock, minStock: p.minStock, costPerUnit: p.costPerUnit }));
      return { titleEn: `Created "${p.name}"`, titleHi: `सामग्री "${p.name}" जोड़ी गई`, bodyEn: `Added **${p.name}** (${p.currentStock} ${p.unit}) to Inventory.`, bodyHi: `इन्वेंटरी में **${p.name}** (${p.currentStock} ${p.unit}) जोड़ दी गई है।`, route: '/inventory' };
    }
    case 'update_inventory_item': {
      await ipc(window.electronAPI.inventory.update(p.itemId, p.data));
      return { titleEn: `Updated ${p.name}`, titleHi: `${p.name} अपडेट हुई`, bodyEn: `Saved updated settings for **${p.name}**.`, bodyHi: `**${p.name}** की सेटिंग सेव हो गई है।`, route: '/inventory' };
    }
    case 'add_recipe_ingredient': {
      await ipc(window.electronAPI.recipes.create({ menuItemId: p.menuItemId, inventoryItemId: p.inventoryItemId, quantityUsed: p.quantityUsed, unit: p.unit }));
      return { titleEn: `Linked ${p.ingredientName} → ${p.dishName}`, titleHi: `${p.dishName} रेसिपी सेव`, bodyEn: `Saved **${p.quantityUsed} ${p.unit} ${p.ingredientName}** in **${p.dishName}** recipe.`, bodyHi: `**${p.dishName}** की रेसिपी में **${p.quantityUsed} ${p.unit} ${p.ingredientName}** जुड़ गया।`, route: '/inventory?tab=recipes' };
    }
    case 'update_recipe_ingredient': {
      await ipc(window.electronAPI.recipes.update(p.recipeId, { quantityUsed: p.quantityUsed, unit: p.unit }));
      return { titleEn: `Updated ${p.ingredientName} in ${p.dishName}`, titleHi: `${p.dishName} रेसिपी अपडेट`, bodyEn: `Updated **${p.ingredientName}** to **${p.quantityUsed} ${p.unit}** in **${p.dishName}**.`, bodyHi: `**${p.dishName}** की रेसिपी में **${p.ingredientName}** बदलकर **${p.quantityUsed} ${p.unit}** हो गया।`, route: '/inventory?tab=recipes' };
    }
    case 'remove_recipe_ingredient': {
      await ipc(window.electronAPI.recipes.delete(p.recipeId));
      return { titleEn: `Removed ${p.ingredientName}`, titleHi: `${p.ingredientName} हटाई गई`, bodyEn: `Removed **${p.ingredientName}** from **${p.dishName}** recipe.`, bodyHi: `**${p.dishName}** रेसिपी से **${p.ingredientName}** हट गई है।`, route: '/inventory?tab=recipes' };
    }
    case 'update_supplier': {
      await ipc(window.electronAPI.suppliers.update(p.supplierId, p.data));
      return { titleEn: `Updated ${p.name}`, titleHi: `${p.name} अपडेट हुए`, bodyEn: `Saved updated info for supplier **${p.name}**.`, bodyHi: `सप्लायर **${p.name}** की जानकारी अपडेट हो गई।`, route: '/inventory?tab=suppliers' };
    }
    case 'create_purchase_order': {
      const created = await ipc<any>(window.electronAPI.purchaseOrders.create({ supplierId: p.supplierId, items: p.items, status: 'ordered' }));
      return { titleEn: `PO ${created?.poNumber || 'Created'}`, titleHi: `PO ${created?.poNumber || 'बन गया'}`, bodyEn: `Created Purchase Order **${created?.poNumber || ''}** from **${p.supplierName}**.`, bodyHi: `**${p.supplierName}** के लिए PO **${created?.poNumber || ''}** बन गया।`, route: '/inventory?tab=purchaseOrders' };
    }
    case 'cancel_purchase_order': {
      await ipc(window.electronAPI.purchaseOrders.update(p.poId, { status: 'cancelled' }));
      return { titleEn: `PO ${p.poNumber} Cancelled`, titleHi: `PO ${p.poNumber} कैंसल`, bodyEn: `Marked PO **${p.poNumber}** as **Cancelled**.`, bodyHi: `PO **${p.poNumber}** कैंसल कर दिया गया है।`, route: '/inventory?tab=purchaseOrders' };
    }
    case 'update_customer': {
      await ipc(window.electronAPI.customers.update(p.customerId, p.data));
      return { titleEn: `Updated ${p.name}`, titleHi: `${p.name} अपडेट हुए`, bodyEn: `Saved customer details for **${p.name}**.`, bodyHi: `ग्राहक **${p.name}** की जानकारी अपडेट हो गई है।`, route: '/customers' };
    }
    case 'create_staff': {
      await ipc(window.electronAPI.staff.create({ name: p.name, phone: p.phone || undefined, pin: p.pin, roleId: p.roleId, hourlyRate: 0 }));
      return { titleEn: `Added Staff "${p.name}"`, titleHi: `स्टाफ "${p.name}" जोड़े गए`, bodyEn: `Created **${p.roleName}** account for **${p.name}**.`, bodyHi: `**${p.name}** (${p.roleName}) का अकाउंट बन गया है।`, route: '/staff' };
    }
    case 'update_staff_role': {
      await ipc(window.electronAPI.staff.update(p.staffId, { roleId: p.roleId }));
      return { titleEn: `${p.staffName} → ${p.roleName}`, titleHi: `${p.staffName} → ${p.roleName}`, bodyEn: `Updated **${p.staffName}** role to **${p.roleName}**.`, bodyHi: `**${p.staffName}** का रोल अब **${p.roleName}** है।`, route: '/staff' };
    }
    case 'delete_staff': {
      await ipc(window.electronAPI.staff.delete(p.staffId));
      return { titleEn: `Removed Staff "${p.staffName}"`, titleHi: `स्टाफ "${p.staffName}" हटाए गए`, bodyEn: `Removed **${p.staffName}** from active staff.`, bodyHi: `**${p.staffName}** को सक्रिय स्टाफ से हटा दिया गया।`, route: '/staff' };
    }
    case 'delete_offer': {
      await ipc(window.electronAPI.offers.delete(p.offerId));
      return { titleEn: `Deleted Offer "${p.offerName}"`, titleHi: `ऑफर "${p.offerName}" हटा`, bodyEn: `Removed offer **${p.offerName}**.`, bodyHi: `ऑफर **${p.offerName}** हटा दिया गया है।`, route: '/settings?section=offers' };
    }
    case 'whatsapp_init': {
      await ipc(window.electronAPI.whatsapp.initialize());
      return { titleEn: 'WhatsApp Initialized', titleHi: 'व्हाट्सऐप शुरू हुआ', bodyEn: 'WhatsApp client started. Scan QR in **Settings** if pairing for the first time.', bodyHi: 'व्हाट्सऐप क्लाइंट शुरू हो गया है।', route: '/settings?section=billing' };
    }
    case 'whatsapp_disconnect': {
      await ipc(window.electronAPI.whatsapp.disconnect());
      return { titleEn: 'WhatsApp Disconnected', titleHi: 'व्हाट्सऐप डिस्कनेक्ट', bodyEn: 'Disconnected WhatsApp Web session.', bodyHi: 'व्हाट्सऐप सेशन बंद कर दिया गया है।', route: '/settings?section=billing' };
    }
    case 'whatsapp_send_bill': {
      await ipc(window.electronAPI.whatsapp.sendBill({ orderId: p.orderId, phone: p.phone }));
      return { titleEn: `Sent Bill #${p.orderId} on WhatsApp`, titleHi: `बिल #${p.orderId} व्हाट्सऐप हुआ`, bodyEn: `Dispatched bill to **${p.phone}** via WhatsApp.`, bodyHi: `**${p.phone}** पर व्हाट्सऐप द्वारा बिल भेज दिया गया है।`, route: '/reports' };
    }
    case 'qr_save_setting': {
      await ipc(window.electronAPI.qrMenu.saveSettings(p.settings));
      return { titleEn: 'QR Menu Settings Saved', titleHi: 'QR मेनू सेटिंग सेव', bodyEn: `Saved **${p.summary}** for QR Digital Menu.`, bodyHi: `QR डिजिटल मेनू सेटिंग (${p.summary}) सेव हो गई है।`, route: '/qr-menu' };
    }
    case 'qr_export_menu': {
      await ipc(window.electronAPI.qrMenu.exportFirebaseMenu());
      return { titleEn: 'QR Menu Exported', titleHi: 'QR मेनू एक्सपोर्ट हुआ', bodyEn: 'Exported digital QR menu data.', bodyHi: 'QR डिजिटल मेनू डेटा एक्सपोर्ट हो गया है।', route: '/qr-menu' };
    }
    case 'toggle_kitchen_server': {
      if (p.start) await ipc(window.electronAPI.kitchenNetwork.start());
      else await ipc(window.electronAPI.kitchenNetwork.stop());
      return { titleEn: `Kitchen Server ${p.start ? 'Started' : 'Stopped'}`, titleHi: `किचन सर्वर ${p.start ? 'चालू' : 'बंद'}`, bodyEn: `Kitchen HTTP server **${p.start ? 'started' : 'stopped'}**.`, bodyHi: `किचन सर्वर **${p.start ? 'चालू' : 'बंद'}** हो गया।`, route: '/settings?section=kitchen_network' };
    }
    default:
      return null;
  }
}
