import './fetch-polyfill';
import { app, BrowserWindow, shell, ipcMain, session } from 'electron';
import { join } from 'path';
import fs from 'fs';
import { is } from '@electron-toolkit/utils';
import { getDb, closeDb } from './db/connection';
import { runMigrations } from './db/migrations/runner';
import { initialMigration } from './db/migrations/001_initial';
import { addStationToMenuItems } from './db/migrations/002_add_station_to_menu_items';
import { addCreatedAtToKots } from './db/migrations/003_add_created_at_to_kots';
import { uniqueKotNumber } from './db/migrations/004_unique_kot_number';
import { addOffersTable } from './db/migrations/005_offers';
import { dropTranslationTables } from './db/migrations/008_drop_translation_tables';
import { moveItemsToAddons } from './db/migrations/009_move_items_to_addons';
import { addonVariationPrices } from './db/migrations/010_addon_variation_prices';
import { addFavoritesTable } from './db/migrations/011_favorites';
import { syncVariationBasePrices } from './db/migrations/012_sync_variation_base_prices';
import { addPerfIndexes } from './db/migrations/013_add_perf_indexes';
import { addTableNameSnapshot } from './db/migrations/014_table_name_snapshot';
import { addPinToItemsAndTables } from './db/migrations/015_pin_items_and_tables';
import { addVoidItemsTable } from './db/migrations/016_void_items';
import { cleanupMergedOrders } from './db/migrations/017_cleanup_merged_orders';
import { addSourceTableToOrderItems } from './db/migrations/018_add_source_table_to_order_items';
import { addSplitFromOrderId } from './db/migrations/019_add_split_from_order_id';
import { syncOrderItemsTax } from './db/migrations/020_sync_order_items_tax';
import { defaultPaperAndFontSize } from './db/migrations/021_default_paper_and_font_size';
import { addQrStyleSetting } from './db/migrations/022_add_qr_style_setting';
import { allowMultipleAttendanceShifts } from './db/migrations/023_allow_multiple_attendance_shifts';
import { addOrderItemAddonsPerfIndex } from './db/migrations/024_add_order_item_addons_perf_index';
import { addMissingFkIndexes } from './db/migrations/025_add_missing_fk_indexes';
import { addParcelNameToOrders } from './db/migrations/026_add_parcel_name_to_orders';
import { addParcelNumberToOrders } from './db/migrations/027_add_parcel_number_to_orders';
import { addQrMenuSettings } from './db/migrations/028_add_qr_menu_settings';
import { addLoyaltyOrderPerfIndex } from './db/migrations/029_add_loyalty_order_perf_index';
import { addOrdersStatusCreatedIndex } from './db/migrations/030_add_orders_status_created_index';
import { addCustomersNameIndex } from './db/migrations/031_add_customers_name_index';
import { addMenuItemStock } from './db/migrations/032_add_menu_item_stock';
import { addTableSortOrder } from './db/migrations/033_add_table_sort_order';
import { defaultMediumBillAndKotFonts } from './db/migrations/034_default_medium_bill_and_kot_fonts';
import { seedDatabase } from './db/seed';
import { registerAllHandlers } from './ipc/index';
import { logger } from './utils/logger';
import * as settingsRepo from './db/repositories/settings.repo';
import * as whatsappService from './services/whatsapp.service';
import { getPastReleases, downloadAndRollback } from './services/rollback.service';
import * as supabaseBackupService from './services/supabase-backup.service';
import * as cloudSync from './services/cloud-sync.service';
import * as kitchenServer from './services/kitchen-server.service';
import * as errorLogger from './services/error-logger.service';
import { WHATSAPP_FEATURE_ENABLED } from '../shared/featureFlags';

