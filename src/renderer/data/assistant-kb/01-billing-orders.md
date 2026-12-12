---
module: Billing & Orders
route: /billing
---

## How to Create a Dine-In Order
id: billing-create-dinein
aliases: create order, new dine in order, take dine in order, punch order, add items to table, order food, start billing, no open day session
keywords: dine in, table, order, billing, menu, cart, alt+1, new order, day session

1. Ensure the **Day Session is Open** (click **Open Day** in the sidebar if closed—orders cannot be created while the day is closed).
2. Go to **Billing** from the left sidebar (or click **New Order** at the bottom-left of the sidebar; if unsent items exist in the cart, confirm discard first).
3. Ensure **Dine In** is selected at the top of Billing (or press `Alt+1`). Billing auto-selects the first **Free** table on load.
4. In the bottom-left floor/table panel, pick a **Floor** and click any **Free** or **Occupied** table.
5. Click dishes from the **Menu Grid** (search by dish name or short code, filter by **All / Veg / Non-Veg** or categories `F1`–`F12`).
6. Click **KOT** (`Ctrl+K`) to send to the kitchen, **Print KOT** (`Ctrl+Shift+K`) to print & send, or **Pay** (`Ctrl+P`) to settle immediately.

> **Tip:** If you switch tables with unsent cart items, Molecule prompts **Send to KOT & Switch**, **Cancel**, or **Discard & Switch**. Click the **Refresh Order** icon in the Cart header anytime to pull Waiter Tablet additions or KDS updates. Orders (`ORD-YYYYMMDD-001`), KOTs (`KOT-YYYYMMDD-001`), and Takeaway parcels (`Parcel #1`) reset their sequence daily.

## How to Create a Takeaway / Parcel Order
id: billing-create-takeaway
aliases: takeaway order, parcel order, zomato order, swiggy order, blinkit, pack order, new parcel, tag parcel, custom parcel preset, discard draft parcel
keywords: takeaway, parcel, zomato, swiggy, blinkit, dunzo, walk-in, tag, alt+2, draft

1. In **Billing**, click **Takeaway** (`Alt+2`) or click **New Parcel** in the top bar (also available on **Tables**). A dashed **`Draft • Add items`** card (`Parcel #N`) appears automatically in the bottom panel.
2. In the **Parcel Name / Partner** popup:
   - Tap a quick preset (`Zomato`, `Swiggy`, `Blinkit`, `Dunzo`, `Takeaway`, `Walk-in`), OR click **`+ Add`** next to Quick Select to save a custom preset (remove custom presets anytime via `X`).
   - Or type a custom **Name or Order Note** (up to 40 chars; clicking **Save to Quick Select** saves it for next time) and press **Done (Enter)** or **Skip (No Name)**.
3. Add items to the cart from the menu grid. Click `+ Tag` (or the tag pill) in the Cart header or on the draft parcel card anytime to rename it.
4. Click **KOT** / **Print KOT**, **Hold** (`Ctrl+H`), or **Pay** on the Cart or parcel card (click `X` on an unsaved draft card to discard it).

## How to Add a Custom (Unlisted) Item to an Order
id: billing-custom-item
aliases: custom item, temp item, open item, unlisted dish, manual item, miscellaneous item, add custom price
keywords: custom, temp, unlisted, manual, ctrl+t, price, tax

1. In **Billing**, click **Custom Item** in the top bar (or press `Ctrl+T`).
2. Enter **Item Name** (press `Enter` to jump to **Price**) and **Price**.
3. Click **Add Custom Item** (or press `Enter`) to insert it into the cart—your store's default regional tax rate applies automatically.

## How to Select Variations, Add-ons, and Cooking Notes
id: billing-customize-notes
aliases: variation, half full, add-on, extra cheese, cooking instructions, chef note, special instructions, spicy, jain, no onion garlic, min max addon
keywords: customize, variation, addon, note, instructions, spicy, jain, quantity, min, max

