---
module: Reports, Backup & License
route: /reports
---

## How to View Reports, Filter Dates, and Export Excel/CSV
id: reports-analytics-orders
aliases: reports, sales report, gst report, order history, export excel, export csv, print report
keywords: report, sales, gst, export, csv, excel, print, date, today, custom

1. Go to **Reports** from the left sidebar (or **Daily Heads-Up bell → View Detailed Reports** in the top bar).
2. Pick a date preset (**Today**, **Yesterday**, **This Week**, **This Month**, or **Custom** start/end dates) and click **Print** at the top right to print the active report.
3. Switch across any of the **13 report tabs** and click **Export to Excel (CSV)** (available on 11 tabs; **Cash Flow** and **Kitchen Prep** are view/print only).

## All 13 Report Tabs Explained (Sales, Cash Flow, GST, Prep Time, Busy Hours, Void Audit)
id: reports-all-tabs-breakdown
aliases: cash flow formula, kitchen prep time report, busy hours report, void audit report, item wise report, category wise report, table wise report, staff performance report, gst filing report
keywords: order history, sales summary, item-wise, category-wise, payments, cash flow, gst, staff, inventory, kitchen prep, table-wise, busy hours, void audit

1. **Order History:** Toggle **Last Updated** vs **Order Placed**, filter by Status/Type, sort any of the 12 columns, expand rows (grouped by table for merged orders), load extra batches (`Load Next +100 from DB`), **Complete Order**, or **Delete**. *(Totals subtract redeemed coins.)*
2. **Sales Summary & Payments:** **Sales Summary** tracks completed orders (`Total Revenue`, `Total Orders`, `Avg Order Value`, `Total Tax`, `Cancelled Orders`, `Coins Redeemed`). **Payments** breaks down `Cash`, `Card`, `UPI`, and `Tips`.
3. **Item-wise & Category-wise:** **Item-wise** includes a Category filter and Top 10 chart; **Category-wise** charts revenue & tax per menu category *(excludes unlisted custom items)*.
4. **Cash Flow & GST Report:** **Cash Flow** shows `Opening Cash`, `Cash Sales`, `Expected Cash` (`Opening + Cash Sales`), `Closing Cash`, and `Difference`. **GST Report** summarizes post-discount taxable value and 50/50 CGST/SGST (or regional VAT) by tax slab.
5. **Staff, Inventory & Table-wise:** **Staff** ranks active staff revenue; **Inventory** shows ingredient consumption cost; **Table-wise** tracks dine-in orders/revenue per table.
6. **Kitchen Prep, Busy Hours & Cancelled Items (`void_audit`):** **Kitchen Prep** measures average KOT prep minutes (`ready_at - printed_at`); **Busy Hours** switches by Hour, Day, Month, or Year; **Cancelled Items & Orders** lets you filter by cancellation reason pills and search by item, order #, table, or staff.

## How to Check Today's Live Sales, Software Updates & Low Stock (Daily Heads-Up)
id: header-daily-heads-up
aliases: daily heads up, today revenue, yesterday revenue, bell icon, top seller, quick summary, whats new dot
keywords: heads up, bell, today, yesterday, revenue, top seller, notification, alerts

1. Click the **Bell** icon in the top-right header bar anytime.
2. Switch between **Yesterday** and **Today (Live)** tabs to inspect revenue, order count, average ticket, payment breakdown, and top-selling dish.
3. Pending **Software Updates** and **Low Stock** alerts appear under **Alerts & Actions**—click a low-stock card to jump to **Inventory** or download/install updates directly.

## How to Complete Pending Orders or Delete Orders in Order History
id: reports-complete-delete-orders
aliases: complete active order, finish old order, delete order from history, bulk delete orders, order history password, zblack
keywords: complete order, delete order, bulk delete, order history, active, hold, password, zblack

1. Go to **Reports → Order History** and filter by **Order Status** (`Completed`, `Active`, `Cancelled`, `Hold`, or `Merged`).
2. Click any row to expand line items, add-ons, cooking notes, and split/merge/cancellation banners.
3. **Complete a Pending Order:** On an `Active` or `Hold` order, click **Complete Order**, pick **Cash**, **Card**, or **UPI**, and confirm.
4. **Delete Orders:** Click the trash icon on a row (or check multiple rows → **Delete N selected**) and enter your **Delete Order Password** (default is `zblack` unless changed in Billing Settings).

## How to Back Up, Restore, or Connect the Owner Mobile App (Cloud Sync)
id: settings-backup-cloud
aliases: backup data, restore backup, cloud backup, supabase backup, mobile app, web dashboard, pwa install, error logs
keywords: backup, restore, cloud, mobile app, sync, pwa, supabase, auto backup, error logs
route: /settings?section=backup

