---
module: Tables & Floors
route: /tables
---

## How to Manage Floors and Tables (Add, Edit, Pin, Status, Table Modal)
id: tables-manage-crud
aliases: add table, create floor, rename floor, edit table, change table status, reserved, dirty, pin table, delete table, print kot from tables, occupied over 2 hours
keywords: floor, table, add, edit, rename, pin, free, occupied, reserved, dirty, capacity, print kot, active checks

1. Go to **Tables** from the left sidebar (use **Find table...** to search, view `occupied/total` ratio pills on each floor tab, and see **Hold** & **Active Checks** in the stats bar).
2. **Add / Rename Floor:** Click **Add Floor**, enter **Floor Name**, and save. Right-click a floor tab to **Rename floor** or **Delete floor** (requires at least 2 floors; empty floors only on the Tables page).
3. **Add / Edit Table:** Click **Add Table**, enter **Table Name** and **Capacity**, and save. Right-click a **Free** table (or click it → **Edit**) to rename, change capacity, **Pin to top**, or **Delete**.
4. **Occupied Table Actions:** Click any occupied table to view its elapsed time (color-coded green `<30m`, amber `30–59m`, rose `≥60m`, pulsing alert at `≥120m`), KOT status badge, items, and quick buttons for **View / Edit Order**, **Print KOT**, **Pay**, **Transfer**, **Split**, **Free**, or **Change Status** (**Free**, **Occupied**, **Reserved**, **Dirty**).

> **Tip:** You can also jump to **Table QR Stands** (`/qr-menu`) or start a **New Parcel** from the Tables header.

## How to Reorder Tables or Use the Canvas Floor Plan
id: tables-layout-drag
aliases: move table layout, drag table, canvas view, grid view, auto arrange tables, reset table order, floor plan, pinned tables stay at top
keywords: drag, reorder, canvas, grid, auto-arrange, reset, layout, position, pinned

1. Open **Tables** and switch between **Grid** and **Canvas** at the top right:
   - **Grid view:** Drag any table card by its drag handle (`⋮⋮`) onto another table to reorder. **Pinned tables stay at the top** (you cannot drag across the pinned/unpinned boundary without unpinning first). Click **Reset A–Z** to restore alphabetical order.
   - **Canvas view:** Drag tables freely anywhere on the 2D floor plan (`0–88%` width, `0–86%` height) to match your dining room, or click **Auto-Arrange** to space them evenly.

## How to Transfer or Merge a Table Order
id: tables-transfer-merge
aliases: transfer table, move table, merge table, merge bills, shift order, partial transfer, combine tables, move items to another table
keywords: transfer, merge, move, shift, combine, partial, entire order, free, occupied

1. Open **Transfer / Merge** from any of these places:
   - **Tables:** Click an occupied table → **Transfer** (or right-click table → **Transfer Order**).
   - **Billing:** Click **`...` → Transfer Order** in the Cart header, right-click the table → **Transfer Order**, or click the **Transfer (`⇄`)** icon on a single cart item.
2. Pick **Entire Order** (moves/merges the whole bill) or **Partial Order** (check items, adjust exact item quantities with `-`/`+`, or use **Select All** / **Clear**, then click **Next: Choose Table**).
3. Filter by **All / Free / Occupied** (or search by table name) and click the destination table:
   - Selecting a **Free** table (**Transfer**) moves the order or selected items to that table and sends a KOT on the new order.
   - Selecting an **Occupied** table (**Merge**) combines the items into that table's bill. If all items are moved out of the source table, the source order marks **Merged** and the table frees automatically.

## How to Split a Bill onto Another Table
id: tables-split-bill
aliases: split bill, separate bill, split items, divide check, move items to separate bill, difference between split and transfer
keywords: split, separate, divide, bill, table, items, non-occupied

1. Click **Split** on an occupied table in **Tables** (or **`...` → Split Bill** in **Billing**, or right-click table → **Split Bill**).
2. In **Split Bill — Select Items**, check whole line items to move to the new bill (you cannot select all items—at least one item must stay on the original bill) and click **Next — Pick Table**.
3. Pick a **non-occupied** destination table to create the separate split bill.

> **Transfer vs Split:** Use **Split Bill** to move whole line items onto an empty/non-occupied table; use **Transfer / Merge (Partial Order)** when you need per-unit `-`/`+` quantity selection or want to merge items into an **occupied** table.

## How to View Active Takeaway Parcels on the Tables Screen
id: tables-parcel-shelf
aliases: parcel shelf, active parcels, takeaway shelf, pay parcel from tables
keywords: parcel, takeaway, shelf, tables, new parcel, pay

1. On **Tables**, check the **Takeaway & Parcels** shelf at the top.
2. Click **New Parcel** to start a new takeaway order in **Billing**, click any parcel card to edit its items, or click **Pay** directly on the parcel card to jump straight to checkout.
