---
module: Day Session, Shift & Staff
route: /staff
---

## How to Open or Close the Day (Cash Drawer Reconciliation)
id: day-session-open-close
aliases: open day, close day, day session, opening cash, closing cash, cash drawer, day end summary, register tally, no open day session
keywords: open day, close day, cash, opening, closing, drawer, reconcile, day end

1. **Important:** You must have an **Open Day Session** before creating any new orders in Billing.
2. **Quick Toggle (No Cash Entry):** Click **Open Day** or **Close Day** at the bottom-left of the sidebar to open/close immediately with `0` cash (this skips the cash reconciliation modal).
3. **Full Cash Register Reconciliation (Recommended):**
   - Go to **Settings → System → Day Session**.
   - **To Open:** Enter **Opening Cash Amount** and optional **Notes**, then click **Open Register**.
   - **To Close:** Enter **Closing Cash Amount** (live preview shows **Expected**, **Actual**, and **Difference**), then click **Close Register** to close and view the **Day-End Summary** modal (Revenue, Orders, Items Sold, Avg Order, Payment Breakdown, Coin Redemptions, Cash Tally, Top 5 Items, Orders by Type, Discounts & Tax).

## How to Sign In, Default Admin PIN (1234), End Shift, and Log Out
id: auth-login-shift-logout
aliases: login, sign in, pin login, default pin, 1234, forgot pin, locked out, 5 failed attempts, 30 second lockout, logout, end shift, shift handover, shift summary
keywords: login, pin, default, 1234, logout, shift, handover, lockout

1. **Default PIN & Sign In (`/login`):** On a fresh install, the default **Admin PIN is `1234`** (change it under **Staff** after signing in). Enter your 4–6 digit **PIN** via keypad or keyboard (`Enter` submits, `Esc` clears) and click **Sign In**. **5 failed PIN attempts** trigger a **30-second temporary lockout** (also applies to manager PIN checks).
2. **Lockout Safety (Auto-Heal):** If all staff accounts are ever deactivated or deleted, Molecule automatically restores/reactivates an Admin account with PIN **`1234`** on app restart.
3. **End Shift & Logout:** Click the **Logout** icon (or your avatar when collapsed) at the bottom-left of the sidebar, review today's **Shift Summary** (**Orders handled** and **Revenue**), and click **Logout**.

## How to Add Staff, Track Attendance, and Set Role Permissions
id: staff-rbac-attendance
aliases: add staff, new cashier, waiter pin, change pin, clock in, clock out, attendance, roles, permissions, rbac, cannot delete last admin
keywords: staff, pin, role, permissions, attendance, clock in, clock out, cashier, manager, admin

1. Go to **Staff** from the left sidebar.
2. **Add / Edit / Delete Staff:** On **Staff List**, click **Add Staff**, fill in **Name (`*`)**, **Phone**, **Email**, 4–6 digit **PIN (`*`)**, **Hourly Rate**, and **Role**, then click **Add Staff**. Click edit (`✏️`) to update details (leave **New PIN** blank to keep the existing PIN). *(To prevent lockout, the **Delete** button is hidden for the last remaining active Admin.)*
3. **Attendance:** Open the **Attendance** tab, choose a date (**Present** count and **Total Hours** for clocked-out shifts appear at top right; ongoing shifts show **Active**), and click **Clock In** / **Clock Out** under **Manual Clock In/Out** *(only **Active** staff appear in this grid)*.
4. **Roles & Permissions:** Open **Roles & Permissions**, select a role, toggle any of the **21 permissions across 7 groups** (**Billing**, **Menu**, **Inventory**, **Staff**, **Reports**, **Settings**, **Customers**), and click **Save Permissions**.