1. **Local & Cloud Backup (`Settings → System → Backup & Restore`):**
   - Click **Backup Store Data** for a manual backup, or enable **Auto Backup** (saves every 24h on startup to `<userData>/backups/auto-backup-latest.db` and runs cloud backup if connected; SQLite also auto-optimizes every 30 days).
   - **Data & Log Locations:** The database (`molecule.db`) and daily logs (`logs/pos-YYYY-MM-DD.log`, 14-day error log retention) live in `%APPDATA%\Molecule\` on Windows or `~/Library/Application Support/Molecule/` on macOS.
   - Click **Backup to Cloud Now** for an instant Supabase cloud backup, or **Restore from Backup** to restore a file and restart.
2. **Owner Mobile App (`Settings → System → Mobile App`):**
   - Enter **Owner Email Address** and **Password** (min 6 chars; check **Create a new account** if new) and click **Connect Mobile App**.
   - Scan the QR code or open `https://molecule-e2e95.web.app` (install as PWA via Safari **Add to Home Screen** or Chrome **Install App**). Syncs automatically every **15 minutes** and **15 seconds** after order/session activity (or click **Sync Now**). Only aggregate analytics, drawer totals, low stock, and error logs sync—no customer personal info leaves the PC.

## How to Archive Old Orders or Erase All Store Data
id: settings-archive-erase-data
aliases: archive old orders, delete 2 year old orders, factory reset, erase all data, clear database, reset store
keywords: archive, erase, reset, old orders, clean database, backup, vacuum
route: /settings?section=backup

1. Go to **Settings → System → Backup & Restore**.
2. **Archive & Delete Old Orders:** Click **Archive & Delete** to export completed orders older than `730` days (2 years) into a JSON file first, then confirm deletion to clean & compact (`VACUUM`) the local database.
3. **Erase All Store Data:** Click **Erase All Data** (`Reset & Restart`) only for a full factory reset—always run **Backup Store Data** first.

## How to Activate or Renew a License Key (and Clock Rollback Protection)
id: license-activate-renew
aliases: license key, activate license, renew license, expired license, download orders when expired, clock rollback, invalid key, key already used
keywords: license, activate, renew, key, expired, grace, excel, clock, internet
route: /settings?section=license

1. **Check Status:** Go to **Settings → System → License** to view plan duration, state (`Active`, `Expiring Soon`, `Expired (Grace Period)`), and expiry date.
2. **Activate / Renew:** On `/activate` (or after logout when expired), enter the 15-character Base32 key (`XXXXX-XXXXX-XXXXX`) and click **Activate** *(internet is required once to verify and bind the single-use key; changing system date backward cannot bypass expiry due to online date & forward-ratchet checks)*.
3. **Export Orders Anytime:** Both `/activate` and **Settings → License** provide **Download All Orders (Excel)** (`Molecule_All_Orders_YYYY-MM-DD.csv`) whenever orders exist.

## What to Do When License Expiry Warning Banner Appears
id: license-expiry-banner
aliases: license expiring soon, grace period banner, license warning, red banner, amber banner
keywords: expiring soon, grace period, banner, renew, warning, expired, 10 days, 1 day
route: /settings?section=license

1. An **amber banner** appears **10 days** before expiry (**Expiring Soon**); a **red banner** appears for **1 day** after expiry (**Grace Period**)—you can temporarily dismiss either with `X`.
2. Check remaining days in **Settings → System → License** and request a renewal key from your vendor before the 1-day grace period ends (once hard-expired, POS locks to `/activate`).

## How to Update Molecule POS, Roll Back a Version, or Open Quick Tour
id: system-update-tour-whatsnew
aliases: update software, check for updates, rollback version, whats new, quick tour, restart tour, guide, update notification
keywords: update, rollback, version, whats new, quick tour, tour, help, auto update
route: /settings?section=system_update

1. **Updates & Rollback:** Molecule checks for updates on startup when **Automatic Updates** is ON (showing a bottom-right update popup, bell alert, and **Settings → System → System Update**). Click **Check for Updates**, **Download Update**, or **Restart & Update** *(downloaded updates also install automatically the next time you quit the app)*. To downgrade, pick from up to 3 older releases under **Rollback to Previous Version** *(rolling back automatically pauses Automatic Updates so it won't immediately re-upgrade)*.
2. **What's New:** Click the **Rocket** icon in the top header (green dot indicates an unseen update) or **What's New** in System Update.
3. **Quick Tour & Window Size:** Click the **Sparkles (`Quick Tour`)** icon in the top header (or **Take Quick Tour** in **Settings → Restaurant Profile**) — also runs automatically once on fresh installs. Minimum supported screen size is `1024×768`.
