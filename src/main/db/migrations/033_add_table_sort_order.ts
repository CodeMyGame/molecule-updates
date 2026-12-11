import Database from 'better-sqlite3';
import type { Migration } from './runner';

export const addTableSortOrder: Migration = {
  version: 33,
  name: 'add_table_sort_order',
  up: (db: Database.Database) => {
    db.exec(`
      ALTER TABLE tables ADD COLUMN sort_order INTEGER DEFAULT NULL;
    `);
  },
};
