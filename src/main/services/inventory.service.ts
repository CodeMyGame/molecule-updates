import { getDb } from '../db/connection';
import * as inventoryRepo from '../db/repositories/inventory.repo';
import { StockTransactionType } from '../../shared/enums';
import type { InventoryItem } from '../../shared/types/inventory.types';

export function deductForOrder(orderId: number): void {
  const db = getDb();

  // Find order items that have not yet had their recipes deducted
  const orderItems = db.prepare(`
    SELECT oi.id, oi.menu_item_id, oi.combo_id, oi.quantity, oi.name
    FROM order_items oi
    WHERE oi.order_id = ?
      AND NOT EXISTS (
        SELECT 1 FROM stock_transactions st
        WHERE st.reference_type = 'order_item'
          AND st.reference_id = oi.id
          AND st.transaction_type = 'consumption'
      )
  `).all(orderId) as any[];

  // Find order items that have not yet had menu_items.stock_quantity processed
  const menuStockPendingItems = db.prepare(`
    SELECT oi.id, oi.menu_item_id, oi.combo_id, oi.quantity
    FROM order_items oi
    WHERE oi.order_id = ?
      AND oi.menu_stock_deducted = 0
  `).all(orderId) as any[];

  if (orderItems.length === 0 && menuStockPendingItems.length === 0) return;

  const deductInTransaction = db.transaction(() => {
    for (const orderItem of orderItems) {
      if (orderItem.menu_item_id) {
        // Standalone menu item recipes
        const recipes = db.prepare(`
          SELECT inventory_item_id, quantity_used
          FROM recipes
          WHERE menu_item_id = ?
        `).all(orderItem.menu_item_id) as any[];

        for (const recipe of recipes) {
          const totalDeduction = recipe.quantity_used * orderItem.quantity;

          // Deduct stock (floor at 0 to prevent negative values)
          db.prepare(`
            UPDATE inventory_items
            SET current_stock = MAX(0, current_stock - ?), updated_at = datetime('now')
            WHERE id = ?
          `).run(totalDeduction, recipe.inventory_item_id);

          // Record stock transaction linked to this specific order item
          db.prepare(`
            INSERT INTO stock_transactions (inventory_item_id, transaction_type, quantity, reference_type, reference_id, notes)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(
            recipe.inventory_item_id,
            StockTransactionType.CONSUMPTION,
            totalDeduction,
            'order_item',
            orderItem.id,
            `Auto-deducted for order #${orderId}, item #${orderItem.id} (${orderItem.name})`,
          );
        }
      } else if (orderItem.combo_id) {
        // Combo component items
        const comboComponents = db.prepare(`
          SELECT ci.menu_item_id, ci.quantity
          FROM combo_items ci
          WHERE ci.combo_id = ?
        `).all(orderItem.combo_id) as any[];

        for (const comp of comboComponents) {
          const recipes = db.prepare(`
            SELECT inventory_item_id, quantity_used
            FROM recipes
            WHERE menu_item_id = ?
          `).all(comp.menu_item_id) as any[];

          for (const recipe of recipes) {
            const totalDeduction = recipe.quantity_used * comp.quantity * orderItem.quantity;

            db.prepare(`
              UPDATE inventory_items
              SET current_stock = MAX(0, current_stock - ?), updated_at = datetime('now')
              WHERE id = ?
            `).run(totalDeduction, recipe.inventory_item_id);

            db.prepare(`
              INSERT INTO stock_transactions (inventory_item_id, transaction_type, quantity, reference_type, reference_id, notes)
              VALUES (?, ?, ?, ?, ?, ?)
            `).run(
              recipe.inventory_item_id,
              StockTransactionType.CONSUMPTION,
              totalDeduction,
              'order_item',
              orderItem.id,
              `Auto-deducted for combo component on order #${orderId}, item #${orderItem.id} (${orderItem.name})`,
            );
          }
        }
      }
    }

    // Deduct per-menu-item X stock (when menu_items.stock_quantity IS NOT NULL)
    const getMenuItemStock = db.prepare('SELECT stock_quantity FROM menu_items WHERE id = ?');
    const deductMenuItemStock = db.prepare(`
      UPDATE menu_items
      SET stock_quantity = MAX(0, stock_quantity - ?), updated_at = datetime('now')
      WHERE id = ? AND stock_quantity IS NOT NULL
    `);
    const markOrderItemStockProcessed = db.prepare(
      'UPDATE order_items SET menu_stock_deducted = ? WHERE id = ?'
    );
    const getComboComponents = db.prepare(
      'SELECT menu_item_id, quantity FROM combo_items WHERE combo_id = ?'
    );

    for (const item of menuStockPendingItems) {
      if (item.menu_item_id) {
        const mi = getMenuItemStock.get(item.menu_item_id) as { stock_quantity: number | null } | undefined;
        if (mi && mi.stock_quantity !== null && mi.stock_quantity !== undefined) {
          const deductedQty = Math.min(item.quantity, Math.max(0, Number(mi.stock_quantity)));
          deductMenuItemStock.run(item.quantity, item.menu_item_id);
          markOrderItemStockProcessed.run(deductedQty > 0 ? deductedQty : -1, item.id);
        } else {
          markOrderItemStockProcessed.run(-1, item.id);
        }
      } else if (item.combo_id) {
        const comps = getComboComponents.all(item.combo_id) as { menu_item_id: number; quantity: number }[];
        let anyLimited = false;
        for (const comp of comps) {
          const mi = getMenuItemStock.get(comp.menu_item_id) as { stock_quantity: number | null } | undefined;
          if (mi && mi.stock_quantity !== null && mi.stock_quantity !== undefined) {
            anyLimited = true;
            deductMenuItemStock.run(comp.quantity * item.quantity, comp.menu_item_id);
          }
        }
        markOrderItemStockProcessed.run(anyLimited ? item.quantity : -1, item.id);
      } else {
        markOrderItemStockProcessed.run(-1, item.id);
      }
    }
  });

  deductInTransaction();
}

export function checkLowStock(): InventoryItem[] {
  return inventoryRepo.getLowStock();
}