1. **Variations & Add-ons:** Clicking a dish that has variations (e.g., Half/Full) or add-on groups opens the **Customize** popup. Pick a variation, tick add-ons (respecting min/max limits), and click **Add to Cart**.
2. **Inline Menu Customization:** Right-click any menu card in Billing → **Customize (variations & options)** to add/edit variations, add options, or create an **Add-on Group** with **Min Select**, **Max Select**, and **Required**. *(Adding an option to a shared group in Billing isolates it for that dish so other dishes are unaffected.)*
3. **Cooking Notes:** In the **Current Order** cart on the right, click the **Note** icon (`StickyNote`) or amber note pill on any item.
4. Choose presets (`Less Spicy`, `Extra Spicy`, `Jain (No Onion/Garlic)`, `No Sugar`, `Extra Sauce`, `Extra Cheese`, `Extra Crispy`, `Pack Separately`, `Less Salt`, `Less Oil`, `Less Ice`) or enter a **Custom Preparation Note**, then click **Save**.

## How to Hold and Resume an Order
id: billing-hold-resume
aliases: hold order, park order, pause order, unhold order, resume held order, keep order on hold
keywords: hold, unhold, pause, park, resume, ctrl+h, header

1. With items in the **Current Order** cart, click **Hold** (or press `Ctrl+H`).
2. Unsent cart items save without firing a KOT, the table remains **Occupied**, and **its KOTs stay hidden from the Kitchen Display (`/kitchen`)** until resumed.
3. To resume later (adding new items to a held order also resumes it automatically):
   - Click **Unhold** in the Cart panel, OR
   - Click the **held** order pill in the top header's **Orders:** bar (auto-resumes from Hold to Active), OR
   - Re-open the table from **Tables** → **View / Edit Order** → **Unhold**.

## How to Send KOT, Print KOT, and Toggle KOT View
id: billing-kot-send-print
aliases: send kot, print kot, kot slip, kitchen order ticket, kot view, kot separators, unsent items, kot printer offline, add more items to sent kot
keywords: kot, print, kitchen, slip, ctrl+k, ctrl+shift+k, separator, offline, new items

1. Add dishes to the cart in **Billing**.
2. Click **KOT** (`Ctrl+K`) to send digitally to the **Kitchen Display** without printing paper, or click **Print KOT** (`Ctrl+Shift+K`) to send to the Kitchen Display **and** print the paper slip.
3. **Adding to an already-sent order:** Clicking `+` on a sent item queues the extra quantity under **`New Items (Pending KOT)`** without modifying earlier KOTs; click **KOT** / **Print KOT** to send only the new items.
4. Toggle **KOT View** in the top bar (persisted across restarts) to group items by KOT slip (`New Items (Pending KOT)` with pulsing `Unsent` badge, `KOT #1`, `KOT #2`, status pills, and slip subtotals) instead of merging identical lines.

> **Tip:** If the KOT thermal printer is offline when you click **Print KOT**, the digital KOT **still reaches the Kitchen Display** and an amber warning toast notifies you that printing failed.

## How to Cancel an Item or Void / Cancel an Order
id: billing-void-cancel
aliases: cancel order, void item, remove item, delete item from bill, wrong punch, delete order, free table, cancel last item
keywords: cancel, void, remove, reason, password, delete, free table

1. **Unsent items (not yet sent to KOT):** Click `-` down to `0` or `X` on the cart row—it removes immediately with no reason required.
2. **Sent items (already on a KOT):** Click `-` or `X` on the cart row. Pick a **Cancellation Reason** (`Customer Changed Mind`, `Quality Issue / Complaint`, `Wrong Punch / Mistake`, `Delayed Preparation / Delivery`, `Item Out of Stock`, `Duplicate / Billing Error`) or type a **Custom Explanation**, enter the password if **Cancellation Password Check** is enabled, and click **Confirm Cancellation**.
3. **Cancel an entire order:** Click **Cancel** at the bottom of the Cart (or **`...` → Cancel Order**, or right-click table → **Free Table**). Removing the **very last item** of a saved order also automatically cancels the order and frees the table.

> **Tip:** Sent cancellations are logged in **Reports → Cancelled Items & Orders** (`void_audit`), automatically restock deducted recipe ingredients / limited `X Stock` items, and reverse earned/redeemed loyalty coins if the order had been completed.

## Billing Keyboard Shortcuts Cheat Sheet
id: billing-shortcuts
aliases: keyboard shortcuts, hotkeys, shortcut keys, fast billing keys, cheat sheet
keywords: shortcuts, hotkeys, keys, ctrl, alt, f1, f2, ?

