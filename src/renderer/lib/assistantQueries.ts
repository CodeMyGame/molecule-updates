import { ipc } from './ipc';
import { formatCurrency } from './formatters';
import { useAuthStore } from '../stores/auth.store';
import { useBillingStore } from '../stores/billing.store';
import {
  deniedResult,
  extractDateRange,
  findBestMatch,
  getTableActiveOrder,
  hasPerm,
  resolveTable,
  todayYMD,
  type AgentResult,
} from './assistantTypes';

export async function tryRunAgenticQuery(q: string): Promise<AgentResult> {
  // 1. Current Cart Summary ("what is in my cart", "current bill total")
  if (/\b(my cart|current cart|current bill|in cart|cart total|cart summary)\b/.test(q)) {
    const bs = useBillingStore.getState();
    if (bs.cart.length === 0) {
      return {
        handled: true,
        moduleEn: 'Current Cart',
        moduleHi: 'वर्तमान कार्ट',
        titleEn: 'Cart is Empty',
        titleHi: 'कार्ट खाली है',
        bodyEn: '1. No items are currently in the **Billing** cart.',
        bodyHi: '1. **Billing** कार्ट में अभी कोई आइटम नहीं है।',
        route: '/billing',
      };
    }
    const items = bs.cart
      .slice(0, 8)
      .map((c) => `   - **${c.menuItem.name}**${c.variation ? ` (${c.variation.name})` : ''} × ${c.quantity} = ${formatCurrency(c.total)}`)
      .join('\n');
    const more = bs.cart.length > 8 ? `\n   - ...and ${bs.cart.length - 8} more` : '';
    return {
      handled: true,
      moduleEn: 'Current Cart',
      moduleHi: 'वर्तमान कार्ट',
      titleEn: `Cart (${bs.cart.length} items) — ${formatCurrency(bs.getGrandTotal())}`,
      titleHi: `कार्ट (${bs.cart.length} आइटम) — ${formatCurrency(bs.getGrandTotal())}`,
      bodyEn: `1. **Order Type:** ${bs.orderType} (${bs.orderStatus})\n2. **Subtotal:** ${formatCurrency(bs.getSubtotal())} · **Discount:** ${formatCurrency(bs.getDiscountAmount())} · **Grand Total:** ${formatCurrency(bs.getGrandTotal())}\n3. **Items:**\n${items}${more}`,
      bodyHi: `1. **प्रकार:** ${bs.orderType} (${bs.orderStatus})\n2. **सबटोटल:** ${formatCurrency(bs.getSubtotal())} · **डिस्काउंट:** ${formatCurrency(bs.getDiscountAmount())} · **कुल राशि:** ${formatCurrency(bs.getGrandTotal())}\n3. **आइटम:**\n${items}${more}`,
      route: '/billing',
    };
  }

  // 2. Cancellations & Void Items / Orders Audit
  if (
    (/\b(cancellations?|void report|voided items?|cancelled orders?|canceled orders?|cancel hua|cancel hue)\b/.test(q) ||
      (/\b(cancel|cancelled|canceled|void|voided)\b/.test(q) && /\b(how many|total|count|report|summary|audit|list|today|yesterday|week|month|aaj|kitne|kitni)\b/.test(q))) &&
    !/\b(password|reason|current order|this order|table|t\d+|#\d+|ord-)\b/.test(q)
  ) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const [voidRep, daily] = await Promise.all([
      ipc<any>(window.electronAPI.reports.voidReport({ startDate: range.startDate, endDate: range.endDate })),
      ipc<any[]>(window.electronAPI.reports.dailySales({ startDate: range.startDate, endDate: range.endDate })),
    ]);
    const cancelledOrders = daily.reduce((s, d) => s + (d.cancelledOrders ?? 0), 0);
    const cancelledRev = daily.reduce((s, d) => s + (d.cancelledRevenue ?? 0), 0);
    const topReasons = (voidRep?.reasonBreakdown ?? [])
      .slice(0, 3)
      .map((r: any) => `   - **${r.reason}:** ${r.count} (${formatCurrency(r.totalAmount)})`)
      .join('\n');
    return {
      handled: true,
      moduleEn: 'Cancellations Audit',
      moduleHi: 'कैंसलेशन रिपोर्ट',
      titleEn: `${range.labelEn} Cancellations: ${cancelledOrders} Orders`,
      titleHi: `${range.labelHi} कैंसल ऑर्डर: ${cancelledOrders}`,
      bodyEn: `1. **Period:** \`${range.startDate}\` to \`${range.endDate}\`\n2. **Cancelled Orders:** ${cancelledOrders} (${formatCurrency(cancelledRev)})\n3. **Voided Items:** ${voidRep?.totalVoidCount ?? 0} (${formatCurrency(voidRep?.totalVoidAmount ?? 0)})${topReasons ? `\n4. **Top Reasons:**\n${topReasons}` : ''}`,
      bodyHi: `1. **अवधि:** \`${range.startDate}\` से \`${range.endDate}\`\n2. **कैंसल ऑर्डर:** ${cancelledOrders} (${formatCurrency(cancelledRev)})\n3. **हटाए गए (Void) आइटम:** ${voidRep?.totalVoidCount ?? 0} (${formatCurrency(voidRep?.totalVoidAmount ?? 0)})${topReasons ? `\n4. **मुख्य कारण:**\n${topReasons}` : ''}`,
      route: '/reports',
    };
  }

  // 3. Dish Recipe & Food Cost % Lookup + All Recipes
  if (/\b(recipes?|food cost|ingredients? of|ingredients? for)\b/.test(q) && !/\b(inventory|consumption|report|add|remove|delete)\b/.test(q)) {
    if (!(await hasPerm('view_inventory')) && !(await hasPerm('view_menu'))) {
      return deniedResult('View Inventory / Menu', 'इन्वेंटरी या मेनू देखने');
    }
    if (/\b(all recipes?|list recipes?|recipes? list)\b/.test(q)) {
      const [allRec, menuItems] = await Promise.all([
        ipc<any[]>(window.electronAPI.recipes.getAll()).catch(() => []),
        ipc<any[]>(window.electronAPI.menu.getItems()).catch(() => []),
      ]);
      const dishMap = new Map<number, string>(menuItems.map((m) => [m.id, m.name]));
      const grouped = new Map<string, number>();
      for (const r of allRec) {
        const mid = r.menuItemId ?? r.menu_item_id;
        const key = r.menuItemName || r.menu_item_name || dishMap.get(mid) || `Dish #${mid}`;
        grouped.set(key, (grouped.get(key) || 0) + 1);
      }
      const list = Array.from(grouped.entries())
        .slice(0, 10)
        .map(([name, cnt]) => `   - **${name}** (${cnt} ingredient${cnt > 1 ? 's' : ''})`)
        .join('\n');
      return {
        handled: true,
        moduleEn: 'Recipes Catalog',
        moduleHi: 'रेसिपी सूची',
        titleEn: `Configured Recipes: ${grouped.size} Dishes`,
        titleHi: `कॉन्फ़िगर की गई रेसिपी: ${grouped.size} डिश`,
        bodyEn: grouped.size === 0 ? '1. No recipes linked yet.' : `1. **Dishes with Recipes (${grouped.size}):**\n${list}`,
        bodyHi: grouped.size === 0 ? '1. अभी कोई रेसिपी नहीं जुड़ी है।' : `1. **रेसिपी वाली डिश (${grouped.size}):**\n${list}`,
        route: '/inventory',
      };
    }
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const cleaned = q.replace(/\b(what|is|the|recipe|food cost|ingredients?|of|for|dish|item)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const dish = findBestMatch(items, (i) => i.name, cleaned);
    if (dish) {
      const recs = await ipc<any[]>(window.electronAPI.recipes.getByItem(dish.id));
      const totalCost = recs.reduce((s, r) => s + Math.round((r.quantityUsed ?? r.quantity_used ?? 0) * (r.costPerUnit ?? r.cost_per_unit ?? 0)), 0);
      const pct = dish.basePrice > 0 ? ((totalCost / dish.basePrice) * 100).toFixed(1) : '0';
      const lines = recs.map((r) => `   - **${r.ingredientName || r.ingredient_name}:** \`${r.quantityUsed ?? r.quantity_used} ${r.ingredientUnit || r.ingredient_unit || r.unit}\``).join('\n');
      return {
        handled: true,
        moduleEn: 'Recipes & Food Cost',
        moduleHi: 'रेसिपी और लागत',
        titleEn: `Recipe: ${dish.name} (Food Cost ${pct}%)`,
        titleHi: `रेसिपी: ${dish.name} (Food Cost ${pct}%)`,
        bodyEn: recs.length === 0
          ? `1. No recipe configured yet for **${dish.name}** (Menu Price: ${formatCurrency(dish.basePrice)}).`
          : `1. **Menu Price:** ${formatCurrency(dish.basePrice)} · **Recipe Cost:** ${formatCurrency(totalCost)} (**${pct}%**)\n2. **Ingredients:**\n${lines}`,
        bodyHi: recs.length === 0
          ? `1. **${dish.name}** के लिए अभी कोई रेसिपी नहीं जुड़ी है (दाम: ${formatCurrency(dish.basePrice)})।`
          : `1. **मेनू दाम:** ${formatCurrency(dish.basePrice)} · **रेसिपी लागत:** ${formatCurrency(totalCost)} (**${pct}%**)\n2. **सामग्री:**\n${lines}`,
        route: '/inventory',
      };
    }
  }

  // 4. Favorites List
  if (/\b(favorites?|favourite dishes?)\b/.test(q) && /\b(list|show|what|which|all|my)\b/.test(q)) {
    const [favIds, items] = await Promise.all([
      ipc<number[]>(window.electronAPI.favorites.getAll()).catch(() => []),
      ipc<any[]>(window.electronAPI.menu.getItems()).catch(() => []),
    ]);
    const favSet = new Set(favIds);
    const favItems = items.filter((i) => favSet.has(i.id));
    const list = favItems.slice(0, 12).map((i) => `   - **${i.name}** (${formatCurrency(i.basePrice)})`).join('\n');
    return {
      handled: true,
      moduleEn: 'Favorites',
      moduleHi: 'पसंदीदा आइटम',
      titleEn: `Favorite Dishes: ${favItems.length}`,
      titleHi: `पसंदीदा डिश: ${favItems.length}`,
      bodyEn: favItems.length === 0 ? '1. No favorite dishes marked yet.' : `1. **Favorites (${favItems.length}):**\n${list}`,
      bodyHi: favItems.length === 0 ? '1. अभी कोई पसंदीदा डिश सेट नहीं है।' : `1. **पसंदीदा डिश (${favItems.length}):**\n${list}`,
      route: '/billing',
    };
  }

  // 4b. Menu Variations, Addons & Veg/Non-Veg/Category Dish Filter
  if (/\b(variations?|sizes?)\s+(?:of|for)\s+(.+)/.test(q)) {
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());
    const cleaned = q.replace(/\b(what|are|show|list|the|variations?|sizes?|of|for)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const dish = findBestMatch(items, (i) => i.name, cleaned);
    if (dish) {
      const vars = await ipc<any[]>(window.electronAPI.menu.getVariations(dish.id)).catch(() => []);
      const list = vars.map((v) => `   - **${v.name}:** ${formatCurrency(dish.basePrice + (v.priceDelta ?? 0))}${v.isDefault ? ' (Default)' : ''}`).join('\n');
      return {
        handled: true,
        moduleEn: 'Menu Variations',
        moduleHi: 'मेनू साइज़ / वेरिएशन',
        titleEn: `${dish.name} Variations (${vars.length})`,
        titleHi: `${dish.name} के वेरिएशन (${vars.length})`,
        bodyEn: vars.length === 0 ? `1. **${dish.name}** has no variations (Price: ${formatCurrency(dish.basePrice)}).` : `1. **Base Price:** ${formatCurrency(dish.basePrice)}\n2. **Variations:**\n${list}`,
        bodyHi: vars.length === 0 ? `1. **${dish.name}** का कोई वेरिएशन नहीं है (कीमत: ${formatCurrency(dish.basePrice)})।` : `1. **बेस कीमत:** ${formatCurrency(dish.basePrice)}\n2. **वेरिएशन:**\n${list}`,
        route: '/menu',
      };
    }
  }

  const addonsForDishMatch = q.match(/\baddons?\s+(?:of|for|on)\s+(.+)/);
  if (addonsForDishMatch) {
    const items = await ipc<any[]>(window.electronAPI.menu.getItems()).catch(() => []);
    const dish = findBestMatch(items, (i) => i.name, addonsForDishMatch[1]);
    if (dish) {
      const grpList = await ipc<any[]>(window.electronAPI.menu.getAddons(dish.id)).catch(() => []);
      const list = grpList.map((g) => `   - **${g.name}:** ${(g.addons ?? []).map((a: any) => `${a.name} (${formatCurrency(a.price ?? 0)})`).join(', ') || 'No items'}`).join('\n');
      return {
        handled: true,
        moduleEn: 'Dish Addons',
        moduleHi: 'डिश ऐडऑन',
        titleEn: `${dish.name} Addons (${grpList.length} Groups)`,
        titleHi: `${dish.name} के ऐडऑन (${grpList.length} ग्रुप)`,
        bodyEn: grpList.length === 0 ? `1. **${dish.name}** has no linked addon groups.` : `1. **Addon Groups for ${dish.name}:**\n${list}`,
        bodyHi: grpList.length === 0 ? `1. **${dish.name}** से कोई ऐडऑन ग्रुप नहीं जुड़ा है।` : `1. **${dish.name} के ऐडऑन:**\n${list}`,
        route: '/menu?tab=addons',
      };
    }
  }

  if (/\b(addon groups?|addons? list|list addons?|show addons?)\b/.test(q)) {
    const groups = await ipc<any[]>(window.electronAPI.menu.getAddonGroups()).catch(() => []);
    const totalAddons = groups.reduce((s, g) => s + (Array.isArray(g.addons) ? g.addons.length : 0), 0);
    const list = groups.slice(0, 8).map((g) => {
      const addons = Array.isArray(g.addons) ? g.addons : [];
      const names = addons.slice(0, 6).map((a: any) => `${a.name} (${formatCurrency(a.price ?? 0)})`).join(', ');
      return `   - **${g.name}** (${addons.length}): ${names || 'No items'}`;
    }).join('\n');
    return {
      handled: true,
      moduleEn: 'Menu Addons',
      moduleHi: 'मेनू ऐडऑन',
      titleEn: `${groups.length} Addon Groups · ${totalAddons} Addons`,
      titleHi: `${groups.length} ऐडऑन ग्रुप · ${totalAddons} ऐडऑन`,
      bodyEn: groups.length === 0 ? '1. No addon groups configured yet.' : `1. **Addon Groups:**\n${list}`,
      bodyHi: groups.length === 0 ? '1. अभी कोई ऐडऑन ग्रुप नहीं बना है।' : `1. **ऐडऑन ग्रुप:**\n${list}`,
      route: '/menu?tab=addons',
    };
  }

  if (/\b(veg items?|veg dishes|non-?veg items?|non-?veg dishes|dishes in)\b/.test(q)) {
    const [items, cats] = await Promise.all([
      ipc<any[]>(window.electronAPI.menu.getItems()).catch(() => []),
      ipc<any[]>(window.electronAPI.menu.getCategories()).catch(() => []),
    ]);
    const catMatch = /\bdishes in\b/.test(q) ? findBestMatch(cats, (c) => c.name, q) : null;
    const isNonVeg = /\bnon-?veg\b/.test(q);
    const filtered = catMatch
      ? items.filter((i) => (i.categoryId ?? i.category_id) === catMatch.id)
      : items.filter((i) => (isNonVeg ? !i.isVeg : Boolean(i.isVeg)));
    const label = catMatch ? catMatch.name : isNonVeg ? 'Non-Veg' : 'Veg';
    const list = filtered.slice(0, 12).map((i) => `   - **${i.name}** (${formatCurrency(i.basePrice)})`).join('\n');
    return {
      handled: true,
      moduleEn: 'Menu Filter',
      moduleHi: 'मेनू सूची',
      titleEn: `${label} Dishes: ${filtered.length}`,
      titleHi: `${label} डिश: ${filtered.length}`,
      bodyEn: filtered.length === 0 ? `1. No dishes found under **${label}**.` : `1. **${label} Items (${filtered.length}):**\n${list}`,
      bodyHi: filtered.length === 0 ? `1. **${label}** में कोई डिश नहीं मिली।` : `1. **${label} डिश (${filtered.length}):**\n${list}`,
      route: '/menu',
    };
  }

  // 4c. Standalone Stock Lookup ("check stock of paneer", "paneer kitna bacha hai", "stock of butter chicken")
  const stockCheckMatch = q.match(/(?:check stock(?: of)?|stock of|kitna bacha(?:\s+hai)?)\s+(.+)|^(.+?)\s+(?:kitna bacha(?:\s+hai)?|stock check|ka stock(?:\s+kitna hai|\s+kya hai)?)$/);
  if (stockCheckMatch && !/\b(value|valuation|history|ledger|transactions?|consumption|report|low|out)\b/.test(q)) {
    const target = (stockCheckMatch[1] || stockCheckMatch[2] || '').trim();
    if (target.length >= 2) {
      const [menuItems, invItems] = await Promise.all([
        ipc<any[]>(window.electronAPI.menu.getItems()).catch(() => []),
        ipc<any[]>(window.electronAPI.inventory.getAll()).catch(() => []),
      ]);
      const invMatch = findBestMatch(invItems, (i) => i.name, target);
      const dishMatch = findBestMatch(menuItems, (i) => i.name, target);
      if (invMatch || dishMatch) {
        const linesEn: string[] = [];
        const linesHi: string[] = [];
        if (invMatch) {
          linesEn.push(`1. **Inventory (${invMatch.name}):** \`${invMatch.currentStock} ${invMatch.unit}\` (Min alert: \`${invMatch.minStock} ${invMatch.unit}\`)`);
          linesHi.push(`1. **कच्चा माल (${invMatch.name}):** \`${invMatch.currentStock} ${invMatch.unit}\` (न्यूनतम सीमा: \`${invMatch.minStock} ${invMatch.unit}\`)`);
        }
        if (dishMatch) {
          const n = linesEn.length + 1;
          linesEn.push(`${n}. **Menu Dish (${dishMatch.name}):** ${dishMatch.isAvailable ? 'Available' : 'Out of Stock'}${dishMatch.stockQuantity != null ? ` (\`${dishMatch.stockQuantity}\` qty left)` : ''}`);
          linesHi.push(`${n}. **मेनू डिश (${dishMatch.name}):** ${dishMatch.isAvailable ? 'उपलब्ध' : 'Out of Stock'}${dishMatch.stockQuantity != null ? ` (\`${dishMatch.stockQuantity}\` बाकी)` : ''}`);
        }
        return {
          handled: true,
          moduleEn: 'Stock Lookup',
          moduleHi: 'स्टॉक जानकारी',
          titleEn: `Stock Status: ${(invMatch || dishMatch).name}`,
          titleHi: `स्टॉक स्थिति: ${(invMatch || dishMatch).name}`,
          bodyEn: linesEn.join('\n'),
          bodyHi: linesHi.join('\n'),
          route: invMatch ? '/inventory?tab=stock' : '/menu',
        };
      }
    }
  }

  // 5. Menu Out-of-Stock / Low-Stock / Combos / Categories / Dish Price
  if (
    (/\b(out\s+(?:of|out)?\s*stock|oos|unavailable|low stock|kya khatam|items? khatam|dish khatam)\b/.test(q) && !/\b(inventory|raw material|ingredient|ingredients|supplier|kitchen)\b/.test(q)) ||
    (/\b(menu items?|categories|combos?)\b/.test(q) && /\b(how many|total|count|list|show|kitne|kitni)\b/.test(q)) ||
    (/\b(price|rate|cost|kitne ka|kitne ki)\b/.test(q) && !/\b(food cost|recipe|inventory|ingredient|stock cost)\b/.test(q))
  ) {
    const items = await ipc<any[]>(window.electronAPI.menu.getItems());

    if (/\b(out\s+(?:of|out)?\s*stock|oos|unavailable|khatam)\b/.test(q)) {
      const oos = items.filter((i) => !i.isAvailable || (i.stockQuantity !== null && i.stockQuantity !== undefined && i.stockQuantity <= 0));
      const preview = oos.slice(0, 12).map((i) => `   - **${i.name}** (${formatCurrency(i.basePrice)})`).join('\n');
      const more = oos.length > 12 ? `\n   - ...and ${oos.length - 12} more` : '';
      return {
        handled: true,
        moduleEn: 'Menu Stock',
        moduleHi: 'मेनू स्टॉक',
        titleEn: `Out-of-Stock Menu Items: ${oos.length}`,
        titleHi: `Out-of-Stock मेनू आइटम: ${oos.length}`,
        bodyEn: oos.length === 0
          ? `1. Great news! **0** menu items are out of stock out of **${items.length}** total dishes.`
          : `1. Total out-of-stock dishes: **${oos.length}** (out of ${items.length}):\n${preview}${more}`,
        bodyHi: oos.length === 0
          ? `1. बढ़िया! कुल **${items.length}** डिश में से **0** डिश Out of Stock हैं।`
          : `1. कुल Out-of-Stock डिश: **${oos.length}** (कुल ${items.length} में से):\n${preview}${more}`,
        route: '/menu',
      };
    }

    if (/\blow stock\b/.test(q)) {
      const low = items.filter((i) => {
        if (i.stockQuantity === null || i.stockQuantity === undefined) return false;
        const thresh = i.lowStockThreshold ?? 5;
        return i.stockQuantity > 0 && i.stockQuantity <= thresh;
      });
      const preview = low.slice(0, 12).map((i) => `   - **${i.name}** — \`${i.stockQuantity}\` left (threshold ${i.lowStockThreshold ?? 5})`).join('\n');
      return {
        handled: true,
        moduleEn: 'Menu Stock',
        moduleHi: 'मेनू स्टॉक',
        titleEn: `Low-Stock Limited Menu Items: ${low.length}`,
        titleHi: `कम स्टॉक वाले मेनू आइटम: ${low.length}`,
        bodyEn: low.length === 0
          ? '1. No limited-stock menu items are currently below their low-stock threshold.'
          : `1. **${low.length}** limited-stock dish(es) running low:\n${preview}`,
        bodyHi: low.length === 0
          ? '1. अभी कोई सीमित-स्टॉक डिश कम स्टॉक सीमा से नीचे नहीं है।'
          : `1. **${low.length}** डिश का स्टॉक कम है:\n${preview}`,
        route: '/menu',
      };
    }

    if (/\b(combos?)\b/.test(q)) {
      const combos = await ipc<any[]>(window.electronAPI.menu.getCombos());
      const activeCombos = combos.filter((c) => c.isActive !== false);
      const list = activeCombos.slice(0, 8).map((c) => `   - **${c.name}** (${formatCurrency(c.price)})`).join('\n');
      return {
        handled: true,
        moduleEn: 'Menu Combos',
        moduleHi: 'मेनू कॉम्बो',
        titleEn: `Total Combos: ${activeCombos.length}`,
        titleHi: `कुल कॉम्बो: ${activeCombos.length}`,
        bodyEn: activeCombos.length === 0 ? '1. No active combos created yet.' : `1. **Active Combos (${activeCombos.length}):**\n${list}`,
        bodyHi: activeCombos.length === 0 ? '1. अभी कोई सक्रिय कॉम्बो नहीं बना है।' : `1. **सक्रिय कॉम्बो (${activeCombos.length}):**\n${list}`,
        route: '/menu',
      };
    }

    if (/\b(menu items?|categories)\b/.test(q) && /\b(how many|total|count|list|show|kitne|kitni)\b/.test(q)) {
      const cats = await ipc<any[]>(window.electronAPI.menu.getCategories());
      const inStock = items.filter((i) => i.isAvailable).length;
      const catNames = cats.slice(0, 10).map((c) => c.name).join(', ');
      return {
        handled: true,
        moduleEn: 'Menu Catalog',
        moduleHi: 'मेनू कैटलॉग',
        titleEn: `${items.length} Menu Items across ${cats.length} Categories`,
        titleHi: `${cats.length} कैटेगरी में कुल ${items.length} डिश`,
        bodyEn: `1. **Categories (${cats.length}):** ${catNames || 'None'}\n2. **Total Dishes:** ${items.length} (**${inStock}** In Stock, **${items.length - inStock}** Out of Stock)`,
        bodyHi: `1. **कैटेगरी (${cats.length}):** ${catNames || 'कोई नहीं'}\n2. **कुल डिश:** ${items.length} (**${inStock}** उपलब्ध, **${items.length - inStock}** Out of Stock)`,
        route: '/menu',
      };
    }

    const cleaned = q
      .replace(/\b(what|is|the|price|rate|cost|of|for|dish|item|menu|kitne|ka|ki|hai)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const dish = findBestMatch(items, (i) => i.name, cleaned);
    if (dish) {
      return {
        handled: true,
        moduleEn: 'Menu Catalog',
        moduleHi: 'मेनू कैटलॉग',
        titleEn: `${dish.name} — ${formatCurrency(dish.basePrice)}`,
        titleHi: `${dish.name} — ${formatCurrency(dish.basePrice)}`,
        bodyEn: `1. **Price:** ${formatCurrency(dish.basePrice)} (${dish.isVeg ? 'Veg' : 'Non-Veg'}, Tax ${dish.taxRate ?? 0}%)\n2. **Availability:** ${dish.isAvailable ? 'In Stock' : 'Out of Stock'}${dish.stockQuantity != null ? ` (\`${dish.stockQuantity}\` left)` : ''}`,
        bodyHi: `1. **दाम:** ${formatCurrency(dish.basePrice)} (${dish.isVeg ? 'Veg' : 'Non-Veg'}, टैक्स ${dish.taxRate ?? 0}%)\n2. **उपलब्धता:** ${dish.isAvailable ? 'In Stock' : 'Out of Stock'}${dish.stockQuantity != null ? ` (\`${dish.stockQuantity}\` बाकी)` : ''}`,
        route: '/menu',
      };
    }
  }

  // 6. Inventory Raw Materials, Valuation, Stock Ledger, Suppliers, Pending POs, Wastage & Consumption
  if (/\b(inventory|raw materials?|ingredients?|stock value|stock valuation|stock history|stock transactions|stock consumption|item stock consumption|purchase orders?|p\.?o\.?s|pending po|wastage|suppliers?)\b/.test(q)) {
    if (!(await hasPerm('view_inventory'))) return deniedResult('View Inventory', 'इन्वेंटरी देखने');

    if (/\b(stock value|inventory value|stock valuation|inventory worth)\b/.test(q)) {
      const allInv = await ipc<any[]>(window.electronAPI.inventory.getAll());
      const activeInv = allInv.filter((i) => i.isActive !== false);
      const totalVal = activeInv.reduce((s, i) => s + Math.round((i.currentStock ?? 0) * (i.costPerUnit ?? 0)), 0);
      return {
        handled: true,
        moduleEn: 'Inventory Valuation',
        moduleHi: 'इन्वेंटरी मूल्य',
        titleEn: `Total Stock Valuation: ${formatCurrency(totalVal)}`,
        titleHi: `कुल स्टॉक मूल्य: ${formatCurrency(totalVal)}`,
        bodyEn: `1. **Active Raw Materials:** ${activeInv.length}\n2. **Estimated Stock Value:** **${formatCurrency(totalVal)}**`,
        bodyHi: `1. **कुल सक्रिय सामग्री:** ${activeInv.length}\n2. **अनुमानित स्टॉक मूल्य:** **${formatCurrency(totalVal)}**`,
        route: '/inventory',
      };
    }

    if (/\b(stock history|inventory transactions?|stock transactions?|stock ledger|stock adjustments?)\b/.test(q)) {
      const allInv = await ipc<any[]>(window.electronAPI.inventory.getAll());
      const item = findBestMatch(allInv, (i) => i.name, q);
      const txs = await ipc<any[]>(window.electronAPI.inventory.getTransactions(item?.id, undefined, 8, 0)).catch(() => []);
      const list = txs.slice(0, 8).map((t) => `   - **${t.itemName || item?.name || 'Item'}** (${t.transactionType || t.type}): \`${t.quantity}\` ${t.unit || ''}`).join('\n');
      return {
        handled: true,
        moduleEn: 'Stock Ledger',
        moduleHi: 'स्टॉक इतिहास',
        titleEn: item ? `Stock History: ${item.name}` : `Recent Stock Transactions (${txs.length})`,
        titleHi: item ? `स्टॉक इतिहास: ${item.name}` : `हालिया स्टॉक लेन-देन (${txs.length})`,
        bodyEn: txs.length === 0 ? '1. No stock transactions recorded yet.' : `1. **Latest Movements:**\n${list}`,
        bodyHi: txs.length === 0 ? '1. अभी कोई स्टॉक लेन-देन दर्ज नहीं है।' : `1. **ताज़ा बदलाव:**\n${list}`,
        route: '/inventory',
      };
    }

    if (/\bsuppliers?\b/.test(q)) {
      const sups = await ipc<any[]>(window.electronAPI.suppliers.getAll());
      const activeSups = sups.filter((s) => s.isActive !== false);
      const names = activeSups.slice(0, 10).map((s) => `   - **${s.name}**${s.phone ? ` (${s.phone})` : ''}`).join('\n');
      return {
        handled: true,
        moduleEn: 'Suppliers',
        moduleHi: 'सप्लायर्स',
        titleEn: `Active Suppliers: ${activeSups.length}`,
        titleHi: `सक्रिय सप्लायर्स: ${activeSups.length}`,
        bodyEn: activeSups.length === 0 ? '1. No suppliers added yet.' : `1. **Active Suppliers (${activeSups.length}):**\n${names}`,
        bodyHi: activeSups.length === 0 ? '1. अभी कोई सप्लायर नहीं जुड़ा है।' : `1. **सक्रिय सप्लायर्स (${activeSups.length}):**\n${names}`,
        route: '/inventory',
      };
    }

    if (/\b(purchase orders?|pos?|pending po)\b/.test(q)) {
      const pos = await ipc<any[]>(window.electronAPI.purchaseOrders.getAll());
      const openPos = pos.filter((p) => p.status === 'ordered' || p.status === 'draft');
      const list = openPos.slice(0, 8).map((p) => `   - **${p.poNumber}** (${p.status}) — ${formatCurrency(p.totalAmount)}`).join('\n');
      return {
        handled: true,
        moduleEn: 'Purchase Orders',
        moduleHi: 'परचेज़ ऑर्डर',
        titleEn: `Pending Purchase Orders: ${openPos.length}`,
        titleHi: `लंबित Purchase Orders: ${openPos.length}`,
        bodyEn: openPos.length === 0
          ? `1. No pending Purchase Orders (**${pos.length}** total POs recorded).`
          : `1. **${openPos.length}** pending PO(s):\n${list}`,
        bodyHi: openPos.length === 0
          ? `1. कोई लंबित Purchase Order नहीं है (कुल **${pos.length}** PO दर्ज हैं)।`
          : `1. **${openPos.length}** लंबित PO:\n${list}`,
        route: '/inventory',
      };
    }

    if (/\bwastage\b/.test(q)) {
      const range = extractDateRange(q);
      const txs = await ipc<any[]>(window.electronAPI.inventory.getTransactions(undefined, { startDate: range.startDate, endDate: range.endDate }, 200, 0));
      const wastage = txs.filter((t) => (t.transactionType || t.transaction_type || t.type) === 'wastage');
      const list = wastage.slice(0, 6).map((w) => `   - **${w.itemName || w.item_name || 'Item'}:** \`${Math.abs(w.quantity)}\` ${w.unit || ''} (${w.notes || 'Wastage'})`).join('\n');
      return {
        handled: true,
        moduleEn: 'Inventory Wastage',
        moduleHi: 'इन्वेंटरी बर्बादी',
        titleEn: `${range.labelEn} Wastage Entries: ${wastage.length}`,
        titleHi: `${range.labelHi} Wastage एंट्रीज़: ${wastage.length}`,
        bodyEn: wastage.length === 0 ? `1. No wastage logged for **${range.labelEn}**.` : `1. **Wastage Entries (${range.labelEn}):**\n${list}`,
        bodyHi: wastage.length === 0 ? `1. **${range.labelHi}** में कोई Wastage दर्ज नहीं हुई।` : `1. **Wastage एंट्रीज़ (${range.labelHi}):**\n${list}`,
        route: '/inventory',
      };
    }

    if (/\b(item stock consumption|stock consumption|consumption|consumed|used)\b/.test(q)) {
      const range = extractDateRange(q);
      if (/\bitem\b/.test(q) && window.electronAPI.reports?.itemStockConsumption) {
        const rows = await ipc<any[]>(window.electronAPI.reports.itemStockConsumption({ startDate: range.startDate, endDate: range.endDate })).catch(() => []);
        const totalCost = rows.reduce((s, r) => s + (r.totalCost ?? 0), 0);
        const top = rows.slice(0, 5).map((r) => `   - **${r.menuItemName}** → \`${r.quantityConsumed} ${r.unit}\` ${r.ingredientName} (${formatCurrency(r.totalCost ?? 0)})`).join('\n');
        return {
          handled: true,
          moduleEn: 'Item Stock Consumption',
          moduleHi: 'डिश अनुसार स्टॉक खपत',
          titleEn: `${range.labelEn} Dish Stock Usage (${rows.length} entries)`,
          titleHi: `${range.labelHi} डिश स्टॉक खपत (${rows.length} एंट्रीज़)`,
          bodyEn: rows.length === 0 ? `1. No recipe deductions recorded for **${range.labelEn}**.` : `1. **Total Ingredient Cost:** ${formatCurrency(totalCost)}\n2. **Latest Deductions:**\n${top}`,
          bodyHi: rows.length === 0 ? `1. **${range.labelHi}** में कोई रेसिपी खपत दर्ज नहीं हुई।` : `1. **कुल सामग्री खर्च:** ${formatCurrency(totalCost)}\n2. **ताज़ा खपत:**\n${top}`,
          route: '/inventory?tab=consumption',
        };
      }
      const records = await ipc<any[]>(window.electronAPI.inventory.getConsumptionReport({ startDate: range.startDate, endDate: range.endDate }));
      const totalCost = records.reduce((s, r) => s + (r.totalCost ?? 0), 0);
      return {
        handled: true,
        moduleEn: 'Inventory Consumption',
        moduleHi: 'इन्वेंटरी खपत',
        titleEn: `${range.labelEn} Ingredient Consumption`,
        titleHi: `${range.labelHi} सामग्री खपत`,
        bodyEn: `1. **Total Ingredient Cost (${range.labelEn}):** ${formatCurrency(totalCost)}\n2. **Consumption Events:** ${records.length} log entries.`,
        bodyHi: `1. **कुल सामग्री खर्च (${range.labelHi}):** ${formatCurrency(totalCost)}\n2. **कुल खपत एंट्रीज़:** ${records.length}`,
        route: '/inventory?tab=consumption',
      };
    }

    const lowInv = await ipc<any[]>(window.electronAPI.inventory.getLowStock());
    const allInv = await ipc<any[]>(window.electronAPI.inventory.getAll());
    const activeInv = allInv.filter((i) => i.isActive !== false);
    const list = lowInv.slice(0, 10).map((i) => `   - **${i.name}** — \`${i.currentStock} ${i.unit}\` (min \`${i.minStock}\`)`).join('\n');
    return {
      handled: true,
      moduleEn: 'Inventory',
      moduleHi: 'इन्वेंटरी',
      titleEn: `Low-Stock Raw Materials: ${lowInv.length}`,
      titleHi: `कम स्टॉक कच्चा माल: ${lowInv.length}`,
      bodyEn: lowInv.length === 0
        ? `1. All **${activeInv.length}** active inventory ingredients are above minimum stock.`
        : `1. **${lowInv.length}** of **${activeInv.length}** raw material(s) need reorder:\n${list}`,
      bodyHi: lowInv.length === 0
        ? `1. सभी **${activeInv.length}** सक्रिय सामग्री न्यूनतम स्टॉक से ऊपर हैं।`
        : `1. **${activeInv.length}** में से **${lowInv.length}** सामग्री कम स्टॉक में हैं:\n${list}`,
      route: '/inventory',
    };
  }

  // 7. Cash Drawer / Day Session Status
  if (/\b(cash in drawer|expected cash|cash in hand|galla|day session|day open|day closed|register status)\b/.test(q) || (/\b(is day|day)\b/.test(q) && /\b(open|closed)\b/.test(q))) {
    const current = await ipc<any>(window.electronAPI.daySession.getCurrent());
    const isOpen = Boolean(current && !current.closedAt && !current.closed_at);
    const canViewCash = await hasPerm('view_reports');

    if (!canViewCash) {
      return {
        handled: true,
        moduleEn: 'Day Session',
        moduleHi: 'डे सेशन',
        titleEn: `Day Status: ${isOpen ? 'Open' : 'Closed'}`,
        titleHi: `दिन की स्थिति: ${isOpen ? 'Open (चालू)' : 'Closed (बंद)'}`,
        bodyEn: `1. Day Session is currently **${isOpen ? 'Open' : 'Closed'}**.`,
        bodyHi: `1. डे सेशन अभी **${isOpen ? 'Open (चालू)' : 'Closed (बंद)'}** है।`,
        route: '/billing',
      };
    }

    const today = todayYMD(0);
    const cf = await ipc<any>(window.electronAPI.reports.cashFlow({ startDate: today, endDate: today }));
    return {
      handled: true,
      moduleEn: 'Cash & Day Session',
      moduleHi: 'कैश और डे सेशन',
      titleEn: `Day ${isOpen ? 'Open' : 'Closed'} • Expected Cash: ${formatCurrency(cf.expectedCash ?? 0)}`,
      titleHi: `दिन ${isOpen ? 'Open' : 'Closed'} • गल्ले में अपेक्षित कैश: ${formatCurrency(cf.expectedCash ?? 0)}`,
      bodyEn: `1. **Day Status:** ${isOpen ? 'Open' : 'Closed'}\n2. **Opening Cash:** ${formatCurrency(cf.openingCash ?? 0)}\n3. **Today's Cash Sales:** ${formatCurrency(cf.cashSales ?? 0)}\n4. **Expected Cash in Drawer:** ${formatCurrency(cf.expectedCash ?? 0)}`,
      bodyHi: `1. **दिन की स्थिति:** ${isOpen ? 'Open (चालू)' : 'Closed (बंद)'}\n2. **ओपनिंग कैश:** ${formatCurrency(cf.openingCash ?? 0)}\n3. **आज की कैश बिक्री:** ${formatCurrency(cf.cashSales ?? 0)}\n4. **गल्ले में अपेक्षित कैश:** ${formatCurrency(cf.expectedCash ?? 0)}`,
      route: '/settings?section=day_session',
    };
  }

  // 8. My Shift or Named Staff Shift Summary
  if (/\b(my shift|my sales|my orders|meri shift|mere orders)\b/.test(q) || /\bshift\s+(?:summary|sales|handover|report)\b/.test(q)) {
    const user = useAuthStore.getState().currentUser;
    if (!user) return { handled: false };
    let targetStaff = user;
    if (!/\b(my|meri|mere)\b/.test(q) && window.electronAPI.staff?.getAll) {
      const staffList = await ipc<any[]>(window.electronAPI.staff.getAll()).catch(() => []);
      const found = findBestMatch(staffList, (s) => s.name, q);
      if (found) targetStaff = found;
    }
    if (targetStaff.id !== user.id && !(await hasPerm('view_reports'))) {
      return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    }
    const range = extractDateRange(q);
    const shift = await ipc<any>(window.electronAPI.reports.shiftHandover(targetStaff.id, { startDate: range.startDate, endDate: range.endDate }));
    return {
      handled: true,
      moduleEn: 'Shift Summary',
      moduleHi: 'शिफ्ट सारांश',
      titleEn: `${shift.staffName}'s Shift (${range.labelEn})`,
      titleHi: `${shift.staffName} की शिफ्ट (${range.labelHi})`,
      bodyEn: `1. **Orders Handled:** ${shift.totalOrders ?? 0}\n2. **Total Revenue:** ${formatCurrency(shift.totalRevenue ?? 0)}\n3. **Collections:** Cash ${formatCurrency(shift.cashCollected ?? 0)} · Card ${formatCurrency(shift.cardCollected ?? 0)} · UPI ${formatCurrency(shift.upiCollected ?? 0)}`,
      bodyHi: `1. **संभाले गए ऑर्डर:** ${shift.totalOrders ?? 0}\n2. **कुल बिक्री:** ${formatCurrency(shift.totalRevenue ?? 0)}\n3. **कलेक्शन:** Cash ${formatCurrency(shift.cashCollected ?? 0)} · Card ${formatCurrency(shift.cardCollected ?? 0)} · UPI ${formatCurrency(shift.upiCollected ?? 0)}`,
      route: '/reports',
    };
  }

  // 9. Category-Wise & Table-Wise Sales Reports
  if (/\b(category wise|category sales|top category|best category|category revenue)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const rows = await ipc<any[]>(window.electronAPI.reports.categoryWiseSales({ startDate: range.startDate, endDate: range.endDate }));
    const sorted = [...rows].sort((a, b) => (b.totalRevenue ?? 0) - (a.totalRevenue ?? 0)).slice(0, 6);
    const list = sorted.map((r, i) => `${i + 1}. **${r.categoryName}** — ${formatCurrency(r.totalRevenue)} (${r.quantitySold} items)`).join('\n');
    return {
      handled: true,
      moduleEn: 'Category Sales',
      moduleHi: 'कैटेगरी बिक्री',
      titleEn: `Category Sales (${range.labelEn})`,
      titleHi: `कैटेगरी अनुसार बिक्री (${range.labelHi})`,
      bodyEn: sorted.length === 0 ? `1. No category sales found for **${range.labelEn}**.` : list,
      bodyHi: sorted.length === 0 ? `1. **${range.labelHi}** में कोई कैटेगरी बिक्री नहीं मिली।` : list,
      route: '/reports',
    };
  }

  if (/\b(table wise|table sales|top table|best table|table revenue|highest earning table)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const rows = await ipc<any[]>(window.electronAPI.reports.getTableWiseSales({ startDate: range.startDate, endDate: range.endDate }));
    const sorted = [...rows].sort((a, b) => (b.revenue ?? b.totalRevenue ?? 0) - (a.revenue ?? a.totalRevenue ?? 0)).slice(0, 6);
    const list = sorted.map((r, i) => `${i + 1}. **${r.tableName}** — ${formatCurrency(r.revenue ?? r.totalRevenue ?? 0)} (${r.completedOrders ?? r.totalOrders ?? 0} orders)`).join('\n');
    return {
      handled: true,
      moduleEn: 'Table-Wise Sales',
      moduleHi: 'टेबल अनुसार बिक्री',
      titleEn: `Table-Wise Sales (${range.labelEn})`,
      titleHi: `टेबल अनुसार बिक्री (${range.labelHi})`,
      bodyEn: sorted.length === 0 ? `1. No dine-in table sales found for **${range.labelEn}**.` : list,
      bodyHi: sorted.length === 0 ? `1. **${range.labelHi}** में कोई टेबल बिक्री नहीं मिली।` : list,
      route: '/reports?tab=table_sales',
    };
  }

  // 10. Total Orders Ever (All-Time DB count)
  if (/\b(total orders ever|orders in database|all orders count|lifetime orders)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const total = await ipc<number>(window.electronAPI.orders.count());
    return {
      handled: true,
      moduleEn: 'Database Orders',
      moduleHi: 'कुल ऑर्डर',
      titleEn: `Total Orders Recorded: ${total}`,
      titleHi: `कुल दर्ज ऑर्डर: ${total}`,
      bodyEn: `1. Total orders stored in Molecule POS: **${total}**.`,
      bodyHi: `1. Molecule POS डेटाबेस में कुल **${total}** ऑर्डर दर्ज हैं।`,
      route: '/reports',
    };
  }

  // 11. Discounts Summary
  if (/\b(discounts?|chhoot)\b/.test(q) && /\b(aaj|kal|today|yesterday|week|month|year|total|given|summary|how much|kitna|kitni|diya)\b/.test(q) && !/\b(offer|offers|how to|apply|remove|clear|hatao)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const days = await ipc<any[]>(window.electronAPI.reports.dailySales({ startDate: range.startDate, endDate: range.endDate }));
    const totalDisc = days.reduce((s, d) => s + (d.totalDiscount ?? 0), 0);
    const totalRev = days.reduce((s, d) => s + (d.totalRevenue ?? 0), 0);
    return {
      handled: true,
      moduleEn: 'Discounts Summary',
      moduleHi: 'डिस्काउंट सारांश',
      titleEn: `${range.labelEn} Discounts Given: ${formatCurrency(totalDisc)}`,
      titleHi: `${range.labelHi} दिया गया डिस्काउंट: ${formatCurrency(totalDisc)}`,
      bodyEn: `1. **Period:** \`${range.startDate}\` to \`${range.endDate}\`\n2. **Total Discounts:** ${formatCurrency(totalDisc)} (on **${formatCurrency(totalRev)}** revenue)`,
      bodyHi: `1. **अवधि:** \`${range.startDate}\` से \`${range.endDate}\`\n2. **कुल डिस्काउंट:** ${formatCurrency(totalDisc)} (कुल बिक्री **${formatCurrency(totalRev)}** पर)`,
      route: '/reports',
    };
  }

  // 12. Payment Reconciliation & Breakdown (single-mode "cash sale", "upi sales" included before generic Sales)
  if (/\b(payment reconciliation|reconcile payments)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const rec = await ipc<any>(window.electronAPI.payments.getReconciliation({ startDate: range.startDate, endDate: range.endDate }));
    const rows = Array.isArray(rec) ? rec : (Array.isArray(rec?.byMode) ? rec.byMode : null);
    if (rows) {
      const byMode = new Map<string, number>();
      let grand = 0;
      for (const r of rows) {
        const modeKey = String(r.paymentMode ?? r.mode ?? 'other').toLowerCase();
        const amt = Number(r.totalAmount ?? r.amount ?? 0);
        byMode.set(modeKey, (byMode.get(modeKey) ?? 0) + amt);
        grand += amt;
      }
      const modeLines = rows.map((r: any) => `   - **${String(r.paymentMode ?? r.mode).toUpperCase()}:** ${formatCurrency(r.totalAmount ?? r.amount ?? 0)} (${r.transactionCount ?? r.count ?? 0} bills)`).join('\n');
      return {
        handled: true,
        moduleEn: 'Payment Reconciliation',
        moduleHi: 'पेमेंट मिलान',
        titleEn: `Payment Reconciliation (${range.labelEn}): ${formatCurrency(grand)}`,
        titleHi: `पेमेंट मिलान (${range.labelHi}): ${formatCurrency(grand)}`,
        bodyEn: rows.length === 0 ? `1. No completed payments for **${range.labelEn}**.` : `1. **Period:** \`${range.startDate}\` to \`${range.endDate}\`\n2. **Cash:** ${formatCurrency(byMode.get('cash') ?? 0)} · **Card:** ${formatCurrency(byMode.get('card') ?? 0)} · **UPI:** ${formatCurrency(byMode.get('upi') ?? 0)}\n${modeLines}`,
        bodyHi: rows.length === 0 ? `1. **${range.labelHi}** में कोई पेमेंट नहीं मिला।` : `1. **अवधि:** \`${range.startDate}\` से \`${range.endDate}\`\n2. **Cash:** ${formatCurrency(byMode.get('cash') ?? 0)} · **Card:** ${formatCurrency(byMode.get('card') ?? 0)} · **UPI:** ${formatCurrency(byMode.get('upi') ?? 0)}\n${modeLines}`,
        route: '/reports?tab=payment_breakdown',
      };
    }
    return {
      handled: true,
      moduleEn: 'Payment Reconciliation',
      moduleHi: 'पेमेंट मिलान',
      titleEn: `Payment Reconciliation (${range.labelEn})`,
      titleHi: `पेमेंट मिलान (${range.labelHi})`,
      bodyEn: `1. **Period:** \`${range.startDate}\` to \`${range.endDate}\`\n2. **Cash:** ${formatCurrency(rec?.cash ?? 0)} · **Card:** ${formatCurrency(rec?.card ?? 0)} · **UPI:** ${formatCurrency(rec?.upi ?? 0)}\n3. **Total:** ${formatCurrency(rec?.total ?? 0)}`,
      bodyHi: `1. **अवधि:** \`${range.startDate}\` से \`${range.endDate}\`\n2. **Cash:** ${formatCurrency(rec?.cash ?? 0)} · **Card:** ${formatCurrency(rec?.card ?? 0)} · **UPI:** ${formatCurrency(rec?.upi ?? 0)}\n3. **कुल राशि:** ${formatCurrency(rec?.total ?? 0)}`,
      route: '/reports?tab=payment_breakdown',
    };
  }

  if (
    /\b(payment|payments|cash vs card|upi vs cash|payment breakdown|payment mix)\b/.test(q) ||
    /\b(cash|upi|card|wallet)\s+(?:sales?|revenue|collection|total|received|bikri|kitna)\b/.test(q) ||
    /\b(?:today|yesterday|this week|this month|aaj)\b.*\b(cash|upi|card|wallet)\b/.test(q)
  ) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const rows = await ipc<any[]>(window.electronAPI.reports.paymentSummary({ startDate: range.startDate, endDate: range.endDate }));
    const modeFilterMatch = q.match(/\b(cash|upi|card|wallet)\b/);
    const singleMode = modeFilterMatch && !/\bvs\b|\bbreakdown\b|\bmix\b|\ball\b/.test(q) ? modeFilterMatch[1] : null;
    const filtered = singleMode ? rows.filter((r) => String(r.paymentMode ?? r.mode).toLowerCase() === singleMode) : rows;
    const total = filtered.reduce((s, r) => s + (r.totalAmount ?? 0), 0);
    const lines = filtered.map((r, idx) => `${idx + 1}. **${String(r.paymentMode ?? r.mode).toUpperCase()}:** ${formatCurrency(r.totalAmount)} (${r.transactionCount} bills${r.tipAmount > 0 ? `, Tips ${formatCurrency(r.tipAmount)}` : ''})`).join('\n');
    const modeTitle = singleMode ? `${singleMode.toUpperCase()} Payments` : 'Payments';
    return {
      handled: true,
      moduleEn: 'Payments Summary',
      moduleHi: 'पेमेंट हिसाब',
      titleEn: `${range.labelEn} ${modeTitle}: ${formatCurrency(total)}`,
      titleHi: `${range.labelHi} ${singleMode ? `${singleMode.toUpperCase()} ` : ''}पेमेंट: ${formatCurrency(total)}`,
      bodyEn: filtered.length === 0 ? `1. No completed ${singleMode ? `${singleMode.toUpperCase()} ` : ''}payments for **${range.labelEn}**.` : lines,
      bodyHi: filtered.length === 0 ? `1. **${range.labelHi}** के लिए कोई पेमेंट रिकॉर्ड नहीं मिला।` : lines,
      route: '/reports?tab=payment_breakdown',
    };
  }

  // 13. GST / Tax Collected (before generic Revenue/Sales)
  if (/\b(gst|tax|vat|cgst|sgst)\b/.test(q) && !/\b(set|change|configure|slab|rate|inclusive)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const rows = await ipc<any[]>(window.electronAPI.reports.gstReport({ startDate: range.startDate, endDate: range.endDate }));
    const totalTax = rows.reduce((s, r) => s + (r.totalTax ?? 0), 0);
    const taxable = rows.reduce((s, r) => s + (r.taxableAmount ?? 0), 0);
    const slabs = rows.map((r) => `   - **${r.taxRate}%:** Taxable ${formatCurrency(r.taxableAmount)} → Tax ${formatCurrency(r.totalTax)} (${r.invoiceCount} invoices)`).join('\n');
    return {
      handled: true,
      moduleEn: 'GST / Tax Report',
      moduleHi: 'GST / टैक्स रिपोर्ट',
      titleEn: `${range.labelEn} Tax Collected: ${formatCurrency(totalTax)}`,
      titleHi: `${range.labelHi} कुल टैक्स: ${formatCurrency(totalTax)}`,
      bodyEn: rows.length === 0
        ? `1. No taxable invoices recorded for **${range.labelEn}**.`
        : `1. **Taxable Amount:** ${formatCurrency(taxable)} · **Total Tax:** ${formatCurrency(totalTax)}\n${slabs}`,
      bodyHi: rows.length === 0
        ? `1. **${range.labelHi}** में कोई टैक्स इनवॉइस नहीं मिला।`
        : `1. **टैक्स योग्य राशि:** ${formatCurrency(taxable)} · **कुल टैक्स:** ${formatCurrency(totalTax)}\n${slabs}`,
      route: '/reports?tab=gst',
    };
  }

  // 14. Top Selling / Slowest Selling Dishes (including Hinglish & custom N count)
  if (/\b(top selling|top (?:\d+\s+)?(?:items?|dishes?)|best ?sellers?|best selling|most sold|popular dishes?|popular items?|slow ?moving(?: items?)?|slowest selling|worst selling|lowest selling|least sold|bottom \d+|sabse zyada.*bika|zyada bika|sabse kam.*bika)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const items = await ipc<any[]>(window.electronAPI.reports.itemWiseSales({ startDate: range.startDate, endDate: range.endDate }));
    const nMatch = q.match(/\b(?:top|bottom)\s+(\d+)\b/);
    const limit = nMatch ? Math.min(20, Math.max(1, parseInt(nMatch[1], 10))) : 5;
    const isBottom = /\b(slow ?moving|slowest selling|worst selling|lowest selling|least sold|bottom \d+|sabse kam)\b/.test(q);
    const picked = [...items]
      .sort((a, b) => isBottom ? (a.quantitySold ?? 0) - (b.quantitySold ?? 0) : (b.quantitySold ?? 0) - (a.quantitySold ?? 0))
      .slice(0, limit);
    const list = picked.map((it, idx) => `${idx + 1}. **${it.name}** — \`${it.quantitySold}\` sold (${formatCurrency(it.totalRevenue)})`).join('\n');
    return {
      handled: true,
      moduleEn: 'Item Sales',
      moduleHi: 'आइटम बिक्री',
      titleEn: `${isBottom ? 'Slowest Moving' : 'Top Selling'} Dishes (${range.labelEn})`,
      titleHi: `${isBottom ? 'सबसे कम बिकने वाली' : 'सबसे ज़्यादा बिकने वाली'} डिश (${range.labelHi})`,
      bodyEn: picked.length === 0 ? `1. No completed item sales for **${range.labelEn}**.` : list,
      bodyHi: picked.length === 0 ? `1. **${range.labelHi}** में कोई डिश बिक्री नहीं मिली।` : list,
      route: '/reports?tab=item_sales',
    };
  }

  // 15. Revenue, Sales & Completed Order/Bill Counts (English + Hinglish)
  if (
    (/\b(revenue|revinew|revenew|sales|sale|bikri|earning|income|collection|kamai|dhandha|turnover|hisab|average ticket|avg order)\b/.test(q) ||
      (/\b(total orders?|order count|how many orders?|total bills?|how many bills?|kitne order|kitne bill|bill bane|bill kate)\b/.test(q) &&
        !/\b(active|open|held|hold|on hold|cancel|cancelled|void|pending|running|ready|pickup|pick up|preparing|prepared|cooking|served|kitchen|kot|unpaid|parcel|parcels|taiyar|tayar|ban rahe)\b/.test(q))) &&
    !/\b(staff|table|category|item|items|dish|dishes)\b/.test(q)
  ) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const isSingleDay = range.startDate === range.endDate;

    if (isSingleDay) {
      const s = await ipc<any>(window.electronAPI.reports.dayEndSummary({ startDate: range.startDate, endDate: range.endDate }));
      const payText = (s.paymentBreakdown ?? [])
        .map((p: any) => `   - **${String(p.mode ?? p.paymentMode ?? 'OTHER').toUpperCase()}:** ${formatCurrency(p.total ?? p.totalAmount ?? 0)} (${p.count ?? p.transactionCount ?? 0} bills)`)
        .join('\n');
      return {
        handled: true,
        moduleEn: 'Sales Pulse',
        moduleHi: 'बिक्री रिपोर्ट',
        titleEn: `${range.labelEn} Revenue: ${formatCurrency(s.totalRevenue ?? 0)}`,
        titleHi: `${range.labelHi} की कुल बिक्री: ${formatCurrency(s.totalRevenue ?? 0)}`,
        bodyEn: `1. **Date:** ${range.startDate}\n2. **Total Orders:** ${s.totalOrders ?? 0} (**Avg Ticket:** ${formatCurrency(s.averageOrderValue ?? 0)})\n3. **Tax:** ${formatCurrency(s.totalTax ?? 0)} · **Discounts:** ${formatCurrency(s.totalDiscount ?? 0)}\n${payText ? `4. **Payment Mix:**\n${payText}` : ''}`.trim(),
        bodyHi: `1. **तारीख:** ${range.startDate}\n2. **कुल ऑर्डर:** ${s.totalOrders ?? 0} (**औसत बिल:** ${formatCurrency(s.averageOrderValue ?? 0)})\n3. **टैक्स:** ${formatCurrency(s.totalTax ?? 0)} · **डिस्काउंट:** ${formatCurrency(s.totalDiscount ?? 0)}\n${payText ? `4. **पेमेंट हिसाब:**\n${payText}` : ''}`.trim(),
        route: '/reports?tab=daily_sales',
      };
    }

    const days = await ipc<any[]>(window.electronAPI.reports.dailySales({ startDate: range.startDate, endDate: range.endDate }));
    const rev = days.reduce((sum, d) => sum + (d.totalRevenue ?? 0), 0);
    const orders = days.reduce((sum, d) => sum + (d.totalOrders ?? 0), 0);
    const tax = days.reduce((sum, d) => sum + (d.totalTax ?? 0), 0);
    const disc = days.reduce((sum, d) => sum + (d.totalDiscount ?? 0), 0);
    const avg = orders > 0 ? Math.round(rev / orders) : 0;
    return {
      handled: true,
      moduleEn: 'Sales Pulse',
      moduleHi: 'बिक्री रिपोर्ट',
      titleEn: `${range.labelEn} Revenue: ${formatCurrency(rev)}`,
      titleHi: `${range.labelHi} की कुल बिक्री: ${formatCurrency(rev)}`,
      bodyEn: `1. **Period:** \`${range.startDate}\` to \`${range.endDate}\`\n2. **Completed Orders:** ${orders} (**Avg Order:** ${formatCurrency(avg)})\n3. **Total Tax:** ${formatCurrency(tax)} · **Total Discount:** ${formatCurrency(disc)}`,
      bodyHi: `1. **अवधि:** \`${range.startDate}\` से \`${range.endDate}\`\n2. **पूरे ऑर्डर:** ${orders} (**औसत बिल:** ${formatCurrency(avg)})\n3. **कुल टैक्स:** ${formatCurrency(tax)} · **कुल डिस्काउंट:** ${formatCurrency(disc)}`,
      route: '/reports?tab=daily_sales',
    };
  }

  // 16. Busy Hours
  if (/\b(busiest hour|busiest day|peak hour|peak time|crowd)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const bh = await ipc<any>(window.electronAPI.reports.busyHours({ startDate: range.startDate, endDate: range.endDate }));
    const peakHour = (bh?.byHour ?? []).reduce((best: any, cur: any) => (!best || cur.orders > best.orders ? cur : best), null);
    const peakDay = (bh?.byWeekday ?? []).reduce((best: any, cur: any) => (!best || cur.orders > best.orders ? cur : best), null);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const fmtHr = (h: number) => `${h % 12 || 12}:00 ${h >= 12 ? 'PM' : 'AM'}`;
    return {
      handled: true,
      moduleEn: 'Busy Hours',
      moduleHi: 'पीक समय',
      titleEn: `Busiest Times (${range.labelEn})`,
      titleHi: `सबसे व्यस्त समय (${range.labelHi})`,
      bodyEn: !peakHour || peakHour.orders === 0
        ? `1. No completed orders found for **${range.labelEn}**.`
        : `1. **Busiest Hour:** ${fmtHr(peakHour.bucket)} (**${peakHour.orders}** orders, ${formatCurrency(peakHour.revenue)})\n2. **Busiest Day:** ${days[peakDay.bucket] ?? '-'} (**${peakDay.orders}** orders)`,
      bodyHi: !peakHour || peakHour.orders === 0
        ? `1. **${range.labelHi}** में कोई ऑर्डर नहीं मिला।`
        : `1. **सबसे व्यस्त समय:** ${fmtHr(peakHour.bucket)} (**${peakHour.orders}** ऑर्डर, ${formatCurrency(peakHour.revenue)})\n2. **सबसे व्यस्त दिन:** ${days[peakDay.bucket] ?? '-'} (**${peakDay.orders}** ऑर्डर)`,
      route: '/reports',
    };
  }

  // 17. Staff Performance & Kitchen Prep Time
  if (/\b(staff sales|staff performance|top cashier|best staff|staff revenue)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const rows = await ipc<any[]>(window.electronAPI.reports.staffPerformance({ startDate: range.startDate, endDate: range.endDate }));
    const list = rows.slice(0, 5).map((r, i) => `${i + 1}. **${r.staffName}** — ${formatCurrency(r.totalRevenue)} (${r.totalOrders} orders)`).join('\n');
    return {
      handled: true,
      moduleEn: 'Staff Performance',
      moduleHi: 'स्टाफ प्रदर्शन',
      titleEn: `Staff Sales (${range.labelEn})`,
      titleHi: `स्टाफ बिक्री (${range.labelHi})`,
      bodyEn: rows.length === 0 ? '1. No staff sales data found.' : list,
      bodyHi: rows.length === 0 ? '1. कोई स्टाफ बिक्री डेटा नहीं मिला।' : list,
      route: '/reports',
    };
  }

  if (/\b(prep time|slowest item|kitchen prep|average prep)\b/.test(q)) {
    if (!(await hasPerm('view_reports'))) return deniedResult('View Reports', 'रिपोर्ट्स देखने');
    const range = extractDateRange(q);
    const rows = await ipc<any[]>(window.electronAPI.reports.kitchenPrepTime({ startDate: range.startDate, endDate: range.endDate }));
    const avgAll = rows.length > 0 ? (rows.reduce((s, r) => s + r.avgPrepMinutes, 0) / rows.length).toFixed(1) : '0';
    const top = rows.slice(0, 4).map((r) => `   - **${r.itemName}:** \`${r.avgPrepMinutes} min\` (${r.orderCount} orders)`).join('\n');
    return {
      handled: true,
      moduleEn: 'Kitchen Prep',
      moduleHi: 'किचन तैयारी समय',
      titleEn: `Avg Prep Time (${range.labelEn}): ${avgAll} min`,
      titleHi: `औसत तैयारी समय (${range.labelHi}): ${avgAll} मिनट`,
      bodyEn: rows.length === 0 ? '1. No completed KOT prep times recorded yet.' : `1. **Overall Average:** \`${avgAll} min\`\n2. **Slowest Dishes:**\n${top}`,
      bodyHi: rows.length === 0 ? '1. अभी कोई पूरा हुआ KOT समय रिकॉर्ड नहीं है।' : `1. **कुल औसत:** \`${avgAll} मिनट\`\n2. **सबसे धीमी डिश:**\n${top}`,
      route: '/reports',
    };
  }

  // 18. Order Lookup by Number
  if (/\b(order)\b/.test(q) && (/#\d+|ord-[a-z0-9-]+/i.test(q) || /\b(find|check|status of)\b/.test(q))) {
    const numMatch = q.match(/(?:#(\d+)|(ord-[a-z0-9-]+))/i);
    if (numMatch) {
      const term = (numMatch[2] || numMatch[1]).toLowerCase();
      const [activeOrders, recentOrders] = await Promise.all([
        ipc<any[]>(window.electronAPI.orders.getActive()).catch(() => []),
        ipc<any[]>(window.electronAPI.orders.getAll({ limit: 50 })).catch(() => []),
      ]);
      const combined = [...activeOrders, ...recentOrders];
      const match = combined.find((o) => String(o.orderNumber || '').toLowerCase().includes(term));
      if (!match) {
        return {
          handled: true,
          moduleEn: 'Order Lookup',
          moduleHi: 'ऑर्डर खोज',
          titleEn: `Order "${term}" Not Found`,
          titleHi: `ऑर्डर "${term}" नहीं मिला`,
          bodyEn: `1. No recent or active order matched **${term}**. Search full history in **Reports → Order History**.`,
          bodyHi: `1. **${term}** नंबर का कोई हालिया या चालू ऑर्डर नहीं मिला। **Reports → Order History** में खोजें।`,
          route: '/reports',
        };
      }
      const payments = await ipc<any[]>(window.electronAPI.payments.getByOrder(match.id)).catch(() => []);
      const payLine = payments.length > 0
        ? `\n3. **Payments:** ${payments.map((p) => `${String(p.paymentMode ?? p.mode).toUpperCase()} ${formatCurrency(p.amount ?? 0)}`).join(' + ')}`
        : '';
      return {
        handled: true,
        moduleEn: 'Order Lookup',
        moduleHi: 'ऑर्डर खोज',
        titleEn: `Order #${match.orderNumber} — ${String(match.status).toUpperCase()}`,
        titleHi: `ऑर्डर #${match.orderNumber} — ${String(match.status).toUpperCase()}`,
        bodyEn: `1. **Type:** ${match.orderType}${match.tableName ? ` (${match.tableName})` : ''}\n2. **Grand Total:** ${formatCurrency(match.grandTotal ?? 0)}${payLine}`,
        bodyHi: `1. **प्रकार:** ${match.orderType}${match.tableName ? ` (${match.tableName})` : ''}\n2. **कुल राशि:** ${formatCurrency(match.grandTotal ?? 0)}${payLine}`,
        route: match.status === 'active' || match.status === 'hold' ? '/billing' : '/reports',
      };
    }
  }

  // 19. Floors List
  if (/\b(floors?)\b/.test(q) && /\b(list|show|how many|all|total)\b/.test(q)) {
    const floors = await ipc<any[]>(window.electronAPI.tables.getFloors()).catch(() => []);
    const names = floors.map((f) => f.name).join(', ');
    return {
      handled: true,
      moduleEn: 'Floors',
      moduleHi: 'फ्लोर्स',
      titleEn: `Total Floors: ${floors.length}`,
      titleHi: `कुल फ्लोर्स: ${floors.length}`,
      bodyEn: `1. **Floors (${floors.length}):** ${names || 'None'}`,
      bodyHi: `1. **फ्लोर्स (${floors.length}):** ${names || 'कोई नहीं'}`,
      route: '/tables',
    };
  }

  // 20. Live Tables, Tables Over 2 Hours, Floor Filter, & Specific Table Itemized Bill Lookup
  const tablesList = await ipc<any[]>(window.electronAPI.tables.getAll()).catch(() => []);
  const matchedTableDirect = resolveTable(tablesList, q);
  if (
    (/\b(tables?|khali|occupied|bhari)\b/.test(q) && /\b(free|occupied|open|available|status|how many|which|what is on|bill|total|amount|items|on|over 2 hours|long|longest|kitne|kitni|kaun|batao|reserved|dirty|bhari)\b/.test(q)) ||
    (matchedTableDirect && /\b(bill|order|status|free|occupied|what|items|total|amount|kitna)\b/.test(q))
  ) {
    const specificTable = matchedTableDirect || resolveTable(tablesList, q);

    if (/\b(over 2 hours|2 hours|long|longest)\b/.test(q)) {
      const activeOrders = await ipc<any[]>(window.electronAPI.orders.getActive()).catch(() => []);
      const now = Date.now();
      const longOnes = activeOrders.filter((o) => {
        if (!o.tableId && !o.tableName) return false;
        const ts = new Date((o.createdAt || '').replace(' ', 'T') + (String(o.createdAt).includes('Z') ? '' : 'Z')).getTime();
        return Number.isFinite(ts) && now - ts >= 120 * 60 * 1000;
      });
      const list = longOnes.map((o) => `   - **${o.tableName || `Table ${o.tableId}`}** (#${o.orderNumber}, ${formatCurrency(o.grandTotal ?? 0)})`).join('\n');
      return {
        handled: true,
        moduleEn: 'Live Floor Status',
        moduleHi: 'लाइव फ्लोर स्थिति',
        titleEn: `Tables Occupied ≥ 2 Hours: ${longOnes.length}`,
        titleHi: `2 घंटे से ज़्यादा भरी टेबल्स: ${longOnes.length}`,
        bodyEn: longOnes.length === 0 ? '1. No tables have been occupied for 2+ hours.' : `1. **Long-Running Tables:**\n${list}`,
        bodyHi: longOnes.length === 0 ? '1. अभी कोई टेबल 2 घंटे से ज़्यादा समय से भरी नहीं है।' : `1. **2 घंटे से ज़्यादा भरी टेबल्स:**\n${list}`,
        route: '/tables',
      };
    }

    if (specificTable && /\b(what|bill|order|status|on|free|total|amount|items|kitna)\b/.test(q) && !/\b(how many|all tables|free tables|occupied tables|which tables|kaun si|kitni)\b/.test(q)) {
      const order = await getTableActiveOrder(specificTable.id);
      const itemLines = order?.items?.length
        ? `\n3. **Items:**\n${order.items.slice(0, 6).map((it: any) => `   - ${it.quantity}× **${it.name}** (${formatCurrency(it.total ?? it.unitPrice * it.quantity)})`).join('\n')}`
        : '';
      return {
        handled: true,
        moduleEn: 'Live Table Status',
        moduleHi: 'लाइव टेबल स्थिति',
        titleEn: `${specificTable.name} — ${String(specificTable.status).toUpperCase()}`,
        titleHi: `${specificTable.name} — ${String(specificTable.status).toUpperCase()}`,
        bodyEn: order
          ? `1. **Order:** #${order.orderNumber} (${order.status})\n2. **Current Total:** ${formatCurrency(order.grandTotal ?? 0)}${itemLines}`
          : `1. **${specificTable.name}** (capacity ${specificTable.capacity}) is currently **${specificTable.status}** with no active bill.`,
        bodyHi: order
          ? `1. **ऑर्डर:** #${order.orderNumber} (${order.status})\n2. **वर्तमान बिल:** ${formatCurrency(order.grandTotal ?? 0)}${itemLines}`
          : `1. **${specificTable.name}** (क्षमता ${specificTable.capacity}) अभी **${specificTable.status}** है और कोई सक्रिय बिल नहीं है।`,
        route: '/tables',
      };
    }

    const floors = await ipc<any[]>(window.electronAPI.tables.getFloors()).catch(() => []);
    const floorMatch = findBestMatch(floors, (f) => f.name, q);
    const scopeTables = floorMatch
      ? await ipc<any[]>(window.electronAPI.tables.getByFloor(floorMatch.id)).catch(() => tablesList.filter((t) => t.floorId === floorMatch.id))
      : tablesList;

    const free = scopeTables.filter((t) => t.status === 'free');
    const occupied = scopeTables.filter((t) => t.status === 'occupied');
    const reserved = scopeTables.filter((t) => t.status === 'reserved');
    const dirty = scopeTables.filter((t) => t.status === 'dirty');
    const freeNames = free.slice(0, 12).map((t) => t.name).join(', ');
    const occNames = occupied.slice(0, 12).map((t) => t.name).join(', ');
    const scopeLabel = floorMatch ? ` (${floorMatch.name})` : '';
    return {
      handled: true,
      moduleEn: 'Live Floor Status',
      moduleHi: 'लाइव फ्लोर स्थिति',
      titleEn: `Tables${scopeLabel}: ${free.length} Free · ${occupied.length} Occupied`,
      titleHi: `टेबल्स${scopeLabel}: ${free.length} खाली · ${occupied.length} भरी`,
      bodyEn: `1. **Free (${free.length}):** ${freeNames || 'None'}\n2. **Occupied (${occupied.length}):** ${occNames || 'None'} · **Reserved:** ${reserved.length} · **Dirty:** ${dirty.length}`,
      bodyHi: `1. **खाली (${free.length}):** ${freeNames || 'कोई नहीं'}\n2. **भरी (${occupied.length}):** ${occNames || 'कोई नहीं'} · **Reserved:** ${reserved.length} · **Dirty:** ${dirty.length}`,
      route: '/tables',
    };
  }

  // 21. Active Orders / Held Orders / Active Parcels
  if (/\b(active orders?|open orders?|held orders?|hold orders?|active parcels?|running orders?|pending bills?)\b/.test(q)) {
    const active = await ipc<any[]>(window.electronAPI.orders.getActive());
    const held = active.filter((o) => o.status === 'hold');
    const parcels = active.filter((o) => o.orderType === 'takeaway');
    const totalPending = active.reduce((s, o) => s + (o.grandTotal ?? 0), 0);
    const list = active
      .slice(0, 5)
      .map((o) => `   - **#${o.orderNumber}** (${o.tableName || (o.orderType === 'takeaway' ? `Parcel${o.parcelName ? ` · ${o.parcelName}` : ''}` : o.orderType)}, ${o.status}) — ${formatCurrency(o.grandTotal ?? 0)}`)
      .join('\n');
    return {
      handled: true,
      moduleEn: 'Active Orders',
      moduleHi: 'सक्रिय ऑर्डर',
      titleEn: `Active Orders: ${active.length} (${formatCurrency(totalPending)})`,
      titleHi: `सक्रिय ऑर्डर: ${active.length} (${formatCurrency(totalPending)})`,
      bodyEn: `1. **Total Open Orders:** ${active.length} (Value: **${formatCurrency(totalPending)}**)\n2. **Held Orders:** ${held.length} · **Takeaway Parcels:** ${parcels.length}${list ? `\n3. **Recent Open:**\n${list}` : ''}`,
      bodyHi: `1. **कुल खुले ऑर्डर:** ${active.length} (राशि: **${formatCurrency(totalPending)}**)\n2. **Hold ऑर्डर:** ${held.length} · **Takeaway पार्सल:** ${parcels.length}${list ? `\n3. **सक्रिय ऑर्डर:**\n${list}` : ''}`,
      route: '/billing',
    };
  }

  // 22. Kitchen Ready for Pickup / Preparing / Pending / Overdue / Station KOTs
  if (/\b(main kitchen|tandoor|bar|dessert)\b/.test(q) && /\b(kots?|pending|queue|orders?)\b/.test(q)) {
    const station = q.includes('main') ? 'main_kitchen' : q.includes('tandoor') ? 'tandoor' : q.includes('bar') ? 'bar' : 'dessert';
    const kots = await ipc<any[]>(window.electronAPI.kot.getByStation(station)).catch(() => []);
    const list = kots.slice(0, 6).map((k) => `   - **${k.kotNumber}** (${k.tableName || k.orderType}, ${k.status})`).join('\n');
    return {
      handled: true,
      moduleEn: `Kitchen Station (${station})`,
      moduleHi: `किचन स्टेशन (${station})`,
      titleEn: `${station} Active KOTs: ${kots.length}`,
      titleHi: `${station} सक्रिय KOT: ${kots.length}`,
      bodyEn: kots.length === 0 ? `1. No active KOTs at **${station}**.` : `1. **Active Tickets (${kots.length}):**\n${list}`,
      bodyHi: kots.length === 0 ? `1. **${station}** पर कोई सक्रिय KOT नहीं है।` : `1. **सक्रिय टिकट (${kots.length}):**\n${list}`,
      route: '/kitchen',
    };
  }

  if (
    /\b(ready for pickup|ready to serve|pickup ready|taiyar|tayar)\b/.test(q) ||
    (/\b(kots?|orders?|kitchen)\b/.test(q) && /\b(ready|preparing|prepared|cooking|overdue|pending in kitchen|kitchen queue)\b/.test(q)) ||
    (/\b(kots?)\b/.test(q) && /\b(pending|active|kitchen|how many|status|kitne)\b/.test(q))
  ) {
    const [kots, activeOrders] = await Promise.all([
      ipc<any[]>(window.electronAPI.kot.getActive()).catch(() => []),
      ipc<any[]>(window.electronAPI.orders.getActive()).catch(() => []),
    ]);
    const now = Date.now();
    const overdue = kots.filter((k) => {
      const t = new Date((k.createdAt || '').replace(' ', 'T') + (String(k.createdAt).includes('Z') ? '' : 'Z')).getTime();
      return Number.isFinite(t) && now - t >= 20 * 60 * 1000;
    });
    const prepKots = kots.filter((k) => k.status === 'preparing');
    const pendingKots = kots.filter((k) => k.status === 'pending');
    const readyKots = kots.filter((k) => k.status === 'ready');

    // Also inspect active orders whose items are all/partially marked ready
    const readyOrderIds = new Set<number>(readyKots.map((k) => k.orderId).filter(Boolean));
    for (const o of activeOrders) {
      const statuses = (o.items ?? []).map((it: any) => it.kotStatus ?? it.kot_status);
      if (statuses.some((s: string) => s === 'ready')) {
        readyOrderIds.add(o.id);
      }
    }

    const isReadyFocus = /\b(ready|pickup|pick up|taiyar|tayar|serve)\b/.test(q);
    if (isReadyFocus) {
      const orderById = new Map<number, any>(activeOrders.map((o) => [o.id, o]));
      const readyList = Array.from(readyOrderIds).slice(0, 6).map((oid) => {
        const ord = orderById.get(oid);
        const kot = readyKots.find((k) => k.orderId === oid);
        const num = ord?.orderNumber || kot?.orderNumber || `Order #${oid}`;
        const label = ord?.tableName || kot?.tableName || (ord?.parcelName ? `Parcel · ${ord.parcelName}` : (ord?.orderType || kot?.orderType || 'Order'));
        return `   - **#${num}** (${label}${kot?.kotNumber ? ` · ${kot.kotNumber}` : ''})`;
      }).join('\n');
      return {
        handled: true,
        moduleEn: 'Orders Ready for Pickup',
        moduleHi: 'पिकअप के लिए तैयार ऑर्डर',
        titleEn: `Ready for Pickup: ${readyOrderIds.size} Order${readyOrderIds.size === 1 ? '' : 's'} (${readyKots.length} KOT${readyKots.length === 1 ? '' : 's'})`,
        titleHi: `पिकअप के लिए तैयार: ${readyOrderIds.size} ऑर्डर (${readyKots.length} KOT)`,
        bodyEn:
          readyOrderIds.size === 0
            ? `1. No orders are currently marked **Ready for Pickup**.\n2. **In Kitchen:** ${prepKots.length} Preparing · ${pendingKots.length} Pending · ${overdue.length} Overdue (≥20m)`
            : `1. **Orders Ready (${readyOrderIds.size}):**\n${readyList}\n2. **Also in Kitchen:** ${prepKots.length} Preparing · ${pendingKots.length} Pending · ${overdue.length} Overdue`,
        bodyHi:
          readyOrderIds.size === 0
            ? `1. अभी कोई भी ऑर्डर **Ready for Pickup** नहीं है।\n2. **किचन में:** ${prepKots.length} बन रहे हैं · ${pendingKots.length} पेंडिंग · ${overdue.length} देरी से`
            : `1. **तैयार ऑर्डर (${readyOrderIds.size}):**\n${readyList}\n2. **किचन में बाकी:** ${prepKots.length} बन रहे हैं · ${pendingKots.length} पेंडिंग · ${overdue.length} देरी से`,
        route: '/kitchen?status=ready',
      };
    }

    return {
      handled: true,
      moduleEn: 'Kitchen Display',
      moduleHi: 'किचन डिस्प्ले',
      titleEn: `Active KOTs in Kitchen: ${kots.length}`,
      titleHi: `किचन में सक्रिय KOT: ${kots.length}`,
      bodyEn: `1. **Total Active KOTs:** ${kots.length}\n2. **Pending:** ${pendingKots.length} · **Preparing:** ${prepKots.length} · **Ready for Pickup:** ${readyKots.length} (${readyOrderIds.size} orders) · **Overdue (≥20m):** ${overdue.length}`,
      bodyHi: `1. **कुल सक्रिय KOT:** ${kots.length}\n2. **Pending:** ${pendingKots.length} · **Preparing:** ${prepKots.length} · **Ready:** ${readyKots.length} (${readyOrderIds.size} ऑर्डर) · **Overdue (≥20m):** ${overdue.length}`,
      route: '/kitchen',
    };
  }

  // 23. Customers: Loyalty History, Phone OR Name Lookup, Top Customers, & Total Count
  const custSearchMatch = q.match(/\b(?:find|search|lookup)\s+customer\s+(.+)/);
  if (
    custSearchMatch ||
    (/\b(customers?|loyalty points?|loyalty history|vip customers?|grahak)\b/.test(q) && (/\b\d{4,10}\b/.test(q) || /\b(total|how many|count|check|lookup|points|history|top|best|highest|recent orders?|last orders?)\b/.test(q)))
  ) {
    if (!(await hasPerm('view_customers'))) return deniedResult('View Customers', 'ग्राहक देखने');
    const phoneMatch = q.match(/\b(\d{4,10})\b/);
    const searchTerm = phoneMatch ? phoneMatch[1] : custSearchMatch?.[1]?.trim();
    if (searchTerm) {
      const matches = await ipc<any[]>(window.electronAPI.customers.search(searchTerm)).catch(() => []);
      const c = matches[0];
      if (!c) {
        return {
          handled: true,
          moduleEn: 'Customers',
          moduleHi: 'ग्राहक',
          titleEn: 'Customer Not Found',
          titleHi: 'ग्राहक नहीं मिला',
          bodyEn: `1. No customer found matching **${searchTerm}**.`,
          bodyHi: `1. **${searchTerm}** से जुड़ा कोई ग्राहक नहीं मिला।`,
          route: '/customers',
        };
      }

      if (/\b(loyalty history|points history)\b/.test(q)) {
        const hist = await ipc<any[]>(window.electronAPI.customers.getLoyalty(c.id)).catch(() => []);
        const list = hist.slice(0, 6).map((h) => `   - **${h.points > 0 ? `+${h.points}` : h.points} pts** (${h.description || 'Transaction'})`).join('\n');
        return {
          handled: true,
          moduleEn: 'Loyalty History',
          moduleHi: 'लॉयल्टी हिस्ट्री',
          titleEn: `Loyalty History: ${c.phone || c.name}`,
          titleHi: `लॉयल्टी हिस्ट्री: ${c.phone || c.name}`,
          bodyEn: hist.length === 0 ? `1. No loyalty transactions yet for **${c.phone}** (${c.loyaltyPoints ?? 0} pts).` : `1. **Current Balance:** ${c.loyaltyPoints ?? 0} pts\n2. **Recent Activity:**\n${list}`,
          bodyHi: hist.length === 0 ? `1. **${c.phone}** के लिए कोई लॉयल्टी लेन-देन नहीं है (${c.loyaltyPoints ?? 0} pts)।` : `1. **वर्तमान बैलेंस:** ${c.loyaltyPoints ?? 0} pts\n2. **हाल के लेन-देन:**\n${list}`,
          route: '/customers',
        };
      }

      const recent = await ipc<any[]>(window.electronAPI.orders.getByCustomer(c.id, 3)).catch(() => []);
      const ordList = recent.map((o) => `   - **#${o.orderNumber}** — ${formatCurrency(o.grandTotal ?? 0)}`).join('\n');
      return {
        handled: true,
        moduleEn: 'Customers & Loyalty',
        moduleHi: 'ग्राहक व लॉयल्टी',
        titleEn: `Customer: ${c.name ? `${c.name} (${c.phone || ''})` : c.phone}`,
        titleHi: `ग्राहक: ${c.name ? `${c.name} (${c.phone || ''})` : c.phone}`,
        bodyEn: `1. **Loyalty Points:** ${c.loyaltyPoints ?? 0}\n2. **Total Visits:** ${c.totalVisits ?? 0} · **Total Spent:** ${formatCurrency(c.totalSpent ?? 0)}${ordList ? `\n3. **Recent Orders:**\n${ordList}` : ''}`,
        bodyHi: `1. **लॉयल्टी पॉइंट्स:** ${c.loyaltyPoints ?? 0}\n2. **कुल विज़िट:** ${c.totalVisits ?? 0} · **कुल खर्च:** ${formatCurrency(c.totalSpent ?? 0)}${ordList ? `\n3. **हाल के ऑर्डर:**\n${ordList}` : ''}`,
        route: '/customers',
      };
    }

    const all = await ipc<any[]>(window.electronAPI.customers.getAll());
    if (/\b(top|best|highest|vip)\b/.test(q)) {
      const byPts = /\b(points?|coins?)\b/.test(q);
      const top5 = [...all].sort((a, b) => byPts ? (b.loyaltyPoints ?? 0) - (a.loyaltyPoints ?? 0) : (b.totalSpent ?? 0) - (a.totalSpent ?? 0)).slice(0, 5);
      const list = top5.map((c, i) => `${i + 1}. **${c.phone || c.name}** — ${formatCurrency(c.totalSpent ?? 0)} (${c.loyaltyPoints ?? 0} pts, ${c.totalVisits ?? 0} visits)`).join('\n');
      return {
        handled: true,
        moduleEn: 'Top Customers',
        moduleHi: 'शीर्ष ग्राहक',
        titleEn: `Top ${top5.length} Customers`,
        titleHi: `शीर्ष ${top5.length} ग्राहक`,
        bodyEn: top5.length === 0 ? '1. No customers recorded yet.' : list,
        bodyHi: top5.length === 0 ? '1. अभी कोई ग्राहक रिकॉर्ड नहीं है।' : list,
        route: '/customers',
      };
    }

    const pts = all.reduce((s, c) => s + (c.loyaltyPoints ?? 0), 0);
    return {
      handled: true,
      moduleEn: 'Customers',
      moduleHi: 'ग्राहक',
      titleEn: `Total Customers: ${all.length}`,
      titleHi: `कुल ग्राहक: ${all.length}`,
      bodyEn: `1. **Registered Customers:** ${all.length}\n2. **Total Loyalty Points Balance:** ${pts}`,
      bodyHi: `1. **रजिस्टर्ड ग्राहक:** ${all.length}\n2. **कुल लॉयल्टी पॉइंट्स:** ${pts}`,
      route: '/customers',
    };
  }

  // 24. Staff List, Roles, & Attendance Today
  if (/\b(list|show|all)\b/.test(q) && /\b(staff|roles)\b/.test(q)) {
    if (!(await hasPerm('view_staff'))) return deniedResult('View Staff', 'स्टाफ देखने');
    if (/\broles\b/.test(q)) {
      const roles = await ipc<any[]>(window.electronAPI.settings.getRoles()).catch(() => []);
      const list = roles.map((r) => `   - **${r.name}**`).join('\n');
      return {
        handled: true,
        moduleEn: 'Roles & Permissions',
        moduleHi: 'रोल्स व अनुमतियां',
        titleEn: `Total Roles: ${roles.length}`,
        titleHi: `कुल रोल्स: ${roles.length}`,
        bodyEn: `1. **Roles:**\n${list}`,
        bodyHi: `1. **रोल्स:**\n${list}`,
        route: '/staff',
      };
    }
    const staff = await ipc<any[]>(window.electronAPI.staff.getAll()).catch(() => []);
    const list = staff.map((s) => `   - **${s.name}** (${s.role?.name || s.roleName || 'Staff'})`).join('\n');
    return {
      handled: true,
      moduleEn: 'Staff List',
      moduleHi: 'स्टाफ सूची',
      titleEn: `Active Staff: ${staff.length}`,
      titleHi: `सक्रिय स्टाफ: ${staff.length}`,
      bodyEn: staff.length === 0 ? '1. No active staff found.' : `1. **Active Staff (${staff.length}):**\n${list}`,
      bodyHi: staff.length === 0 ? '1. कोई सक्रिय स्टाफ नहीं मिला।' : `1. **सक्रिय स्टाफ (${staff.length}):**\n${list}`,
      route: '/staff',
    };
  }

  if (/\b(clocked in|present today|attendance today|absent staff|absent today|who is absent|who is working|kaun.*aaya|kaun.*absent|duty par kaun|kitne staff)\b/.test(q)) {
    if (!(await hasPerm('view_staff'))) return deniedResult('View Staff', 'स्टाफ देखने');
    const today = todayYMD(0);
    const [logs, allStaff] = await Promise.all([
      ipc<any[]>(window.electronAPI.staff.getAttendance(undefined, { startDate: today, endDate: today })).catch(() => []),
      ipc<any[]>(window.electronAPI.staff.getAll()).catch(() => []),
    ]);
    const staffMap = new Map<number, string>(allStaff.map((s) => [s.id, s.name]));
    const openShifts = logs.filter((l) => !l.clockOut && !l.clock_out);
    const presentIds = new Set<number>(logs.map((l) => l.staffId ?? l.staff_id).filter(Boolean));
    const names = Array.from(new Set(logs.map((l) => l.staffName || l.name || staffMap.get(l.staffId ?? l.staff_id)).filter(Boolean)));
    const absentNames = allStaff.filter((s) => s.isActive && !presentIds.has(s.id)).map((s) => s.name);

    if (/\babsent\b/.test(q)) {
      return {
        handled: true,
        moduleEn: 'Staff Attendance',
        moduleHi: 'स्टाफ हाज़िरी',
        titleEn: `Not Clocked In Today: ${absentNames.length} Staff`,
        titleHi: `आज अनुपस्थित स्टाफ: ${absentNames.length}`,
        bodyEn: absentNames.length === 0 ? '1. All active staff members have clocked in today!' : `1. **Absent / Not Clocked In (${absentNames.length}):** ${absentNames.join(', ')}`,
        bodyHi: absentNames.length === 0 ? '1. आज सभी सक्रिय स्टाफ Clock In कर चुके हैं!' : `1. **आज अनुपस्थित (${absentNames.length}):** ${absentNames.join(', ')}`,
        route: '/staff?tab=attendance',
      };
    }

    return {
      handled: true,
      moduleEn: 'Staff Attendance',
      moduleHi: 'स्टाफ हाज़िरी',
      titleEn: `Present Today: ${names.length} Staff`,
      titleHi: `आज उपस्थित स्टाफ: ${names.length}`,
      bodyEn: names.length === 0
        ? '1. No staff clock-ins recorded yet today.'
        : `1. **Present Today:** ${names.join(', ')}\n2. **Currently Clocked In:** ${openShifts.length}${absentNames.length ? ` · **Absent:** ${absentNames.join(', ')}` : ''}`,
      bodyHi: names.length === 0
        ? '1. आज अभी तक किसी स्टाफ ने Clock In नहीं किया है।'
        : `1. **आज उपस्थित:** ${names.join(', ')}\n2. **अभी ड्यूटी पर (Clocked In):** ${openShifts.length}${absentNames.length ? ` · **अनुपस्थित:** ${absentNames.join(', ')}` : ''}`,
      route: '/staff?tab=attendance',
    };
  }

  // 25. Offers List (Active or All) — flat offers stored in paise
  if (/\b(offers?)\b/.test(q) && /\b(active|running|list|show|which|available|current|all)\b/.test(q)) {
    const allOffers = await ipc<any[]>(window.electronAPI.offers.getAll()).catch(() => []);
    const activeOnly = !/\ball\b/.test(q);
    const filtered = activeOnly ? allOffers.filter((o) => o.isActive) : allOffers;
    const list = filtered.map((o) => `   - **${o.name}** (${o.isActive ? 'Active' : 'Inactive'}) — ${o.type === 'percentage' ? `${o.value}%` : formatCurrency(o.value)} off (Min ${formatCurrency(o.minOrderAmount ?? 0)})`).join('\n');
    return {
      handled: true,
      moduleEn: 'Offers & Discounts',
      moduleHi: 'ऑफ़र और डिस्काउंट',
      titleEn: `${activeOnly ? 'Active' : 'All'} Offers: ${filtered.length}`,
      titleHi: `${activeOnly ? 'सक्रिय' : 'कुल'} ऑफ़र: ${filtered.length}`,
      bodyEn: filtered.length === 0 ? '1. No offers found.' : `1. **Offers:**\n${list}`,
      bodyHi: filtered.length === 0 ? '1. कोई ऑफ़र नहीं मिला।' : `1. **ऑफ़र:**\n${list}`,
      route: '/settings?section=offers',
    };
  }

  // 26. Kitchen & Waiter Network LAN URLs (honor enabled flag)
  if (/\b(kitchen network|waiter network|waiter url|kitchen url|lan url|tablet url)\b/.test(q)) {
    const [kInfo, wInfo] = await Promise.all([
      ipc<any>(window.electronAPI.kitchenNetwork.getInfo()).catch(() => null),
      ipc<any>(window.electronAPI.waiterNetwork.getInfo()).catch(() => null),
    ]);
    const kEnabled = kInfo?.kitchen?.enabled ?? kInfo?.enabled ?? false;
    const wEnabled = wInfo?.waiter?.enabled ?? wInfo?.enabled ?? kInfo?.waiter?.enabled ?? false;
    const kUrl = kEnabled ? (kInfo?.kitchen?.url || kInfo?.url) : null;
    const wUrl = wEnabled ? (wInfo?.waiter?.url || wInfo?.url || kInfo?.waiter?.url) : null;
    return {
      handled: true,
      moduleEn: 'Local Network Access',
      moduleHi: 'लोकल नेटवर्क एक्सेस',
      titleEn: 'Kitchen & Waiter Tablet URLs',
      titleHi: 'किचन व वेटर टैबलेट URL',
      bodyEn: `1. **Kitchen Display:** ${kUrl ? `\`${kUrl}\`` : 'Disabled'}\n2. **Waiter Take Order:** ${wUrl ? `\`${wUrl}\`` : 'Disabled'}`,
      bodyHi: `1. **Kitchen Display:** ${kUrl ? `\`${kUrl}\`` : 'बंद (Disabled)'}\n2. **Waiter Take Order:** ${wUrl ? `\`${wUrl}\`` : 'बंद (Disabled)'}`,
      route: '/settings?section=waiter_network',
    };
  }

  // 27. Daily Error Logs Check (getDailyErrors returns { errors: [], totalErrors })
  if (/\b(error logs?|errors? today|any errors?|check errors?)\b/.test(q)) {
    if (!(await hasPerm('manage_settings'))) return deniedResult('Manage Settings', 'सेटिंग्स देखने');
    const rawErr = await ipc<any>(window.electronAPI.logger.getDailyErrors()).catch(() => null);
    const errs: any[] = Array.isArray(rawErr) ? rawErr : Array.isArray(rawErr?.errors) ? rawErr.errors : [];
    const totalCount = rawErr?.totalErrors ?? errs.length;
    const recent = errs.slice(-3).map((e) => `   - \`${e.timestamp || ''}\`: ${e.message || 'Error'}`).join('\n');
    return {
      handled: true,
      moduleEn: 'System Logs',
      moduleHi: 'सिस्टम लॉग',
      titleEn: `Errors Logged Today: ${totalCount}`,
      titleHi: `आज के एरर लॉग: ${totalCount}`,
      bodyEn: totalCount === 0 ? '1. No application errors recorded today.' : `1. **Total Errors Today:** ${totalCount}\n2. **Latest:**\n${recent}`,
      bodyHi: totalCount === 0 ? '1. आज ऐप में कोई एरर दर्ज नहीं हुआ है।' : `1. **आज के कुल एरर:** ${totalCount}\n2. **ताज़ा लॉग:**\n${recent}`,
      route: '/settings?section=system_update',
    };
  }

  // 28. Restaurant Profile & Current Settings Check
  if (
    /\b(restaurant profile|restaurant details|my restaurant|my gstin|fssai)\b/.test(q) ||
    (/\bgstin\b/.test(q) && /\b(what|show|check|get|details|profile)\b/.test(q))
  ) {
    const rest = await ipc<any>(window.electronAPI.settings.getRestaurant()).catch(() => null);
    return {
      handled: true,
      moduleEn: 'Restaurant Profile',
      moduleHi: 'रेस्टोरेंट प्रोफ़ाइल',
      titleEn: rest?.name || 'Restaurant Profile',
      titleHi: rest?.name || 'रेस्टोरेंट प्रोफ़ाइल',
      bodyEn: `1. **Name:** ${rest?.name || '-'}\n2. **Phone:** ${rest?.phone || '-'} · **Address:** ${rest?.address || '-'}\n3. **GSTIN:** ${rest?.gstin || '-'} · **FSSAI:** ${rest?.fssai || '-'}`,
      bodyHi: `1. **नाम:** ${rest?.name || '-'}\n2. **फोन:** ${rest?.phone || '-'} · **पता:** ${rest?.address || '-'}\n3. **GSTIN:** ${rest?.gstin || '-'} · **FSSAI:** ${rest?.fssai || '-'}`,
      route: '/settings?section=restaurant',
    };
  }

  // 29. License Expiry, Printers, Backup Status, Cloud Sync Status
  if (/\b(license)\b/.test(q) && /\b(expire|expiry|status|days left|remaining|valid|kab khatam)\b/.test(q)) {
    const st = await ipc<any>(window.electronAPI.license.getStatus());
    return {
      handled: true,
      moduleEn: 'License Status',
      moduleHi: 'लाइसेंस स्थिति',
      titleEn: `License: ${String(st?.state || 'unknown').toUpperCase()}`,
      titleHi: `लाइसेंस: ${String(st?.state || 'unknown').toUpperCase()}`,
      bodyEn: `1. **Status:** ${st?.state ?? 'unknown'}\n2. **Expiry Date:** ${st?.expiryDate ?? 'N/A'}${st?.daysRemaining !== undefined ? ` (**${st.daysRemaining} days** remaining)` : ''}`,
      bodyHi: `1. **स्थिति:** ${st?.state ?? 'unknown'}\n2. **समाप्ति तारीख:** ${st?.expiryDate ?? 'N/A'}${st?.daysRemaining !== undefined ? ` (**${st.daysRemaining} दिन** शेष)` : ''}`,
      route: '/settings?section=license',
    };
  }

  if (/\b(printers?)\b/.test(q) && /\b(online|connected|configured|status|which|list)\b/.test(q)) {
    const [printers, billP, kotP] = await Promise.all([
      ipc<any[]>(window.electronAPI.settings.getPrinters()).catch(() => []),
      ipc<string>(window.electronAPI.settings.get('printer_bill')).catch(() => ''),
      ipc<string>(window.electronAPI.settings.get('printer_kot')).catch(() => ''),
    ]);
    return {
      handled: true,
      moduleEn: 'Printers',
      moduleHi: 'प्रिंटर स्थिति',
      titleEn: `Detected Printers: ${printers.length}`,
      titleHi: `मिले प्रिंटर: ${printers.length}`,
      bodyEn: `1. **Bill Printer:** ${billP || 'System Dialog'}\n2. **KOT Printer:** ${kotP || 'System Dialog'}\n3. **OS Printers Found:** ${printers.map((p) => p.displayName || p.name).join(', ') || 'None'}`,
      bodyHi: `1. **Bill Printer:** ${billP || 'System Dialog'}\n2. **KOT Printer:** ${kotP || 'System Dialog'}\n3. **कंप्यूटर में मिले प्रिंटर:** ${printers.map((p) => p.displayName || p.name).join(', ') || 'कोई नहीं'}`,
      route: '/settings?section=printer',
    };
  }

  if (/\b(last backup|backup status|when was backup)\b/.test(q)) {
    const [lastLocal, lastCloud, autoB] = await Promise.all([
      ipc<string>(window.electronAPI.settings.get('last_backup')).catch(() => ''),
      ipc<string>(window.electronAPI.settings.get('last_supabase_backup')).catch(() => ''),
      ipc<string>(window.electronAPI.settings.get('auto_backup')).catch(() => ''),
    ]);
    return {
      handled: true,
      moduleEn: 'Backup Status',
      moduleHi: 'बैकअप स्थिति',
      titleEn: 'Backup Status',
      titleHi: 'बैकअप स्थिति',
      bodyEn: `1. **Auto Backup:** ${autoB === 'true' ? 'Enabled' : 'Disabled'}\n2. **Last Local Backup:** ${lastLocal || 'Never'}\n3. **Last Cloud Backup:** ${lastCloud || 'Never'}`,
      bodyHi: `1. **Auto Backup:** ${autoB === 'true' ? 'चालू' : 'बंद'}\n2. **आख़िरी लोकल बैकअप:** ${lastLocal || 'कभी नहीं'}\n3. **आख़िरी क्लाउड बैकअप:** ${lastCloud || 'कभी नहीं'}`,
      route: '/settings?section=backup',
    };
  }

  if (/\b(cloud sync|mobile app)\b/.test(q) && /\b(status|connected|last sync|when)\b/.test(q)) {
    const st = await ipc<any>(window.electronAPI.cloud.getStatus()).catch(() => null);
    const lastSync = st?.lastSyncAt || st?.lastSyncedAt;
    return {
      handled: true,
      moduleEn: 'Mobile App Sync',
      moduleHi: 'मोबाइल ऐप सिंक',
      titleEn: st?.connected ? 'Cloud Sync Connected' : 'Cloud Sync Not Connected',
      titleHi: st?.connected ? 'क्लाउड सिंक जुड़ा है' : 'क्लाउड सिंक जुड़ा नहीं है',
      bodyEn: st?.connected
        ? `1. **Account:** ${st.email || 'Connected'}\n2. **Last Synced:** ${lastSync || 'Pending'}`
        : '1. Mobile App Cloud Sync is currently **disconnected**. Connect under **Settings → System → Mobile App**.',
      bodyHi: st?.connected
        ? `1. **खाता:** ${st.email || 'Connected'}\n2. **आख़िरी सिंक:** ${lastSync || 'Pending'}`
        : '1. मोबाइल ऐप क्लाउड सिंक अभी **बंद (Disconnected)** है। **Settings → System → Mobile App** से जोड़ें।',
      route: '/settings?section=cloud',
    };
  }

  // 30. Current Logged-in User & Role
  if (/\b(who am i|who is logged in|current user|my role|my permissions|logged in user)\b/.test(q)) {
    const user = useAuthStore.getState().currentUser;
    return {
      handled: true,
      moduleEn: 'Current Session',
      moduleHi: 'वर्तमान यूज़र',
      titleEn: user ? `${user.name} (${user.role})` : 'Not Logged In',
      titleHi: user ? `${user.name} (${user.role})` : 'लॉगिन नहीं है',
      bodyEn: user ? `1. **Logged In As:** **${user.name}**\n2. **Role:** ${user.role}` : '1. No staff user is currently logged in.',
      bodyHi: user ? `1. **यूज़र:** **${user.name}**\n2. **रोल:** ${user.role}` : '1. अभी कोई यूज़र लॉगिन नहीं है।',
      route: '/staff',
    };
  }

  // 31. WhatsApp Status & Pending Pairing QR Check
  if (/\bwhatsapp\b/.test(q) && /\b(status|connected|ready|check|is|qr)\b/.test(q)) {
    const [status, qr] = await Promise.all([
      ipc<string>(window.electronAPI.whatsapp.getStatus()).catch(() => 'unknown'),
      ipc<string>(window.electronAPI.whatsapp.getLastQr()).catch(() => ''),
    ]);
    return {
      handled: true,
      moduleEn: 'WhatsApp Integration',
      moduleHi: 'व्हाट्सऐप स्थिति',
      titleEn: `WhatsApp Status: ${String(status).toUpperCase()}`,
      titleHi: `व्हाट्सऐप स्थिति: ${String(status).toUpperCase()}`,
      bodyEn: `1. **Connection State:** \`${status}\`${qr && status !== 'connected' ? '\n2. **QR Code Ready:** Scan in **Settings → Billing & WhatsApp**.' : ''}`,
      bodyHi: `1. **कनेक्शन स्थिति:** \`${status}\`${qr && status !== 'connected' ? '\n2. **QR कोड तैयार है:** **Settings** में स्कैन करें।' : ''}`,
      route: '/settings?section=billing',
    };
  }

  // 32. QR Digital Menu Status, URL & Published Data Summary
  if (/\b(qr menu)\b/.test(q) && /\b(status|url|link|enabled|info|data|what|check)\b/.test(q)) {
    const [info, menuData] = await Promise.all([
      ipc<any>(window.electronAPI.qrMenu.getInfo()).catch(() => null),
      ipc<any>(window.electronAPI.qrMenu.getMenuData()).catch(() => null),
    ]);
    const enabled = Boolean(info?.qrMenu?.enabled ?? info?.enabled);
    const url = info?.qrMenu?.cloudUrl || info?.qrMenu?.url || info?.url;
    const itemCount = Array.isArray(menuData?.items) ? menuData.items.length : null;
    return {
      handled: true,
      moduleEn: 'QR Digital Menu',
      moduleHi: 'QR डिजिटल मेनू',
      titleEn: `QR Menu: ${enabled ? 'Enabled' : 'Disabled'}`,
      titleHi: `QR मेनू: ${enabled ? 'चालू' : 'बंद'}`,
      bodyEn: `1. **Status:** ${enabled ? 'Enabled' : 'Disabled'}${url ? `\n2. **Link:** \`${url}\`` : ''}${itemCount != null ? `\n3. **Dishes Live:** ${itemCount}` : ''}`,
      bodyHi: `1. **स्थिति:** ${enabled ? 'चालू' : 'बंद'}${url ? `\n2. **लिंक:** \`${url}\`` : ''}${itemCount != null ? `\n3. **मेनू डिश:** ${itemCount}` : ''}`,
      route: '/qr-menu',
    };
  }

  // 33. App Version, Auto-Update Status & Past Releases (ipc-unwrapped)
  if (/\b(app version|pos version|software version|what version|auto update status)\b/.test(q)) {
    const [version, autoUpdate] = await Promise.all([
      window.electronAPI.updater.getVersion().catch(() => 'unknown'),
      window.electronAPI.updater.getAutoUpdate().catch(() => false),
    ]);
    return {
      handled: true,
      moduleEn: 'POS Version',
      moduleHi: 'ऐप वर्ज़न',
      titleEn: `Molecule POS v${version}`,
      titleHi: `Molecule POS v${version}`,
      bodyEn: `1. **Installed Version:** \`v${version}\`\n2. **Auto-Update Check:** ${autoUpdate ? 'Enabled' : 'Disabled'}`,
      bodyHi: `1. **इंस्टॉल वर्ज़न:** \`v${version}\`\n2. **ऑटो-अपडेट:** ${autoUpdate ? 'चालू' : 'बंद'}`,
      route: '/settings?section=system_update',
    };
  }

  if (/\b(past releases|previous versions?|release history)\b/.test(q)) {
    const rawRel = await ipc<any[]>(window.electronAPI.updater.getPastReleases()).catch(() => []);
    const releases = Array.isArray(rawRel) ? rawRel : [];
    const list = releases.slice(0, 6).map((r: any) => `   - **v${r.version || r.tag_name || r.name}**`).join('\n');
    return {
      handled: true,
      moduleEn: 'Release History',
      moduleHi: 'पुराने वर्ज़न',
      titleEn: `Available Releases: ${releases.length}`,
      titleHi: `उपलब्ध वर्ज़न: ${releases.length}`,
      bodyEn: !list ? '1. No release list fetched right now (requires internet).' : `1. **Recent Releases:**\n${list}`,
      bodyHi: !list ? '1. अभी वर्ज़न सूची लोड नहीं हुई (इंटरनेट आवश्यक)।' : `1. **ताज़ा रिलीज़:**\n${list}`,
      route: '/settings?section=system_update',
    };
  }

  // 34. Configured POS Settings Readout (UPI ID, Prefixes, Paper Width, Default Tax Rate, Restaurant Logo)
  if (/\b(current upi|upi id|bill prefix|order prefix|kot prefix|paper width|default tax rate|restaurant logo)\b/.test(q) && !/\b(set|change|update|make|upload)\b/.test(q)) {
    const [upiId, orderPfx, billPfx, kotPfx, paperW, taxRate, logoUrl] = await Promise.all([
      ipc<string>(window.electronAPI.settings.get('upi_id')).catch(() => ''),
      ipc<string>(window.electronAPI.settings.get('order_prefix')).catch(() => ''),
      ipc<string>(window.electronAPI.settings.get('bill_prefix')).catch(() => ''),
      ipc<string>(window.electronAPI.settings.get('kot_prefix')).catch(() => ''),
      ipc<string>(window.electronAPI.settings.get('paper_width')).catch(() => ''),
      ipc<string>(window.electronAPI.settings.get('default_tax_rate')).catch(() => ''),
      ipc<string | null>(window.electronAPI.settings.getLogoDataUrl()).catch(() => null),
    ]);
    const cleanPaper = paperW ? (String(paperW).endsWith('mm') ? paperW : `${paperW}mm`) : '80mm';
    const effPrefix = orderPfx || billPfx || 'ORD-';
    return {
      handled: true,
      moduleEn: 'POS Configuration',
      moduleHi: 'POS सेटिंग्स',
      titleEn: 'Current Billing & Printer Settings',
      titleHi: 'वर्तमान बिलिंग और प्रिंटर सेटिंग्स',
      bodyEn: `1. **Order / KOT Prefix:** \`${effPrefix}\` / \`${kotPfx || 'KOT-'}\`\n2. **Paper Width:** \`${cleanPaper}\` · **Default Tax Rate:** \`${taxRate || '5'}%\`\n3. **UPI ID:** \`${upiId || 'Not Set'}\` · **Logo:** ${logoUrl ? 'Uploaded' : 'Not Set'}`,
      bodyHi: `1. **Order / KOT प्रीफ़िक्स:** \`${effPrefix}\` / \`${kotPfx || 'KOT-'}\`\n2. **पेपर चौड़ाई:** \`${cleanPaper}\` · **डिफ़ॉल्ट टैक्स:** \`${taxRate || '5'}%\`\n3. **UPI ID:** \`${upiId || 'सेट नहीं है'}\` · **लोगो:** ${logoUrl ? 'सेट है' : 'सेट नहीं है'}`,
      route: '/settings?section=printer',
    };
  }

  return { handled: false };
}
