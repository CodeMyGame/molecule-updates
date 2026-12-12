---
module: Kitchen & Waiter Tablet
route: /kitchen
---

## How to Use the Kitchen Display System (KDS)
id: kitchen-kds-bump
aliases: kitchen display, kds, bump kot, start preparing, mark ready, mark served, reprint kot, kitchen screen, overdue kot, kitchen sound
keywords: kitchen, kds, kot, start preparing, mark ready, mark served, overdue, reprint, sound, fullscreen, new, cancelled

1. Go to **Kitchen** from the left sidebar (auto-syncs every **5 seconds**; click anywhere on the screen once if needed so your browser allows the new-KOT chime).
2. Filter tickets by **Station** (**All**, **Main Kitchen**, **Tandoor**, **Bar**, **Dessert**) or status (**All**, **New**, **Preparing**, **Ready**, plus **Overdue** when any active ticket is `≥ 20` minutes old).
3. Card timer borders turn green (`<10m`), amber (`10–19m`), and pulsing rose (`≥20m`). Appended items show a **`NEW`** badge, while voided items appear struck through and dimmed.
4. Tap individual dish rows on a KOT card to check them off, or click the bottom bump button to advance the ticket:
   - **Start Preparing** → moves ticket to **Preparing**
   - **Mark Ready** → moves ticket to **Ready** (records prep time)
   - **Mark Served** → moves ticket into **Recently Completed** at the bottom
5. Click the **Printer** icon on any KOT card to reprint that ticket, or use the top-right **Sound**, **Refresh**, and **Fullscreen** buttons.

## How to Connect Kitchen Display or Waiter Tablet over Wi-Fi / LAN
id: kitchen-waiter-network
aliases: waiter app, waiter tablet, mobile kot, kitchen tablet, lan url, connect phone, port 3030, take order tablet, kitchen network port
keywords: network, wifi, lan, tablet, waiter, kitchen, qr, url, port, /take-order, /kitchen
route: /settings?section=kitchen_network

1. Connect the billing PC and Kitchen/Waiter tablets or phones to the **same staff Wi-Fi / LAN** (avoid sharing with guest Wi-Fi, since these URLs require no login).
2. Go to **Settings → Devices & Network → Kitchen Network** (or **Waiter Network**).
3. Toggle **Enable kitchen network access** / **Enable waiter network access** ON. Both share the same server port (default `3030`, editable under **Kitchen Network** from `1–65535`).
4. Scan the **QR Code** or open the shown LAN URL in the tablet browser:
   - `/kitchen` opens the **Kitchen Display** view.
   - `/take-order` opens the **Waiter Take Order** mobile/tablet screen.

## How Waiters Take Orders on a Tablet (/take-order)
id: waiter-take-order-flow
aliases: waiter take order, tablet ordering, claim table, waiter locked table, send kot from phone, add to order and send kot
keywords: waiter, take-order, claim, lock, table, kot, tablet, variations, addons

1. On the waiter device, open the Waiter Network URL (`/take-order`; tables sync every **2s**, menu syncs every **10s** with a manual **Refresh** button).
2. Pick an available (or your own `★`) table grouped by floor and tap **Continue** to claim/lock it (tables held by another waiter show `🔒` and cannot be picked). Occupied tables show an amber banner (`Adding to existing order #...`).
3. Tap dishes from **Favorites**, **Top 10**, or categories. Dishes without variations or add-ons add immediately (`+1`); dishes with variations or add-ons open the Item Picker modal (enforcing required/min/max add-ons, variation pricing, and optional **Notes**).
4. Limited-stock items show `X left` and block exceeding available stock; `Unavailable` items are disabled.
5. Open the **Cart** drawer to adjust quantities and tap **Send to Kitchen** (or **Add to Order & Send KOT** for an occupied table).

> **Tip:** Tax calculation, discounts, and final bill settlement stay on the main billing PC.
