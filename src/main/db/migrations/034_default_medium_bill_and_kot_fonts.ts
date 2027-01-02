import type { Migration } from './runner';

export const defaultMediumBillAndKotFonts: Migration = {
  version: 34,
  name: 'default_medium_bill_and_kot_fonts',
  up: (db) => {
    db.prepare(`
      INSERT OR IGNORE INTO settings (key, value, category)
      VALUES ('bill_font_size', 'medium', 'billing')
    `).run();
    db.prepare(`
      INSERT OR IGNORE INTO settings (key, value, category)
      VALUES ('kot_font_size', 'medium', 'billing')
    `).run();
  },
};