// Global process error handlers
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  errorLogger.recordError({
    source: 'process',
    message: err?.message || 'Uncaught Exception',
    stack: err?.stack,
  });
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection:', reason);
  errorLogger.recordError({
    source: 'process',
    message: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 768,
    show: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('ready-to-show', () => {
    logger.info('MainWindow ready-to-show');
    mainWindow?.show();
    mainWindow?.restore();
    mainWindow?.focus();
  });

  mainWindow.webContents.on('did-finish-load', () => {
    logger.info('MainWindow did-finish-load');
    if (mainWindow && !mainWindow.isVisible()) {
      mainWindow.show();
    }
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    logger.error(`MainWindow did-fail-load: ${errorCode} ${errorDescription} url: ${validatedURL}`);
  });

  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (level >= 2 || is.dev) {
      logger.info(`[Renderer] ${message} (${sourceId}:${line})`);
    }
    if (level === 3) {
      errorLogger.recordError({
        source: 'renderer',
        message: `Console error: ${message}`,
        context: { sourceId, line },
      });
    }
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (details.url) shell.openExternal(details.url).catch(() => {});
    return { action: 'deny' };
  });

  // Load the renderer
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    logger.info(`Loading dev URL: ${process.env['ELECTRON_RENDERER_URL']}`);
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

function initializeDatabase(): void {
  try {
    logger.info('Initializing database...');
    const db = getDb();

    // Run migrations
    runMigrations(db, [
      initialMigration,
      addStationToMenuItems,
      addCreatedAtToKots,
      uniqueKotNumber,
      addOffersTable,
      dropTranslationTables,
      moveItemsToAddons,
      addonVariationPrices,
      addFavoritesTable,
      syncVariationBasePrices,
      addPerfIndexes,
      addTableNameSnapshot,
      addPinToItemsAndTables,
      addVoidItemsTable,
      cleanupMergedOrders,
      addSourceTableToOrderItems,
      addSplitFromOrderId,
      syncOrderItemsTax,
      defaultPaperAndFontSize,
      addQrStyleSetting,
      allowMultipleAttendanceShifts,
      addOrderItemAddonsPerfIndex,
      addMissingFkIndexes,
      addParcelNameToOrders,
      addParcelNumberToOrders,
      addQrMenuSettings,
      addLoyaltyOrderPerfIndex,
      addOrdersStatusCreatedIndex,
      addCustomersNameIndex,
      addMenuItemStock,
      addTableSortOrder,
      defaultMediumBillAndKotFonts,
    ]);

    // Seed default data
    seedDatabase(db);

    logger.info('Database initialized successfully');
  } catch (err: any) {
    logger.error('Database initialization/migration failed:', err);
    throw err;
  }
}

