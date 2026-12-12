---
module: Menu & QR Studio
route: /menu
---

## How to Add Categories and Menu Items (Short Codes, Veg/Non-Veg, Limited Stock)
id: menu-categories-items
aliases: add dish, add menu item, create category, short code, veg non-veg, out of stock, limited stock, low stock threshold, kitchen station, restock limited item, filter categories
keywords: menu, item, dish, category, short code, veg, price, stock, station, out of stock, bulk, sort

1. Go to **Menu** from the left sidebar (click the **Low Stock** or **Out of Stock** header pills to jump straight to items needing attention).
2. **Add Category:** Click **Add** in the **CATEGORIES** sidebar (use **Filter categories...** when > 5 categories), enter **Category Name**, and click **Add Category**. *(Categories with items must be emptied before deleting from Menu.)*
3. **Add Item:** Click **Add Menu Item** at the top right and fill in:
   - **Item Name**, optional **Short Code** (e.g. `BC01`), **Category**, **Price**, **Tax Rate**, and optional **Image Path**
   - **Type** (**Veg** / **Non-Veg**) and **Availability** (**In Stock** / **Out of Stock**)
   - **Total Stock:** Choose **Unlimited** or **X Stock** (enter **Stock Quantity** > **Low Stock Threshold** so the card blinks red when low)
   - **Kitchen Station** (`Main Kitchen`, `Tandoor`, `Bar`, `Dessert`, or `None`)
4. Filter items by **Search**, **Stock Status**, **Veg/Non-Veg**, **Kitchen Station**, and **Sort** (`Item Name`, `Price`, `Category`), or switch between **Table List View** (supports bulk **Enable / Disable**) and **Grid Card View**.

> **Tip:** Clicking **Out of Stock** on a limited-stock item whose quantity is `0` opens **Edit Menu Item** so you can restock it. Deleting an item referenced by past orders prompts **Force Delete**.

## How to Configure Item Variations (Half/Full) and Add-on Groups
id: menu-variations-addons
aliases: add variation, half full price, add-on group, toppings, modifier price per variation, link addon, price per variation
keywords: variation, half, full, default, addon, toppings, modifier, link, price

1. **Variations:** On **Menu → Items**, click the **Variations** sliders icon on any dish. Add variation name (e.g., `Half`, `Full`) and full price—the first variation is automatically marked **Default** (inline edit/delete supported).
2. **Create Add-on Groups:** Switch to **Add-ons**, enter a group name (e.g., `Extra Toppings`), and click **Add Group**. Click **Add Option** to add choices and base prices, or click **Edit** on an option to set **Price per variation** (e.g., different cheese prices for Half vs Full).
3. **Link Add-ons to a Dish:** Back on **Items**, click the **Add-ons (`+`)** icon on a dish and toggle on the add-on groups that apply. *(To set custom Min/Max/Required group limits, create or edit the group via right-click → **Customize** in Billing.)*

## How to Create, Edit, or Delete Combos & Packs
id: menu-combos
aliases: create combo, edit combo, delete combo, meal combo, family pack, lunch special, bundle items
keywords: combo, pack, bundle, items, price, edit, delete

1. Go to **Menu** and switch to the **Combos** tab.
2. Click **Add Combo** (or **Edit** / **Delete** on an existing combo card), enter **Combo Name** and **Price**.
3. Search and click dishes under **Items** to add them (adjust quantities with `−`/`+`, comparing against **Individual total**; tax defaults to your regional rate).
4. Click **Add Combo** / **Save**. *(Combo orders automatically deduct the inventory/recipes of every dish inside the combo.)*

## How to Import or Export the Menu (JSON)
id: menu-import-export
aliases: export menu, import menu, replace menu, backup menu json, copy menu to another pc
keywords: import, export, json, menu, replace

1. Go to **Menu**.
2. **Export:** Click **Export** in the top bar to download `menu-export.json` (exports categories, items, variations, and add-on groups; combos are not included).
3. **Import:** Click **Import** and choose a valid menu `.json` file to replace the current catalog.

## How to Publish Your Live Digital QR Menu & Print Menu Posters
id: qr-menu-studio
aliases: qr menu, digital menu, qr code, publish menu to cloud, menu poster, table qr, guest wifi, customer slug, menu themes
keywords: qr, digital menu, slug, sync, poster, print, wifi, /m/, preview, theme
route: /qr-menu

1. Go to **QR Menu** from the left sidebar (or **QR Menu & Stands** in **Menu** / **Table QR Stands** in **Tables**).
2. **Live Digital Menu & Cloud Sync:**
   - Set your **Customer Path Slug** (e.g., `/m/your-cafe`—locked permanently once saved or synced) and click **Save**.
   - Click **Sync Menu Now** to publish your menu online, then use **Copy** or **Open Web Menu**. Use the **Interactive Customer Preview** on the right to preview **Digital Menu Board (Tablet)** (pan left/right) or **Mobile Phone**.
   - *(Optional)* Save **Guest Wi-Fi** SSID and password so customers can view/copy Wi-Fi on the digital menu.
3. **Menu Poster Board (Print):** Pick one of the 9 design themes (`Modern Noir`, `Botanical Garden`, `Blush Bakery & Cafe`, `Tuscan Bistro`, `Street Burger & Chalkboard`, `Fast-Food QSR Diner`, `Vintage Ivory`, `Minimal Emerald`, `Royal Navy`), toggle prices/descriptions/mini QR, filter categories, and click **Download Menu Image (PNG)** (`1800x2600 px`) or **Print Menu (A4)** (ensure popups are allowed).
4. **Standalone QR Code:** Choose resolution (`512px`, `1024px`, `2048px`) and pattern style, then click **Copy Menu Link** or **Download QR Image**.

## How Guests Use the Live Digital QR Menu
id: customer-digital-menu-usage
aliases: customer qr menu, guest qr menu, guests use digital menu, qr digital menu, guest menu view, wifi on digital menu, download menu card on phone, scan table qr, menu not found
keywords: customer menu, guest, guests, qr, digital, wifi, filter, theme, download, share, table badge, menu not found
route: /qr-menu

1. When a guest scans your QR code (`/m/<slug>`, optionally with `?table=<id>` or `?theme=<id>`), the read-only digital menu opens in their mobile browser with no login required.
2. Guests can **Search dishes** (by name, short code, category, or description), filter by **All / Veg / Non-Veg**, or switch between all 9 menu **Design** themes.
3. If **Guest Wi-Fi** is saved, a **Wi-Fi** button at the top lets guests view and copy the password. Guests can also **Download** a menu poster image or **Share** the menu link.

> **Troubleshooting (`Menu Not Found`):** If `/m/<slug>` shows `Menu Not Found`, open **QR Menu Studio** in Molecule POS and click **Sync Menu Now**.
