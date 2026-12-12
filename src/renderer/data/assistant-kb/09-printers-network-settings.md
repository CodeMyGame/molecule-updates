---
module: Printers & Settings
route: /settings?section=printer
---

## How to Set Up Bill & KOT Thermal Printers and Multi-Station Routing
id: settings-printer-setup
aliases: printer setup, thermal printer, bill printer, kot printer, multi station printing, 58mm, 80mm, test print, auto print, center bill, daily vs total kot count
keywords: printer, kot, bill, thermal, 58mm, 72mm, 76mm, 80mm, 112mm, raster, html, station, test print, center

1. Go to **Settings → Devices & Network → Printer Setup** (click **Refresh / Scan** if a newly connected printer is missing).
2. Under **Devices & Routing**:
   - Choose **Bill Printer** (`Online`, `Offline`, or `System Dialog` status shown) and click **Test Print**. Toggle **Auto Print Bill on Payment** and **Center Bill on Print** (centers receipt on wide rolls) as needed.
   - Choose **KOT Printer** and click **Test Print**.
   - *(Optional)* Enable **Multi-Station KOT Printing** to route **Main Kitchen**, **Tandoor / Grill**, **Bar & Beverages**, and **Dessert & Bakery** to separate printers (unassigned stations use the default KOT printer).
3. Under **Paper & Typography**: Pick **Paper Width** (`58 mm / 32 cols`, `72 mm`, `76 mm`, `80 mm / 42 cols Standard`, or `112 mm`), **Print Mode** (`Raster ESC/POS` recommended vs `HTML Spooler`), **Bill/KOT Font Size**, and **KOT Order Sequence Counter** (**Daily** resets to `#1` each morning; **Total** counts continuously).

## Troubleshooting Printer Offline, Cash Drawer Kick, Auto-Cut, and Locked Receipt Layout
id: printer-troubleshooting-fallback
aliases: printer not printing, printer offline, system print dialog, receipt fields locked, html locked, switch to raster engine, pdf print bill, cash drawer not opening, paper cut, cutter
keywords: offline, not printing, fallback, system dialog, locked, html, raster, troubleshooting, cash drawer, cutter, driver

1. **Printer Offline / Not Selected:** If the saved printer is offline or set to `— None (use system dialog) —`, **Bill printing** first checks the KOT printer (if Bill printer is blank) and then opens the **OS System Print Dialog** (also usable to save as PDF). **KOT printing** checks only the station/KOT printer before opening the OS Print Dialog.
2. **KOT Still Reaches Kitchen:** Even if the KOT printer is offline, **Print KOT** still sends the order to the **Kitchen Display (`/kitchen`)** and shows an amber printer warning instead of losing the ticket.
3. **Cash Drawer Kick & Paper Auto-Cut:** Printing routes through the OS printer driver (`@page { margin: 0 }`) without raw ESC/POS hardware pulses. Configure **auto-cut**, **cash drawer kick on print**, and margins inside your **Windows/macOS Printer Preferences** for that thermal printer.
4. **Receipt Fields Tab Locked (`HTML (Locked)`):** Receipt field customization and logo printing require **Raster ESC/POS** mode. Open **Paper & Typography** (or click **Switch to Raster Engine**) to switch from **HTML Spooler** to **Raster ESC/POS**. *(Larger font sizes automatically wrap text to fewer characters per line in Raster mode.)*

## How to Customize Receipt Layout & Dynamic UPI QR Code
id: settings-receipt-upi-qr
aliases: receipt layout, customize bill, upi qr on bill, reorder receipt fields, hide gstin on bill, rename receipt label, bill item style, reset receipt layout
keywords: receipt, layout, fields, drag, upi, qr, vpa, raster, footer, reset, item style