// ── Auto-backup ───────────────────────────────────────────────────────────────
// Single rolling file: `auto-backup-latest.db` is overwritten each run.
// Avoids unbounded disk growth from daily snapshots and keeps the GDrive copy
// to a single file that gets replaced in place.
async function runAutoBackupIfDue(): Promise<void> {
  try {
    const enabled = settingsRepo.get('auto_backup');
    if (enabled !== 'true') return;

    const lastBackup = settingsRepo.get('last_backup');
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;

    if (lastBackup) {
      const elapsed = now - new Date(lastBackup).getTime();
      if (elapsed < oneDayMs) return; // backed up within the last 24 h
    }

    const backupDir = join(app.getPath('userData'), 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

    const backupPath = join(backupDir, 'auto-backup-latest.db');
    // Write to a temp path first so a crash mid-write doesn't corrupt the
    // existing backup file.
    const tmpPath = `${backupPath}.tmp`;
    if (fs.existsSync(tmpPath)) {
      try { fs.unlinkSync(tmpPath); } catch { /* ignore */ }
    }

    const db = getDb();
    await db.backup(tmpPath);
    fs.renameSync(tmpPath, backupPath);
    settingsRepo.set('last_backup', new Date().toISOString(), 'general');

    // Clean up any legacy dated auto-backup-YYYY-MM-DD.db files left over
    // from the previous rolling-7 strategy.
    try {
      const files = fs.readdirSync(backupDir).filter(
        (f) => /^auto-backup-\d{4}-\d{2}-\d{2}\.db$/.test(f),
      );
      for (const old of files) {
        fs.unlinkSync(join(backupDir, old));
      }
    } catch { /* ignore cleanup errors */ }

    logger.info(`Auto-backup saved to ${backupPath}`);

    // Trigger Supabase cloud backup as part of the daily cycle
    runSupabaseBackupIfDue().catch((err) => {
      logger.error('Supabase backup in auto-backup cycle failed:', err);
    });

  } catch (err) {
    logger.error('Auto-backup failed:', err);
  }
}

async function runSupabaseBackupIfDue(): Promise<void> {
  try {
    const lastSupabaseBackup = settingsRepo.get('last_supabase_backup');
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;

    if (lastSupabaseBackup) {
      const lastTime = new Date(lastSupabaseBackup).getTime();
      if (!isNaN(lastTime)) {
        const elapsed = now - lastTime;
        if (elapsed < oneDayMs) {
          return; // Backed up within the last 24 hours
        }
      }
    }

    logger.info('Supabase Backup: Checking backup due...');
    await supabaseBackupService.performDatabaseBackupAndUpload();
    settingsRepo.set('last_supabase_backup', new Date().toISOString(), 'general');
    logger.info('Supabase Backup: Completed successfully.');
  } catch (err) {
    logger.error('Supabase Backup: Failed:', err);
  }
}

// ── Periodic VACUUM ──────────────────────────────────────────────────────────
// Reclaims pages freed by deletes/updates. SQLite never shrinks the file on
// its own. Run at most once every 30 days, only when at least a day has passed
// since opening — so we don't block startup of a quickly-restarted app.
async function runVacuumIfDue(): Promise<void> {
  try {
    const last = settingsRepo.get('last_vacuum');
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    if (last) {
      const elapsed = Date.now() - new Date(last).getTime();
      if (elapsed < thirtyDaysMs) return;
    }
    const db = getDb();
    db.exec('VACUUM;');
    settingsRepo.set('last_vacuum', new Date().toISOString(), 'general');
    logger.info('Periodic VACUUM completed');
  } catch (err) {
    logger.error('VACUUM failed (will retry next month):', err);
  }
}

let updaterInstance: any = null;

function getAutoUpdater(): any {
  if (updaterInstance) return updaterInstance;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { autoUpdater } = require('electron-updater');
    updaterInstance = autoUpdater;
    return updaterInstance;
  } catch (err: any) {
    logger.error('Failed to load electron-updater module:', err);
    return null;
  }
}

