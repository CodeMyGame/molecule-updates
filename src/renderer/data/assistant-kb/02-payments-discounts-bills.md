---
module: Payments, Discounts & Bills
route: /billing
---

## How to Settle a Bill (Cash, Card, UPI, or Split Payment)
id: payments-settle-bill
aliases: pay bill, settle order, checkout, accept payment, cash payment, card payment, upi payment, split payment, change calculator, short by
keywords: pay, payment, cash, card, upi, split, tip, change, settle, ctrl+p, phone, calculator

1. From **Billing**, click **Pay** (`Ctrl+P` or `Ctrl+Enter`), or click **Pay** on a parcel card or occupied table modal.
2. *(Optional)* Pick a **Staff Tip** (`None`, `20`, `50`, `100`, or `Custom`) when tips are enabled.
3. *(Optional)* Enter a **10-digit Customer Phone** (typing 3+ digits shows existing customer matches; partial 1–9 digit numbers block payment until 10 digits or cleared). If the customer has **Loyalty Coins** and coins are enabled, click **Redeem as Discount** (**1 Coin = 1 currency unit**, capped at bill total).
4. Pick a **Payment Mode**:
   - **Cash:** Pay exact cash, or click **Cash Calculator** (if not enabled by default) to tap denomination chips, `+50/+100/+500`, **Reset to Exact**, or **Hide**, and view **Change to Return** (entering less than due shows **Short by** and disables checkout).
   - **Card:** Optionally enter **Card Last 4 Digits**, then click **Charge Card**.
   - **UPI / QR:** Optionally enter **UPI Reference / UTR Number**, then click **Verify & Settle**.
   - **Split:** Allocate amounts across **Cash**, **Card** (`Last 4`), and **UPI** (`UTR ref`) using **`+ Fill`** to auto-fill remaining balance until **`Fully Allocated ✓`** appears.
5. Keep **Print bill after payment** checked to open **Bill Preview** after settling (the cart clears when you close the preview).

## How to Apply or Remove a Discount
id: payments-discount
aliases: apply discount, discount on bill, give discount, percentage discount, flat discount, remove discount, promo, staff meal discount
keywords: discount, bill, percent, flat, reason, remove, ctrl+d, offer

1. In the **Billing** Cart totals area, click the **Discount** row (or press `Ctrl+D`).
2. Choose **Percentage** (`5%`, `10%`, `15%`, `20%`, or custom up to `100%`) or **Flat Amount** (up to subtotal).
3. Select a mandatory **Reason (`*`)** (`Staff meal`, `Customer complaint`, `Manager override`, `Loyalty reward`, `Festival offer`, or `Other` with custom text) — **Apply Discount** stays disabled until a reason is chosen.
4. Click **Apply Discount** (or click **Remove** to clear an existing discount).

> **Tip:** Manual discounts override automatic offers. Removing a manual discount or increasing cart subtotal re-applies eligible auto-offers (`🎉`).

## How to Create Automatic Offers
id: payments-auto-offers
aliases: automatic offer, auto discount, happy hour offer, minimum order discount, create offer
keywords: offer, auto, discount, min order, cap, settings
route: /settings?section=offers

1. Go to **Settings → Sales & Billing → Offers & Discounts**.
2. Click **Add Offer** (or **Create First Offer**).
3. Enter **Offer Name**, choose **Discount Type** (`% Percentage` or `Flat Amount`), set the value, **Min Order Amount**, and optional **Max Discount Cap** (for percentage offers).
4. Keep **Active — apply this offer automatically** toggled on and save. Dropping below **Min Order Amount** automatically removes the offer from the cart.

## How to Preview and Reprint a Bill
id: payments-preview-print-bill
aliases: preview bill, print bill, reprint receipt, customer receipt, invoice print, ctrl+b
keywords: preview, bill, print, receipt, reprint, ctrl+b, order history, upi qr

1. **Before or during an active order:** In **Billing**, click the **Preview Bill** icon in the top bar (or press `Ctrl+B`), review the receipt (identical items with the same variation, add-ons, and note group into one line; Takeaway displays `Parcel #N (Name)` in Raster mode; Loyalty Coins redeemed/earned appear when used), and click **Print Bill**.
2. **Right after payment:** Ensure **Print bill after payment** is checked on the Payment popup; **Bill Preview** opens automatically after settling.
3. **Past completed orders:** Go to **Reports → Order History** to inspect past bills and line items.

> **Tip:** If **Dynamic UPI QR** is enabled without a UPI ID, Molecule falls back to `<restaurant-phone>@upi`, or shows a reminder in Bill Preview if neither is set.

## Sending Bills on WhatsApp (Feature Status)
id: payments-whatsapp-bill-status
aliases: send bill on whatsapp, whatsapp bill, whatsapp receipt, whatsapp qr settings, enable whatsapp
keywords: whatsapp, bill, receipt, send, disabled, chatmitra, feature

1. **Automated WhatsApp Bill Sending** (including WhatsApp QR pairing and the **Send via WhatsApp** checkout checkbox) is **currently disabled** in this version of Molecule POS.
2. You can still share printed/PDF bills manually (choose `— None (use system dialog) —` to save a PDF via the OS print dialog), and **Settings → General → Refer & Earn → Share via WhatsApp** continues to work via your browser.

## How to Configure Tax / GST / VAT Rates
id: payments-tax-config
aliases: configure tax, change gst, gst slab, vat rate, tax inclusive, exclusive tax, cgst sgst, post discount tax
keywords: tax, gst, vat, cgst, sgst, inclusive, rate, slab, region
route: /settings?section=tax

1. Go to **Settings → Sales & Billing → Tax Configuration**.
2. Enter your **Default Tax Rate (%)** (regional presets like India GST `0% / 5% / 12% / 18% / 28%` split 50/50 into CGST + SGST; VAT/IVA/TVA/Consumption Tax presets match your selected Country).
3. Toggle **Tax Inclusive Pricing** ON if menu prices already include tax, or OFF to add tax on top. Tax changes save per region automatically.

> **Note:** Discounts are applied proportionally to items **before** calculating tax, and **Round Off** rounds the grand total to the nearest whole currency unit. When a store-wide **Default Tax Rate (> 0%)** is set, items set to `0%` or `5%` inherit that default rate, while higher dish-specific rates (e.g., `12%`, `18%`) are kept.
