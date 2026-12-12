---
module: Customers & Loyalty
route: /customers
---

## How to Add, Edit, Search Customers, and Reorder Past Orders
id: customers-crm-reorder
aliases: add customer, edit customer, search customer, customer history, past orders, reorder customer order, customer phone
keywords: customer, phone, address, loyalty, reorder, history, visits, edit

1. Go to **Customers** from the left sidebar (top cards show **Total Points Balance**, **Total Customers**, and **Total Revenue**; search by name, phone, or email). Customers are also saved automatically when a 10-digit phone is entered at Checkout.
2. Click **Add Customer**, enter the 10-digit **Phone (`*`)** and optional **Address**, and click **Add Customer** *(Note: customer name defaults to their phone number)*.
3. Click any customer row to open **Customer Details** (click **Edit** at the top right to update phone/address) showing **Loyalty Points**, **Total Spent**, **Total Visits**, **Avg per Visit**, **Recent Orders** (last 5 orders), and **Loyalty Transaction History**.
4. Under **Recent Orders**, click **Reorder** on a past order to replace the current **Billing** cart with that order's items and jump to **Billing**.

## How to Configure Loyalty Coins & Redeem Points
id: customers-loyalty-coins
aliases: loyalty coins, reward points, coin slabs, enable coins, redeem coins, loyalty discount, manual points adjustment
keywords: coins, loyalty, points, slabs, redeem, discount, reward, add points
route: /settings?section=coins

1. Go to **Settings → Sales & Billing → Coins**.
2. Toggle **Enable Coin Rewards** ON and configure **Coin Slabs** (**Min Bill Amount** → **Coins Earned**, e.g. `500 → 5`, `1000 → 15`, `2000 → 35`, `3000 → 60`) using **Add Slab** or delete.
3. **Earning & Redeeming Rules:** **1 Coin = 1 unit of currency (₹1)**, capped at the bill total. New coins earned are calculated on the **net bill after coin redemption**.
4. **At Checkout (`Billing → Pay`):** Enter the customer's phone number; if they have points, click **Redeem as Discount** and choose coins or **Use Max**.
5. **Manual Adjustment:** In **Customers → Customer Details → Manage Loyalty Points**, enter a positive or negative number (e.g., `10` or `-10`) and click **Add Points**.
