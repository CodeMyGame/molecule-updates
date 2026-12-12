---
module: Inventory & Recipes
route: /inventory
---

## How to Add, Edit, or Remove Raw Materials and Track Low Stock
id: inventory-stock-overview
aliases: add raw material, add stock item, edit inventory item, delete inventory item, low stock alert, out of stock, inventory item, sku, min stock
keywords: inventory, raw material, stock, low stock, min stock, sku, unit, alert, edit, delete, search

1. Go to **Inventory** from the left sidebar (**Stock Overview** tab; clicking the pulsing **Low Stock** pill in the header filters straight to low-stock items).
2. Click **Add Item** and enter **Name (`*`)**, **SKU**, **Unit (`*`)** (`kg`, `g`, `L`, `ml`, `pcs`, `dozen`, `box`, `pack`), **Category**, **Opening Stock**, **Min Stock (`*`)**, and **Cost per Unit (`*`)**, then click **Add Item**.
3. Use the **Edit** (`✏️`) icon to update stock/cost/min stock, or the **Delete** (`🗑️`) icon to deactivate an item. Search by **Name or SKU**, or filter by **Category**, **Low Stock**, or **Out of Stock**.

> **Tip:** Items at or below **Min Stock** also trigger alerts in the top header's **Daily Heads-Up** bell.

## How to Adjust Stock Manually or Log Wastage
id: inventory-adjust-wastage
aliases: adjust stock, stock adjustment, log wastage, spoiled stock, expired stock, add stock quantity
keywords: adjustment, wastage, expired, spilled, purchase, quantity, stock

1. **Quick Stock Adjustment:** Click **Stock Adjustment** in **Inventory**, pick the **Item**, enter **Quantity** (positive to add, negative to deduct), select **Type** (`Purchase`, `Adjustment`, or `Wastage`), add optional **Notes**, and click **Save Adjustment**.
2. **Wastage Tab:** Open the **Wastage** tab and click **Log Wastage**, choose the **Item**, enter **Quantity Wasted** and **Reason / Notes** (e.g., `Expired, spilled, burnt`), then click **Log Wastage**.

## How to Manage Suppliers and Create / View / Receive Purchase Orders (PO)
id: inventory-suppliers-po
aliases: purchase order, create po, view po, receive po, supplier, edit supplier, inactive supplier, vendor, restock from supplier
keywords: purchase order, po, supplier, receive, view, ordered, stock-in, inactive

1. **Manage Suppliers:** Open **Inventory → Suppliers**, click **Add Supplier** (or click **Edit** on a row) to manage **Name**, **Phone**, **Email**, Tax ID, **Address**, and **Active / Inactive** status. *(Inactive suppliers cannot be selected on new POs.)*
2. **Create PO:** Open **Inventory → Purchase Orders**, click **Create Purchase Order**, select an active **Supplier**, add line items (**Item**, **Qty**, **Cost**) using **+ Add Item**, add optional **Notes**, and click **Create Purchase Order**.
3. **View or Receive PO:** Click the **Eye (`View Details`)** icon on any PO to review line items and received quantities. On an `ordered` PO, click **Receive (`✓`)**, confirm or adjust received quantities (`0` up to ordered qty), and click **Confirm**—stock updates automatically.

## How to Link Recipes to Dishes, Auto-Deduct Stock, and View Consumption Reports
id: inventory-recipes-consumption
aliases: recipe, food cost, link ingredient, auto deduct stock, consumption report, ingredient cost, custom consumption date
keywords: recipe, ingredient, food cost, menu price, consumption, csv, auto deduct, custom

1. Go to **Inventory → Recipes**.
2. Search or scroll **Menu Items** on the left and select a dish (**Recipe Configured** or **No Recipe**).
3. Click **Add Ingredient**, pick an **Inventory Item** (**Unit** fills automatically), enter **Quantity Used** (per portion), preview **Ingredient cost**, and click **Add Ingredient** (click **🗑️** to remove).
4. Review **Menu Price**, **Recipe Cost**, and **Food Cost %** (`≤25%` green, `25–35%` amber, `>35%` red). **Recipes and limited `X Stock` items deduct automatically** when orders/KOTs are placed or settled (including every dish inside Combos).
5. **Consumption Report Tab:** Filter by **Today**, **Yesterday**, **Last 7 Days**, **This Month**, **All Time**, or **Custom** (`From`/`To` + **Apply**), search by dish/ingredient/`Order #`, click rows in **By Menu Item**, **Date-Wise**, or **By Ingredient** to expand detailed breakdowns, inspect **Detailed Log**, and click **Export CSV**.