1. Press `?` or `Ctrl+/` (or click the **Shortcuts** keyboard icon in the Billing top bar) to open and search the **POS Keyboard Shortcuts** cheat sheet.
2. Core shortcuts:
   - `F1` — Select **All** categories (`F2`–`F12` switch categories)
   - `Alt+1` / `Alt+2` — Switch between **Dine In** and **Takeaway**
   - `Ctrl+T` — Add **Custom Item**
   - `Ctrl+K` — Send **KOT** (digital) | `Ctrl+Shift+K` — **Print KOT**
   - `Ctrl+H` — **Hold** order
   - `Ctrl+D` — Open **Discount** popup
   - `Ctrl+B` — Open **Bill Preview**
   - `Ctrl+P` / `Ctrl+Enter` — Open **Payment** screen (`Enter` inside Payment settles)
   - `Esc` — Close open modal

## How to Use Favorites, Top 10, Pinning, and Quick Price/Stock Edits in Billing
id: billing-favorites-pin-quickedit
aliases: favorite dish, pin item, top 10 items, edit price in billing, edit stock in billing, rename category in billing, sort menu a-z, combo suggestions
keywords: favorite, star, pin, top 10, right click, quick edit, price, stock, sort, combo

1. **Favorites & Top 10:** Click the **Star** icon on a dish card or right-click → **Add to favorites** (adds a **Favorites** category tab). **Top 10** appears automatically from best-selling dishes.
2. **Pin to Top:** Right-click any dish or table and click **Pin to top** to keep it pinned first (pinned tables stay locked at the top group).
3. **Quick Add & Edit:** Use **`+ Add`** in the category bar or **`+ Add Item`** inside a category grid, or right-click any dish to **Edit price**, **Edit Stock**, **Customize**, or **Delete item**. Click **Refresh (`↻`)** next to Search to reload menu, favorites, and Top 10.
4. **Sort & Rename:** Click **Sort** to cycle `Sort` → `A → Z` → `Z → A` → `Sort`, or right-click any category to **Rename category** / **Delete category**.
5. **Combo Suggestions:** Matching combo upsells appear in a dismissible bar above Cart totals.

## How Force Delete Works (Items, Categories, Tables, and Floors)
id: billing-force-delete
aliases: force delete item, force delete category, force delete table, force delete floor, cannot delete item used in orders
keywords: force delete, delete item, delete category, delete table, delete floor, past orders

1. When you try to delete a menu item, category, table, or floor that is referenced by past orders (in **Billing** right-click menus or **Menu** items), the first delete attempt shows an error warning instead of deleting immediately.
2. Review the warning and click **Force Delete** to remove it while preserving historical order records.
3. **Guards:** Occupied tables cannot be edited or deleted directly (free or transfer the order first), and the **last remaining floor** cannot be deleted. On the **Tables** page, floors containing tables must have their tables moved or deleted first.

## How to Use the Header Active Orders Bar, Transfer Banners, and Resize Panels
id: billing-header-orders-resize
aliases: active orders in header, orders bar at top, switch order from header, resize menu grid, resize cart panel, drag to resize, transfer banner
keywords: header, orders bar, active orders, resize, divider, panel width, transfer banner, chime

1. Enable **Show Active Orders in Header** under **Settings → Sales & Billing → Billing Settings**.
2. Active/held orders appear as clickable pills (`#001`, `held`, and KOT status badges) in the top header bar (scroll horizontally with your mouse wheel).
3. **Left-click** a pill to load/resume it into the cart; **right-click** it for table/order options. Waiter Tablet orders and KDS **Ready** updates also trigger live audio/toast alerts.
4. If items were partially transferred, an amber **`Some items transferred to <Table>`** banner (click/hover for details) or blue **`Transferred from <Source>`** banner appears inside the Cart.
5. Drag any **Drag to resize** divider in **Billing** to resize the Category Sidebar, Menu Grid, Table Picker, and Cart width.

## How Default Order Type (Dine In, Takeaway, Delivery) Works
id: billing-default-order-type
aliases: delivery order, default order type, change default takeaway, set dine in default
keywords: delivery, default, order type, dine in, takeaway, billing settings
route: /settings?section=billing

1. Go to **Settings → Sales & Billing → Billing Settings** and set **Default Order Type** to **Dine In**, **Takeaway**, or **Delivery**.
2. On the **Billing** screen, the top toggle switches directly between **Dine In** (`Alt+1`) and **Takeaway** (`Alt+2`). **Delivery** orders are created when **Delivery** is configured as the default or when reopened from active orders.
