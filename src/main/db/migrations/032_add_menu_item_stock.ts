import Database from 'better-sqlite3';
import type { Migration } from './runner';

export const addMenuItemStock: Migration = {
  version: 32,
  name: 'add_menu_item_stock',
  up: (db: Database.Database) => {
    db.exec(`
      ALTER TABLE menu_items ADD COLUMN stock_quantity INTEGER DEFAULT NULL;
      ALTER TABLE menu_items ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 5;
      ALTER TABLE order_items ADD COLUMN menu_stock_deducted INTEGER NOT NULL DEFAULT 0;
    `);
  },
};