function setupAutoUpdater(): void {
  ipcMain.handle('updater:get-version', () => {
    return app.getVersion();
  });

  ipcMain.handle('updater:check-for-updates', async () => {
    if (is.dev) {
      return { success: true, data: { isDev: true, version: app.getVersion() } };
    }
    const updater = getAutoUpdater();
    if (!updater) {
      return { success: false, error: 'Auto-updater is not available on this system.' };
    }
    try {
      const result = await updater.checkForUpdates();
      return {
        success: true,
        data: result ? { updateInfo: result.updateInfo } : null
      };
    } catch (err: any) {
      logger.error('Manual update check failed:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('updater:download-update', async () => {
    if (is.dev) {
      return { success: true };
    }
    const updater = getAutoUpdater();
    if (!updater) {
      return { success: false, error: 'Auto-updater is not available.' };
    }
    try {
      await updater.downloadUpdate();
      return { success: true };
    } catch (err: any) {
      logger.error('Failed to start update download:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('updater:get-past-releases', async () => {
    try {
      const releases = await getPastReleases();
      return { success: true, data: releases };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('updater:rollback-to-version', async (_event, { downloadUrl, fileName }) => {
    try {
      // Pause automatic updates on rollback so app doesn't re-upgrade automatically
      try {
        settingsRepo.set('auto_update_enabled', 'false', 'system');
      } catch {}

      const result = await downloadAndRollback(downloadUrl, fileName, mainWindow);
      return result;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('updater:get-auto-update', () => {
    const val = settingsRepo.get('auto_update_enabled');
    return val !== 'false';
  });

  ipcMain.handle('updater:set-auto-update', (_event, enabled: boolean) => {
    settingsRepo.set('auto_update_enabled', String(enabled), 'system');
    return true;
  });

  if (is.dev) return; // skip in dev

  const updater = getAutoUpdater();
  if (!updater) return;

  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  updater.allowDowngrade = true;

  updater.on('update-available', (info: any) => {
    mainWindow?.webContents.send('updater:update-available', info);
  });

  updater.on('update-not-available', (info: any) => {
    mainWindow?.webContents.send('updater:update-not-available', info);
  });

  updater.on('download-progress', (progress: any) => {
    mainWindow?.webContents.send('updater:download-progress', progress);
  });

  updater.on('update-downloaded', (info: any) => {
    mainWindow?.webContents.send('updater:update-downloaded', info);
  });

  updater.on('error', (err: any) => {
    logger.error('Auto-updater error:', err);
    mainWindow?.webContents.send('updater:error', err?.message ?? String(err));
  });

  ipcMain.on('updater:install-now', () => {
    updater.quitAndInstall();
  });

  // Automatically check for updates on app startup if auto-updates are enabled
  const autoUpdateSetting = settingsRepo.get('auto_update_enabled');
  if (autoUpdateSetting !== 'false') {
    updater.checkForUpdatesAndNotify().catch((err: any) => {
      logger.error('Background auto-update check failed:', err);
    });
  }
}

app.whenReady().then(async () => {
  // Enforce secure Content-Security-Policy across all renderer sessions
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https: blob:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' ws: wss: http: https:;"
        ]
      }
    });
  });

  // Initialize database before creating the window
  initializeDatabase();

  // Register all IPC handlers
  registerAllHandlers();

  // Run auto-backup if due (non-blocking)
  runAutoBackupIfDue();

  // Run VACUUM if it's been > 30 days (non-blocking; deferred so it doesn't
  // race startup window creation).
  setTimeout(() => { runVacuumIfDue().catch(() => {}); }, 60_000);

  // Auto-start kitchen network server if enabled in settings (non-blocking)
  kitchenServer.autoStartIfEnabled().catch((err) => {
    logger.error('Kitchen network auto-start failed:', err);
  });

  // Prune local error logs older than 14 days
  errorLogger.pruneOldErrorLogs();

  // Automatically flush pending error logs whenever cloud sync runs
  cloudSync.onCloudSync(() => {
    errorLogger.pushPendingErrorLogs().catch(() => {});
  });

  // Restore cloud-sync session from stored credentials (non-blocking).
  // No-op when Firebase isn't configured or no owner has connected yet.
  cloudSync
    .restoreSession()
    .catch((err) => {
      logger.error('Cloud sync restore failed:', err);
    })
    .finally(() => {
      // Run Supabase backup if due after session is restored (so customer identity is known)
      runSupabaseBackupIfDue().catch((err) => {
        logger.error('Startup Supabase backup failed:', err);
      });
      // Push any pending daily error logs to Firebase
      errorLogger.pushPendingErrorLogs().catch(() => {});
    });

  // Initialize WhatsApp if feature is on and setting enabled (non-blocking)
  if (WHATSAPP_FEATURE_ENABLED) {
    const whatsappEnabled = settingsRepo.get('whatsapp_enabled');
    if (whatsappEnabled === 'true') {
      whatsappService.initialize().catch((err) => {
        logger.error('WhatsApp initialization failed:', err);
      });
    }
  }

  // Create the main window
  createWindow();

  // Setup auto-updater after window exists
  setupAutoUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (WHATSAPP_FEATURE_ENABLED) {
    whatsappService.destroy().catch(() => {});
  }
  kitchenServer.stop().catch(() => {});
  cloudSync.stopAutoSync();
  closeDb();
});