1. Go to **Settings → Devices & Network → Printer Setup**.
2. **Receipt & UPI QR Tab:** Choose **Bill Item Style** and **KOT Item Style** (`Item Name ... Qty`, `Qty x Item Name`, `Qty  Item Name`, or `S.No. Item ... Qty`). Switch **Dynamic UPI Payment QR** ON and set **Merchant UPI ID / VPA** *(falls back to `<restaurant-phone>@upi` if left blank)*, **Payee Business Name**, and **QR Pattern** (`Classic Square`, `Modern Rounded`, `Circular Dots`, `Smooth Squircle`).
3. **Receipt Fields Tab (requires Raster ESC/POS):** Switch between **Bill** (20 fields) and **KOT** (7 fields), drag rows to reorder, toggle the eye icon on optional fields, click a label to rename (`Enter` or blur saves), or click **Reset** to restore defaults. *(Core fields like Name, Items, and Grand Total cannot be hidden; Logo stays pinned at top.)* Preview live in the **Live Thermal Simulator**.

## How to Set Restaurant Profile, Region, Currency, Language, and Theme
id: settings-profile-region-theme
aliases: restaurant name, logo, gstin, fssai, dark mode, pitch black mode, light mode, language, currency, hindi, reduced motion, windows 7 lag, 3 way theme
keywords: profile, logo, gstin, fssai, theme, dark, black, light, language, country, currency, animations, windows 7
route: /settings?section=restaurant

1. **Restaurant Profile (`Settings → General → Restaurant Profile`):** Update **Restaurant Name**, **Address**, **Phone**, Tax ID (`GSTIN`), Food License (`FSSAI`), and **Upload Logo** (PNG/JPG/SVG ≤ 5 MB) or **Delete** logo, then click **Save Profile** *(switching tabs with unsaved edits prompts confirmation)*.
2. **Appearance (`Settings → General → Appearance`):** Pick **Light**, **Dark**, or **Pitch Black (OLED)** (you can also cycle all 3 themes from the icon in the top Header). Set **Animations & Transitions** to **Reduced / Instant** for smoother performance on Windows 7 PCs.
3. **Region & Language (`Settings → General → Region & language`):** Pick from **8 Countries** (India `₹`, Bangladesh `৳`, Spain `€`, France `€`, Gulf/GCC `﷼`, China `¥`, Japan `¥`, US `$`) and **App language** (India supports 9 languages including English & Hindi). Changing country updates the currency symbol and regional tax presets without converting stored prices.

## How to Configure Bill Prefix, Cancellation Password & Delete Password (Default: zblack)
id: settings-billing-security
aliases: bill prefix, kot prefix, delete order password, cancellation password, default password, zblack, round off, cash calculator, header orders bar, show menu prices
keywords: prefix, password, delete order, cancel password, zblack, round off, cash calculator, billing settings, tips
route: /settings?section=billing

1. Go to **Settings → Sales & Billing → Billing Settings**.
2. Set **Bill Number Prefix** (default `ORD-`), **KOT Number Prefix** (default `KOT-`), **Default Order Type**, **Enable Tips**, **Round Off to Nearest Rupee**, **Show Prices on Menu**, **Show Active Orders in Header**, and **Cash Tender Calculator**.
3. **Security Passwords (Default `zblack`):** When no custom password is set, the default master password is **`zblack`**. Toggle **Cancellation Password Check** ON/OFF (turning OFF requires the password) or click **Change Password** next to **Delete Order Password** (minimum 4 chars) — this same password protects both order cancellations and deleting orders in Reports.

## How to Refer & Earn Free Subscription Months
id: settings-refer-and-earn
aliases: refer and earn, referral reward, free subscription, 3 months free, invite friend, share referral
keywords: refer, referral, earn, reward, free months, whatsapp, share, subscription
route: /settings?section=refer_and_earn

1. Go to **Settings → General → Refer & Earn**.
2. Click **Copy Message** or **Share via WhatsApp** to send your pre-filled referral message to another restaurant, café, bakery, or cloud kitchen owner.
3. When they subscribe and mention your restaurant name during onboarding, **3 months of free subscription** are added to your Molecule POS license (unlimited referrals).
