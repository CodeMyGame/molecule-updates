import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  Receipt,
  Printer,
  CreditCard,
  Database,
  Sun,
  Loader2,
  AlertCircle,
  Save,
  Upload,
  Download,
  ToggleLeft,
  ToggleRight,
  Lock,
  Unlock,
  Clock,
  Check,
  Banknote,
  Smartphone,
  TrendingUp,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  FileSpreadsheet,
  Tag,
  Plus,
  Trash2,
  Pencil,
  Moon,
  Contrast,
  Palette,
  Coins,
  Wifi,
  RefreshCw,
  Copy,
  Eye,
  EyeOff,
  RotateCcw,
  Cloud,
  Gift,
  Share2,
  Sparkles,
  Rocket,
  CheckCircle2,
  MessageCircle,
  Globe,
  ExternalLink,
  QrCode,
  Zap,
  BarChart3,
  Activity,
  Flame,
} from 'lucide-react';
import { useLicenseStore } from '../stores/license.store';
import { downloadAllOrdersAsExcel } from '../lib/orderExport';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import { formatCurrency, formatDateTime } from '../lib/formatters';
import { useSettings } from '../hooks/useSettings';
import { useTourStore } from '../stores/tour.store';
import { useWhatsNewStore } from '../stores/whatsNew.store';
import { ipc } from '../lib/ipc';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { LOCALE_CODES, type LocaleCode } from '../locales';
import {
  COUNTRIES,
  getCountryById,
  LOCALE_DISPLAY,
  type CountryId,
} from '../lib/countryLocale';
import { useCountryStore } from '../stores/country.store';
import { useTaxTerminology } from '../hooks/useTaxTerminology';
import { useLocaleCurrencyIcon } from '../hooks/useLocaleCurrencyIcon';
import { currencySymbolForLanguage } from '../lib/currencyLocale';
import { formatSlabSplitLine } from '../lib/taxTerminology';
import {
  getTaxRegionForLanguage,
  TAX_LOCALE_PRESETS,
  type TaxRegion,
} from '../lib/taxLocalePresets';
import { setStoredTaxConfigForRegion } from '../lib/taxConfigByRegion';
import { WHATSAPP_FEATURE_ENABLED } from '../../shared/featureFlags';
import PrinterSettings from '../components/settings/PrinterSettings';
import { useUIStore } from '../stores/ui.store';
import {
  FESTIVAL_THEMES,
  getNextUpcomingFestival,
  resolveActiveFestival,
} from '../lib/festivalThemes';
import { useDaySessionStore } from '../stores/daySession.store';
import { useConfirmDialog } from '../hooks/useConfirmDialog';
import {
  DELETE_ORDER_PASSWORD_KEY,
  cacheDeleteOrderPassword,
  fetchDeleteOrderPassword,
} from '../lib/masterPassword';

type SettingsSection = 'restaurant' | 'tax' | 'printer' | 'billing' | 'offers' | 'backup' | 'cloud' | 'day_session' | 'license' | 'refer_and_earn' | 'language' | 'appearance' | 'coins' | 'kitchen_network' | 'waiter_network' | 'qr_menu_settings' | 'system_update';

const SECTION_DEFS: { key: SettingsSection; labelKey: string; icon: React.ReactNode }[] = [
  { key: 'restaurant', labelKey: 'settingsPage.restaurantProfile', icon: <Building2 size={18} /> },
  { key: 'tax', labelKey: 'settingsPage.taxConfiguration', icon: <Receipt size={18} /> },
  { key: 'printer', labelKey: 'settingsPage.printerSetup', icon: <Printer size={18} /> },
  { key: 'billing', labelKey: 'settingsPage.billingSettings', icon: <CreditCard size={18} /> },
  { key: 'offers', labelKey: 'settings.offers', icon: <Tag size={18} /> },
  { key: 'backup', labelKey: 'settings.backup', icon: <Database size={18} /> },
  { key: 'cloud', labelKey: 'settings.cloud', icon: <Smartphone size={18} /> },
  { key: 'day_session', labelKey: 'settings.daySession', icon: <Sun size={18} /> },
  { key: 'license', labelKey: 'settings.license', icon: <KeyRound size={18} /> },
  { key: 'refer_and_earn', labelKey: 'settings.referAndEarn', icon: <Gift size={18} /> },
  { key: 'appearance', labelKey: 'settings.appearance', icon: <Palette size={18} /> },
  { key: 'language', labelKey: 'settings.regionLanguage', icon: <Globe size={18} /> },
  { key: 'coins', labelKey: 'settings.coins', icon: <Coins size={18} /> },
  { key: 'kitchen_network', labelKey: 'settings.kitchenNetwork', icon: <Wifi size={18} /> },
  { key: 'waiter_network', labelKey: 'settings.waiterNetwork', icon: <Smartphone size={18} /> },
  { key: 'qr_menu_settings', labelKey: 'settings.qrMenu', icon: <QrCode size={18} /> },
  { key: 'system_update', labelKey: 'settings.systemUpdate', icon: <RefreshCw size={18} /> },
];

// Group sections into labelled categories for a modern, professional-software
// settings layout. Every section appears exactly once across these groups.
const SECTION_GROUPS: { labelKey: string; fallback: string; keys: SettingsSection[] }[] = [
  { labelKey: 'settingsPage.groupGeneral', fallback: 'General', keys: ['restaurant', 'refer_and_earn', 'appearance', 'language'] },
  { labelKey: 'settingsPage.groupSales', fallback: 'Sales & Billing', keys: ['tax', 'billing', 'offers', 'coins'] },
  { labelKey: 'settingsPage.groupDevices', fallback: 'Devices & Network', keys: ['printer', 'kitchen_network', 'waiter_network', 'qr_menu_settings'] },
  { labelKey: 'settingsPage.groupSystem', fallback: 'System', keys: ['backup', 'cloud', 'day_session', 'license', 'system_update'] },
];

const SETTING_KEYS = [
  'default_tax_rate',
  'tax_inclusive',
  'bill_prefix',
  'kot_prefix',
  'enable_tips',
  'default_order_type',
  'round_off',
  'enable_cash_calculator',
  'require_cancel_password',
  DELETE_ORDER_PASSWORD_KEY,
  'auto_print_bill',
  'auto_print_without_preview',
  'bill_center_print',
  'printer_bill',
  'printer_kot',
  'multi_station_kot_printing',
  'station_printers',
  'paper_width',
  'kot_item_style',
  'kot_count_mode',
  'bill_item_style',
  'kot_font_size',
  'bill_font_size',
  'print_mode',
  'bill_layout',
  'kot_layout',
  'auto_backup',
  'last_backup',
  'last_supabase_backup',
  'whatsapp_enabled',
  'chatmitra_api_key',
  'coins_enabled',
  'coin_slabs',
  'show_menu_prices',
  'show_active_orders_header',
  'dynamic_qr_bill',
  'upi_id',
  'upi_payee_name',
  'qr_style',
];

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const openTour = useTourStore((s) => s.openTour);
  const openWhatsNew = useWhatsNewStore((s) => s.openWhatsNew);
  const licenseStatus = useLicenseStore((s) => s.status);
  const { t, i18n } = useTranslation();
  const { confirm, dialog: confirmDialog } = useConfirmDialog();
  const CurrencyIcon = useLocaleCurrencyIcon();
  const countryId = useCountryStore((s) => s.countryId);
  const setCountryId = useCountryStore((s) => s.setCountryId);
  const taxTerms = useTaxTerminology();
  const taxRegion: TaxRegion = getTaxRegionForLanguage(i18n.language);
  const taxLocalePreset = TAX_LOCALE_PRESETS[taxRegion];

  const sectionNavItems = useMemo(
    () => SECTION_DEFS.map((def) => ({ ...def, label: t(def.labelKey) })),
    [t, i18n.language],
  );

  const {
    restaurant,
    settings,
    currentSession,
    loading,
    error,
    fetchRestaurant,
    updateRestaurant,
    setSetting,
    fetchSettings,
    fetchCurrentSession,
    openDaySession,
    closeDaySession,
  } = useSettings();

  const currentTheme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const reducedMotion = useUIStore((s) => s.reducedMotion);
  const setReducedMotion = useUIStore((s) => s.setReducedMotion);
  const festivalThemeEnabled = useUIStore((s) => s.festivalThemeEnabled);
  const setFestivalThemeEnabled = useUIStore((s) => s.setFestivalThemeEnabled);
  const festivalThemePreview = useUIStore((s) => s.festivalThemePreview);
  const setFestivalThemePreview = useUIStore((s) => s.setFestivalThemePreview);
  const [activeSection, setActiveSection] = useState<SettingsSection>('restaurant');
  const location = useLocation();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const sec = params.get('section') as SettingsSection | null;
    if (sec && SECTION_DEFS.some((s) => s.key === sec)) {
      setActiveSection(sec);
    }
  }, [location.search]);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [sectionSearch, setSectionSearch] = useState('');
  const [restFormDirty, setRestFormDirty] = useState(false);
  const [downloadingOrders, setDownloadingOrders] = useState(false);
  const [orderCount, setOrderCount] = useState<number>(0);

  useEffect(() => {
    if (activeSection !== 'license') return;
    if (window.electronAPI?.orders?.count) {
      ipc<number>(window.electronAPI.orders.count())
        .then((c) => setOrderCount(Number(c) || 0))
        .catch(() => setOrderCount(0));
    }
  }, [activeSection]);

  const handleDownloadOrders = async () => {
    setDownloadingOrders(true);
    try {
      await downloadAllOrdersAsExcel(t);
    } finally {
      setDownloadingOrders(false);
    }
  };

  // Restaurant form state
  const [restForm, setRestForm] = useState({
    name: '',
    address: '',
    phone: '',
    gstin: '',
    fssai: '',
    logoPath: '' as string | undefined,
  });
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string>('');

  // Offers state
  const [offers, setOffers] = useState<any[]>([]);
  const [offerModal, setOfferModal] = useState<{ mode: 'create' | 'edit'; offer?: any } | null>(null);
  const [offerForm, setOfferForm] = useState({ name: '', type: 'percentage', value: '', minOrderAmount: '', maxDiscount: '', isActive: true });

  const fetchOffers = async () => {
    if (!window.electronAPI.offers) return;
    try { setOffers(await ipc<any[]>(window.electronAPI.offers.getAll()) ?? []); } catch { /* ignore */ }
  };

  useEffect(() => { fetchOffers(); }, []);

  const openOfferModal = (offer?: any) => {
    if (offer) {
      setOfferForm({
        name: offer.name,
        type: offer.type,
        value: offer.type === 'flat' ? String(offer.value / 100) : String(offer.value),
        minOrderAmount: String(offer.minOrderAmount / 100),
        maxDiscount: offer.maxDiscount ? String(offer.maxDiscount / 100) : '',
        isActive: offer.isActive,
      });
      setOfferModal({ mode: 'edit', offer });
    } else {
      setOfferForm({ name: '', type: 'percentage', value: '', minOrderAmount: '', maxDiscount: '', isActive: true });
      setOfferModal({ mode: 'create' });
    }
  };

  const handleSaveOffer = async () => {
    if (!offerForm.name.trim() || !offerForm.value || !offerForm.minOrderAmount) return;
    const rawVal = parseFloat(offerForm.value);
    const data = {
      name: offerForm.name.trim(),
      type: offerForm.type as 'percentage' | 'flat',
      value: offerForm.type === 'flat' ? Math.round(rawVal * 100) : rawVal,
      minOrderAmount: Math.round(parseFloat(offerForm.minOrderAmount) * 100),
      maxDiscount: offerForm.maxDiscount ? Math.round(parseFloat(offerForm.maxDiscount) * 100) : null,
      isActive: offerForm.isActive,
    };
    if (!window.electronAPI.offers) {
      toast.error(t('toast.offersUnavailable'));
      return;
    }
    try {
      if (offerModal?.mode === 'edit' && offerModal.offer) {
        await ipc(window.electronAPI.offers.update(offerModal.offer.id, data));
      } else {
        await ipc(window.electronAPI.offers.create(data));
      }
      await fetchOffers();
      setOfferModal(null);
      toast.success(offerModal?.mode === 'edit' ? t('toast.offerUpdated') : t('toast.offerCreated'));
    } catch (err: any) {
      toast.error(err?.message ?? t('toast.offerSaveFailed'));
    }
  };

  const handleDeleteOffer = async (id: number) => {
    if (!window.electronAPI.offers) return;
    if (!(await confirm({
      title: t('common.delete'),
      message: t('toast.confirmDeleteOffer'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    }))) return;
    try {
      await ipc(window.electronAPI.offers.delete(id));
      await fetchOffers();
      toast.success(t('toast.offerDeleted'));
    } catch (err: any) {
      toast.error(err?.message ?? t('toast.offerDeleteFailed'));
    }
  };

  const handleToggleOffer = async (offer: any) => {
    if (!window.electronAPI.offers) return;
    try {
      await ipc(window.electronAPI.offers.update(offer.id, { isActive: !offer.isActive }));
      await fetchOffers();
    } catch (err: any) {
      toast.error(err?.message ?? t('toast.offerToggleFailed'));
    }
  };

  // Day session form state
  const [openingCash, setOpeningCash] = useState('');
  const [closingCash, setClosingCash] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');

  // Day-end summary modal
  const [dayEndSummary, setDayEndSummary] = useState<any>(null);
  const [showDayEndSummary, setShowDayEndSummary] = useState(false);

  // Network info (covers both kitchen + waiter roles served by the same HTTP server)
  interface RoleInfo { enabled: boolean; token: string; url: string | null }
  interface NetInfo {
    running: boolean;
    port: number;
    lanAddress: string | null;
    kitchen: RoleInfo;
    waiter: RoleInfo;
  }
  const [netInfo, setNetInfo] = useState<NetInfo | null>(null);
  const [kitchenNetPortInput, setKitchenNetPortInput] = useState('');
  const [netBusy, setNetBusy] = useState(false);
  const [kitchenQr, setKitchenQr] = useState<string | null>(null);
  const [waiterQr, setWaiterQr] = useState<string | null>(null);

  const generateQr = async (url: string | null): Promise<string | null> => {
    if (!url) return null;
    try {
      const QR = await import('qrcode');
      return await QR.toDataURL(url, { margin: 1, width: 200 });
    } catch {
      return null;
    }
  };

  const refreshNetInfo = async () => {
    try {
      const info = await ipc<NetInfo>(window.electronAPI.kitchenNetwork.getInfo());
      if (info) {
        setNetInfo(info);
        setKitchenNetPortInput(String(info.port));
        setKitchenQr(await generateQr(info.kitchen.url));
        setWaiterQr(await generateQr(info.waiter.url));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (activeSection === 'kitchen_network' || activeSection === 'waiter_network') {
      refreshNetInfo();
    }
  }, [activeSection]);

  useEffect(() => {
    void fetchSettings(SETTING_KEYS);
  }, [fetchSettings, i18n.language]);

  // System Update state
  const [appVersion, setAppVersion] = useState('');
  const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error' | 'no-update'>('idle');
  const [updateVersion, setUpdateVersion] = useState('');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [updateError, setUpdateError] = useState('');

  // Rollback to previous version state
  const [autoUpdateEnabled, setAutoUpdateEnabled] = useState(true);
  const [pastReleases, setPastReleases] = useState<any[]>([]);
  const [loadingReleases, setLoadingReleases] = useState(false);
  const [selectedRollbackVersion, setSelectedRollbackVersion] = useState<string>('');
  const [showRollbackModal, setShowRollbackModal] = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [rollbackProgress, setRollbackProgress] = useState<{ percent: number; downloaded: number; total: number } | null>(null);
  const [rollbackError, setRollbackError] = useState<string | null>(null);

  // Fetch current version on mount
  useEffect(() => {
    const fetchVersion = async () => {
      if (window.electronAPI?.updater) {
        try {
          const v = await ipc<string>(window.electronAPI.updater.getVersion());
          setAppVersion(v);
        } catch (err) {
          console.error('Failed to get app version:', err);
        }
      }
    };
    fetchVersion();
  }, []);

  // Listen to autoUpdater events
  useEffect(() => {
    if (!window.electronAPI?.updater) return;

    const unsub1 = window.electronAPI.updater.onUpdateAvailable((info) => {
      setUpdateVersion(info.version);
      setUpdateState('available');
    });
    const unsub2 = window.electronAPI.updater.onDownloadProgress((p) => {
      setUpdateState('downloading');
      setDownloadProgress(Math.round(p.percent));
    });
    const unsub3 = window.electronAPI.updater.onUpdateDownloaded((info) => {
      setUpdateVersion(info.version);
      setUpdateState('ready');
    });
    const unsub4 = window.electronAPI.updater.onError((msg) => {
      // Treat checking failures as "no update available" silently
      setUpdateState('no-update');
    });
    const unsub5 = window.electronAPI.updater.onUpdateNotAvailable((info) => {
      setUpdateState('no-update');
    });

    return () => {
      unsub1();
      unsub2();
      unsub3();
      unsub4();
      unsub5();
    };
  }, []);

  const handleCheckForUpdates = async () => {
    setUpdateState('checking');
    setUpdateError('');
    try {
      const res = await ipc<any>(window.electronAPI.updater.checkForUpdates());
      if (res && res.isDev) {
        setUpdateState('no-update');
        toast(t('settings.devModeNoUpdate', 'Updates are disabled in development mode.'));
      }
    } catch (err: any) {
      setUpdateState('no-update');
    }
  };

  // Fetch auto-update status and past releases when system update tab is opened
  useEffect(() => {
    if (activeSection !== 'system_update') return;

    if (window.electronAPI?.updater) {
      window.electronAPI.updater.getAutoUpdate?.()
        .then((val: boolean) => setAutoUpdateEnabled(val !== false))
        .catch(() => {});

      setLoadingReleases(true);
      window.electronAPI.updater.getPastReleases?.()
        .then((res: any) => {
          const list = res?.success && Array.isArray(res.data) ? res.data : [];
          setPastReleases(list);
          const firstOlder = list.find((r: any) => r.version !== appVersion && r.asset);
          if (firstOlder) {
            setSelectedRollbackVersion(firstOlder.version);
          }
        })
        .catch(() => {})
        .finally(() => setLoadingReleases(false));
    }
  }, [activeSection, appVersion]);

  // Listen for rollback progress
  useEffect(() => {
    if (!window.electronAPI?.updater) return;
    const unsub = window.electronAPI.updater.onRollbackProgress?.((p: any) => {
      setRollbackProgress(p);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const handleToggleAutoUpdate = async () => {
    const nextVal = !autoUpdateEnabled;
    setAutoUpdateEnabled(nextVal);
    try {
      await window.electronAPI.updater.setAutoUpdate?.(nextVal);
      toast.success(
        nextVal
          ? t('settings.autoUpdateEnabled', 'Automatic updates enabled')
          : t('settings.autoUpdateDisabled', 'Automatic updates paused')
      );
    } catch {
      toast.error('Failed to update setting');
    }
  };

  const handleStartRollback = async () => {
    const targetRelease = pastReleases.find((r) => r.version === selectedRollbackVersion);
    if (!targetRelease || !targetRelease.asset) {
      toast.error(t('settings.noRollbackAsset', 'No installer found for this release version.'));
      return;
    }

    setIsRollingBack(true);
    setRollbackError(null);
    setRollbackProgress({ percent: 0, downloaded: 0, total: targetRelease.asset.size || 0 });

    try {
      const res = await window.electronAPI.updater.rollbackToVersion({
        downloadUrl: targetRelease.asset.downloadUrl,
        fileName: targetRelease.asset.name,
      });

      if (!res?.success) {
        setRollbackError(res?.error || 'Rollback download failed');
        setIsRollingBack(false);
      }
    } catch (err: any) {
      setRollbackError(err?.message || 'Rollback download failed');
      setIsRollingBack(false);
    }
  };

  useEffect(() => {
    if (restaurant) {
      setRestForm({
        name: restaurant.name ?? '',
        address: restaurant.address ?? '',
        phone: restaurant.phone ?? '',
        gstin: restaurant.gstin ?? '',
        fssai: restaurant.fssai ?? '',
        logoPath: restaurant.logoPath ?? '',
      });
      if (restaurant.logoPath) {
        if (restaurant.logoPath.startsWith('data:')) {
          setLogoPreviewUrl(restaurant.logoPath);
        } else {
          ipc<string | null>(window.electronAPI.settings.getLogoDataUrl())
            .then((url) => { if (url) setLogoPreviewUrl(url); else setLogoPreviewUrl(''); })
            .catch(() => setLogoPreviewUrl(''));
        }
      } else {
        setLogoPreviewUrl('');
      }
    }
  }, [restaurant]);

  // Derive dirty state by comparing form values to saved restaurant
  useEffect(() => {
    if (!restaurant) { setRestFormDirty(false); return; }
    const dirty =
      restForm.name !== (restaurant.name ?? '') ||
      restForm.address !== (restaurant.address ?? '') ||
      restForm.phone !== (restaurant.phone ?? '') ||
      restForm.gstin !== (restaurant.gstin ?? '') ||
      restForm.fssai !== (restaurant.fssai ?? '') ||
      restForm.logoPath !== (restaurant.logoPath ?? '');
    setRestFormDirty(dirty);
  }, [restForm, restaurant]);

  const showSaveConfirmation = () => {
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleSaveRestaurant = async () => {
    setSaving(true);
    try {
      await updateRestaurant(restForm);
      showSaveConfirmation();
    } catch {
      // Error is set in hook
    } finally {
      setSaving(false);
    }
  };

  const readFileAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const validTypes = ['image/png', 'image/jpeg', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      toast.error(t('settingsPage.logoHint'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('settingsPage.imageTooLarge'));
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setLogoPreviewUrl(dataUrl);
      setRestForm(prev => ({ ...prev, logoPath: dataUrl }));
      await updateRestaurant({ logoPath: dataUrl });
      toast.success(t('settingsPage.saved'));
    } catch {
      toast.error(t('settingsPage.logoHint'));
    }
  };

  const handleRemoveLogo = async () => {
    setRestForm(prev => ({ ...prev, logoPath: '' }));
    setLogoPreviewUrl('');
    try {
      await updateRestaurant({ logoPath: '' });
      toast.success(t('settingsPage.saved'));
    } catch {
      toast.error(t('settingsPage.removeLogoFailed'));
    }
  };

  const handleSectionChange = async (section: SettingsSection) => {
    if (activeSection === 'restaurant' && restFormDirty && section !== 'restaurant') {
      if (!(await confirm({
        title: t('common.confirm'),
        message: t('settingsPage.discardRestaurantConfirm'),
        confirmLabel: t('common.discard', 'Discard'),
        cancelLabel: t('common.cancel'),
        destructive: true,
      }))) {
        return;
      }
      // Revert form to saved values
      if (restaurant) {
        setRestForm({
          name: restaurant.name ?? '',
          address: restaurant.address ?? '',
          phone: restaurant.phone ?? '',
          gstin: restaurant.gstin ?? '',
          fssai: restaurant.fssai ?? '',
          logoPath: restaurant.logoPath ?? '',
        });
        // restFormDirty will be cleared by the derived-dirty useEffect
      }
    }
    setActiveSection(section);
  };

  const handleToggleSetting = async (key: string) => {
    const current = settings[key];
    const newVal = current === 'true' ? 'false' : 'true';
    await setSetting(key, newVal);
    localStorage.setItem(key, newVal);
  };

  // Cancellation password disable modal state
  const [showDisableCancelPasswordModal, setShowDisableCancelPasswordModal] = useState(false);
  const [disableCancelPasswordInput, setDisableCancelPasswordInput] = useState('');
  const [disableCancelPasswordError, setDisableCancelPasswordError] = useState('');

  const handleToggleCancelPasswordSetting = () => {
    const isCurrentlyRequired = (settings.require_cancel_password ?? 'true') !== 'false';
    if (isCurrentlyRequired) {
      // User is disabling password check -> prompt for master password ('zblack')
      setDisableCancelPasswordInput('');
      setDisableCancelPasswordError('');
      setShowDisableCancelPasswordModal(true);
    } else {
      // User is enabling password check -> enable immediately
      void setSetting('require_cancel_password', 'true');
      localStorage.setItem('require_cancel_password', 'true');
      toast.success(t('settingsPage.cancelPasswordEnabled', 'Cancellation password check enabled'));
    }
  };

  const handleConfirmDisableCancelPassword = async () => {
    const activePassword = await fetchDeleteOrderPassword();
    if (disableCancelPasswordInput.trim() !== activePassword) {
      setDisableCancelPasswordError(t('reports.incorrectPassword', 'Incorrect password'));
      setDisableCancelPasswordInput('');
      return;
    }

    try {
      await setSetting('require_cancel_password', 'false');
      localStorage.setItem('require_cancel_password', 'false');
      setShowDisableCancelPasswordModal(false);
      setDisableCancelPasswordInput('');
      setDisableCancelPasswordError('');
      toast.success(t('settingsPage.cancelPasswordDisabled', 'Cancellation password check disabled'));
    } catch (err: any) {
      setDisableCancelPasswordError(err?.message ?? 'Failed to update setting');
    }
  };

  // Change delete/master order password modal state
  const [showChangeDeletePasswordModal, setShowChangeDeletePasswordModal] = useState(false);
  const [currentDeletePasswordInput, setCurrentDeletePasswordInput] = useState('');
  const [newDeletePasswordInput, setNewDeletePasswordInput] = useState('');
  const [confirmDeletePasswordInput, setConfirmDeletePasswordInput] = useState('');
  const [changeDeletePasswordError, setChangeDeletePasswordError] = useState('');
  const [showCurrentDeletePwd, setShowCurrentDeletePwd] = useState(false);
  const [showNewDeletePwd, setShowNewDeletePwd] = useState(false);
  const [showConfirmDeletePwd, setShowConfirmDeletePwd] = useState(false);
  const [isSavingDeletePassword, setIsSavingDeletePassword] = useState(false);

  const resetChangeDeletePasswordModal = () => {
    setShowChangeDeletePasswordModal(false);
    setCurrentDeletePasswordInput('');
    setNewDeletePasswordInput('');
    setConfirmDeletePasswordInput('');
    setChangeDeletePasswordError('');
    setShowCurrentDeletePwd(false);
    setShowNewDeletePwd(false);
    setShowConfirmDeletePwd(false);
  };

  const handleOpenChangeDeletePasswordModal = () => {
    setCurrentDeletePasswordInput('');
    setNewDeletePasswordInput('');
    setConfirmDeletePasswordInput('');
    setChangeDeletePasswordError('');
    setShowCurrentDeletePwd(false);
    setShowNewDeletePwd(false);
    setShowConfirmDeletePwd(false);
    setShowChangeDeletePasswordModal(true);
  };

  const handleConfirmChangeDeletePassword = async () => {
    const currentTrimmed = currentDeletePasswordInput.trim();
    const newTrimmed = newDeletePasswordInput.trim();
    const confirmTrimmed = confirmDeletePasswordInput.trim();

    if (!currentTrimmed) {
      setChangeDeletePasswordError(
        t('settingsPage.currentPasswordRequired', 'Please enter the current password')
      );
      return;
    }

    const activePassword = await fetchDeleteOrderPassword();
    if (currentTrimmed !== activePassword) {
      setChangeDeletePasswordError(t('reports.incorrectPassword', 'Incorrect password'));
      return;
    }

    if (newTrimmed.length < 4) {
      setChangeDeletePasswordError(
        t('settingsPage.deletePasswordMinLength', 'New password must be at least 4 characters')
      );
      return;
    }

    if (newTrimmed !== confirmTrimmed) {
      setChangeDeletePasswordError(
        t('settingsPage.passwordsDoNotMatch', 'New passwords do not match')
      );
      return;
    }

    setIsSavingDeletePassword(true);
    try {
      await setSetting(DELETE_ORDER_PASSWORD_KEY, newTrimmed);
      cacheDeleteOrderPassword(newTrimmed);
      resetChangeDeletePasswordModal();
      toast.success(
        t('settingsPage.deleteOrderPasswordUpdated', 'Delete order password updated')
      );
    } catch (err: any) {
      setChangeDeletePasswordError(
        err?.message ??
          t('settingsPage.deleteOrderPasswordSaveFailed', 'Failed to update delete order password')
      );
    } finally {
      setIsSavingDeletePassword(false);
    }
  };

  const [settingDrafts, setSettingDrafts] = useState<Record<string, string>>({});
  const debouncedSettingTimersRef = useRef<Record<string, number>>({});
  const pendingDebouncedValuesRef = useRef<Record<string, string>>({});
  const effectiveSettings = useMemo(
    () => (Object.keys(settingDrafts).length === 0 ? settings : { ...settings, ...settingDrafts }),
    [settings, settingDrafts]
  );

  useEffect(() => {
    return () => {
      Object.values(debouncedSettingTimersRef.current).forEach((tId) => window.clearTimeout(tId));
      debouncedSettingTimersRef.current = {};
      const pendingEntries = Object.entries(pendingDebouncedValuesRef.current);
      pendingDebouncedValuesRef.current = {};
      for (const [k, v] of pendingEntries) {
        if (window.electronAPI?.settings?.set) {
          void window.electronAPI.settings.set(k, v);
        }
      }
    };
  }, []);

  const handleUpdateSetting = async (key: string, value: string) => {
    await setSetting(key, value);
  };

  const handleDebouncedSettingChange = (key: string, value: string) => {
    setSettingDrafts((prev) => ({ ...prev, [key]: value }));
    pendingDebouncedValuesRef.current[key] = value;
    const existingTimer = debouncedSettingTimersRef.current[key];
    if (existingTimer) window.clearTimeout(existingTimer);
    debouncedSettingTimersRef.current[key] = window.setTimeout(() => {
      delete debouncedSettingTimersRef.current[key];
      delete pendingDebouncedValuesRef.current[key];
      void setSetting(key, value).finally(() => {
        setSettingDrafts((prev) => {
          if (prev[key] !== value) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
      });
    }, 300);
  };

  const handleTaxDefaultRateChange = (value: string) => {
    setStoredTaxConfigForRegion(taxRegion, { default_tax_rate: value });
    handleDebouncedSettingChange('default_tax_rate', value);
  };

  const handleTaxInclusiveToggleForRegion = async () => {
    const next = settings.tax_inclusive === 'true' ? 'false' : 'true';
    setStoredTaxConfigForRegion(taxRegion, { tax_inclusive: next });
    await setSetting('tax_inclusive', next);
  };

  const refreshDaySession = useDaySessionStore((s) => s.fetch);

  const handleOpenSession = async () => {
    const cash = Math.round(parseFloat(openingCash || '0') * 100);
    try {
      await openDaySession(cash, 1, sessionNotes || undefined);
      await refreshDaySession();
      setOpeningCash('');
      setSessionNotes('');
      showSaveConfirmation();
    } catch {
      // Error set in hook
    }
  };

  const handleCloseSession = async () => {
    const cash = Math.round(parseFloat(closingCash || '0') * 100);
    try {
      const today = new Date().toISOString().split('T')[0];
      const summary = await ipc<any>(window.electronAPI.reports.dayEndSummary({
        startDate: today,
        endDate: today,
      }));
      setDayEndSummary({ ...summary, closingCash: cash });

      await closeDaySession(cash, 1, sessionNotes || undefined);
      await refreshDaySession();
      setClosingCash('');
      setSessionNotes('');
      setShowDayEndSummary(true);
    } catch {
      // Error set in hook
    }
  };

  const renderRestaurantProfile = () => (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-purple-500/10 border border-blue-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-xs flex-shrink-0">
            <Sparkles size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">Need a Quick Tour of Molecule POS?</h3>
            <p className="text-xs text-gray-600">Revisit the interactive guide to understand tables, fast billing, KDS, inventory recipes, and printer settings.</p>
          </div>
        </div>
        <Button variant="primary" icon={<Sparkles size={14} />} onClick={() => openTour(0)}>
          Take Quick Tour
        </Button>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-1">{t('settingsPage.restaurantProfile')}</h2>
        <p className="text-sm text-gray-500">{t('settingsPage.restaurantProfileDesc')}</p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.restaurantName')}</label>
          <input
            type="text"
            value={restForm.name}
            onChange={(e) => setRestForm({ ...restForm, name: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
            placeholder={t('settingsPage.restaurantNamePh')}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.address')}</label>
          <textarea
            value={restForm.address}
            onChange={(e) => setRestForm({ ...restForm, address: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none resize-none"
            rows={3}
            placeholder={t('settingsPage.addressPh')}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.phone')}</label>
            <input
              type="tel"
              value={restForm.phone}
              onChange={(e) => setRestForm({ ...restForm, phone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
              placeholder={t('settingsPage.phonePh')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{taxTerms.businessTaxId}</label>
            <input
              type="text"
              value={restForm.gstin}
              onChange={(e) => setRestForm({ ...restForm, gstin: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
              placeholder="22AAAAA0000A1Z5"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{taxTerms.foodLicense}</label>
          <input
            type="text"
            value={restForm.fssai}
            onChange={(e) => setRestForm({ ...restForm, fssai: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
            placeholder={taxTerms.foodLicense}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.logo')}</label>
          <div className="flex items-center gap-3">
            {logoPreviewUrl ? (
              <div className="w-16 h-16 rounded-lg border border-gray-200 overflow-hidden bg-gray-50 flex items-center justify-center">
                <img
                  src={logoPreviewUrl}
                  alt={t('settingsPage.logoAlt')}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center">
                <Building2 size={24} className="text-gray-400" />
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={logoInputRef}
                className="hidden"
                accept="image/png,image/jpeg,image/svg+xml"
                onChange={handleLogoFileChange}
              />
              <Button
                variant="secondary"
                icon={<Upload size={16} />}
                size="sm"
                onClick={() => logoInputRef.current?.click()}
              >
                {t('settingsPage.uploadLogo')}
              </Button>
              {logoPreviewUrl && (
                <Button
                  variant="secondary"
                  icon={<Trash2 size={16} />}
                  size="sm"
                  onClick={handleRemoveLogo}
                >
                  {t('common.delete')}
                </Button>
              )}
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-1">{t('settingsPage.logoHint')}</p>
        </div>
      </div>

      <Button onClick={handleSaveRestaurant} loading={saving} icon={<Save size={16} />}>
        {t('settingsPage.saveProfile')}
      </Button>
    </div>
  );

  const renderTaxConfig = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-1">{taxTerms.settingsTaxTitle}</h2>
        <p className="text-sm text-gray-500">{taxTerms.settingsTaxSubtitle}</p>
        <p className="text-xs text-blue-800 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 mt-2">
          {t('taxLocale.activeProfile')}: {t(`taxLocale.regionNames.${taxRegion}`)}
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.taxDefaultRate')}</label>
          <input
            type="number"
            value={effectiveSettings.default_tax_rate ?? taxLocalePreset.defaultRate}
            onChange={(e) => handleTaxDefaultRateChange(e.target.value)}
            className="w-48 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
            min="0"
            max={taxLocalePreset.maxRate}
            step="0.5"
          />
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-gray-700">{t('settingsPage.taxInclusiveTitle')}</p>
            <p className="text-xs text-gray-500">{t('settingsPage.taxInclusiveDesc')}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleTaxInclusiveToggleForRegion()}
            className="flex-shrink-0"
          >
            {settings.tax_inclusive === 'true' ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">{taxTerms.slabsSectionTitle}</h3>
          <div
            className={`grid gap-3 ${
              taxLocalePreset.slabs.length <= 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {taxLocalePreset.slabs.map((rate) => (
              <div key={rate} className="p-3 rounded-lg bg-gray-50 text-center">
                <p className="text-lg font-bold text-gray-900">{rate}%</p>
                <p className="text-xs text-gray-500 mt-1">{formatSlabSplitLine(rate, taxTerms)}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-3">{taxTerms.splitExplanation}</p>
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mt-3">
            {t(taxLocalePreset.footnoteKey)}
          </p>
        </div>
      </div>
    </div>
  );

  const renderPrinterSetup = () => (
    <PrinterSettings
      settings={effectiveSettings}
      handleUpdateSetting={handleUpdateSetting}
      handleDebouncedSetting={handleDebouncedSettingChange}
      handleToggleSetting={handleToggleSetting}
      setSetting={setSetting}
      showSaveConfirmation={showSaveConfirmation}
      restaurant={restaurant}
      taxTerms={taxTerms}
    />
  );

  const renderBillingSettings = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-1">{t('settingsPage.billingSettings')}</h2>
        <p className="text-sm text-gray-500">{t('settingsPage.billingSettingsDesc')}</p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.billPrefix')}</label>
            <input
              type="text"
              value={effectiveSettings.bill_prefix ?? 'ORD-'}
              onChange={(e) => handleDebouncedSettingChange('bill_prefix', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
              placeholder="ORD-"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.kotPrefix')}</label>
            <input
              type="text"
              value={effectiveSettings.kot_prefix ?? 'KOT-'}
              onChange={(e) => handleDebouncedSettingChange('kot_prefix', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
              placeholder="KOT-"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.defaultOrderType')}</label>
          <select
            value={settings.default_order_type ?? 'dine_in'}
            onChange={(e) => handleUpdateSetting('default_order_type', e.target.value)}
            className="w-48 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none bg-white"
          >
            <option value="dine_in">{t('settingsPage.orderTypeDineIn')}</option>
            <option value="takeaway">{t('settingsPage.orderTypeTakeaway')}</option>
            <option value="delivery">{t('settingsPage.orderTypeDelivery')}</option>
          </select>
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-gray-700">{t('settingsPage.enableTipsTitle')}</p>
            <p className="text-xs text-gray-500">{t('settingsPage.enableTipsDesc')}</p>
          </div>
          <button onClick={() => handleToggleSetting('enable_tips')}>
            {settings.enable_tips === 'true' ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-gray-700">{t('settingsPage.roundOffTitle')}</p>
            <p className="text-xs text-gray-500">{t('settingsPage.roundOffDesc')}</p>
          </div>
          <button onClick={() => handleToggleSetting('round_off')}>
            {settings.round_off === 'true' ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-gray-700">{t('settingsPage.showPricesTitle')}</p>
            <p className="text-xs text-gray-500">{t('settingsPage.showPricesDesc')}</p>
          </div>
          <button onClick={() => handleToggleSetting('show_menu_prices')}>
            {(settings.show_menu_prices ?? 'true') === 'true' ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-gray-700">{t('settingsPage.showActiveOrdersHeaderTitle')}</p>
            <p className="text-xs text-gray-500">{t('settingsPage.showActiveOrdersHeaderDesc')}</p>
          </div>
          <button onClick={() => handleToggleSetting('show_active_orders_header')}>
            {settings.show_active_orders_header === 'true' ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-gray-700">
              {t('settingsPage.requireCancelPasswordTitle', 'Cancellation Password Check')}
            </p>
            <p className="text-xs text-gray-500">
              {t(
                'settingsPage.requireCancelPasswordDesc',
                'Require master authorization password when cancelling active orders or items sent to the kitchen'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleCancelPasswordSetting}
            title={
              (settings.require_cancel_password ?? 'true') !== 'false'
                ? t('settingsPage.disablePasswordCheck', 'Disable Password Check')
                : t('settingsPage.enablePasswordCheck', 'Enable Password Check')
            }
          >
            {(settings.require_cancel_password ?? 'true') !== 'false' ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-4 bg-gray-50 rounded-lg">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-gray-700">
                {t('settingsPage.deleteOrderPasswordTitle', 'Delete Order Password')}
              </p>
              {settings.delete_order_password?.trim() ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-100 text-green-700">
                  <ShieldCheck size={11} />
                  {t('settingsPage.customPasswordSet', 'Custom')}
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-200 text-gray-600">
                  {t('settingsPage.defaultPasswordBadge', 'Default')}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {t(
                'settingsPage.deleteOrderPasswordDesc',
                'Password required to delete orders in Reports and authorize order cancellations'
              )}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<KeyRound size={14} />}
            onClick={handleOpenChangeDeletePasswordModal}
          >
            {t('settingsPage.changePasswordBtn', 'Change Password')}
          </Button>
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-gray-700">
              {t('settingsPage.cashCalculatorTitle', 'Cash Tender Calculator')}
            </p>
            <p className="text-xs text-gray-500">
              {t(
                'settingsPage.cashCalculatorDesc',
                'Show cash received input and change return calculator during checkout'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSetting('enable_cash_calculator')}
            title={
              settings.enable_cash_calculator === 'true'
                ? t('settingsPage.disableCashCalculator', 'Disable Cash Calculator')
                : t('settingsPage.enableCashCalculator', 'Enable Cash Calculator')
            }
          >
            {settings.enable_cash_calculator === 'true' ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>
      </div>

      {WHATSAPP_FEATURE_ENABLED && (
        <>
          {/* WhatsApp Bill */}
          <div className="mt-8 border-t border-gray-200 pt-6">
            <div className="mb-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-1">{t('settings.whatsappTitle')}</h3>
              <p className="text-sm text-gray-500">{t('settings.whatsappDesc')}</p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-700">{t('settings.whatsappEnabled')}</p>
                  <p className="text-xs text-gray-500">{t('settings.whatsappEnabledDesc')}</p>
                </div>
                <button onClick={() => handleToggleSetting('whatsapp_enabled')}>
                  {settings.whatsapp_enabled === 'true' ? (
                    <ToggleRight size={32} className="text-green-600" />
                  ) : (
                    <ToggleLeft size={32} className="text-gray-400" />
                  )}
                </button>
              </div>

              {settings.whatsapp_enabled === 'true' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('settings.chatmitraApiKey')}</label>
                  <input
                    type="password"
                    value={effectiveSettings.chatmitra_api_key ?? ''}
                    onChange={(e) => handleDebouncedSettingChange('chatmitra_api_key', e.target.value)}
                    placeholder={t('settings.chatmitraApiKeyPlaceholder')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
                  />
                  <p className="text-xs text-gray-400 mt-1">{t('settings.chatmitraApiKeyHint')}</p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );

  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [backupMsg, setBackupMsg] = useState('');
  const [backupMsgIsError, setBackupMsgIsError] = useState(false);
  const [cloudBackupLoading, setCloudBackupLoading] = useState(false);
  const [cloudBackupMsg, setCloudBackupMsg] = useState('');
  const [cloudBackupMsgIsError, setCloudBackupMsgIsError] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveMsg, setArchiveMsg] = useState('');
  const [archiveMsgIsError, setArchiveMsgIsError] = useState(false);

  const handleCloudBackup = async () => {
    setCloudBackupLoading(true);
    setCloudBackupMsg('');
    setCloudBackupMsgIsError(false);
    try {
      const result = await ipc<{ folder: string }>(window.electronAPI.backup.cloudBackup());
      await fetchSettings(SETTING_KEYS);
      setCloudBackupMsgIsError(false);
      setCloudBackupMsg(
        t('settingsPage.cloudBackupSuccess', {
          folder: result?.folder ?? '',
          defaultValue: 'Database successfully backed up to cloud folder: {{folder}}',
        }),
      );
    } catch (err: any) {
      setCloudBackupMsgIsError(true);
      setCloudBackupMsg(err?.message ?? t('settingsPage.cloudBackupFailed', 'Cloud backup failed'));
    } finally {
      setCloudBackupLoading(false);
    }
  };

  const handleArchiveOldOrders = async () => {
    setArchiveLoading(true);
    setArchiveMsg('');
    setArchiveMsgIsError(false);
    try {
      const result = await ipc<{
        savedTo: string;
        ordersArchived: number;
        ordersDeleted: number;
      }>(window.electronAPI.backup.archiveOldOrders(730));
      if (result.ordersArchived === 0) {
        setArchiveMsg(
          t(
            'settingsPage.archiveNoOrders',
            'No orders older than 2 years to archive.',
          ),
        );
      } else if (result.ordersDeleted === 0) {
        setArchiveMsg(
          t('settingsPage.archiveSavedOnly', {
            path: result.savedTo,
            count: result.ordersArchived,
            defaultValue: 'Saved {{count}} order(s) to {{path}}. Deletion was cancelled.',
          }),
        );
      } else {
        setArchiveMsg(
          t('settingsPage.archiveDone', {
            path: result.savedTo,
            archived: result.ordersArchived,
            deleted: result.ordersDeleted,
            defaultValue:
              'Archived {{archived}} order(s) to {{path}} and deleted {{deleted}} from the database.',
          }),
        );
      }
    } catch (err: any) {
      if (err?.message !== 'Cancelled') {
        setArchiveMsgIsError(true);
        setArchiveMsg(err?.message ?? t('settingsPage.archiveFailed'));
      }
    } finally {
      setArchiveLoading(false);
    }
  };

  const handleBackup = async () => {
    setBackupLoading(true);
    setBackupMsg('');
    setBackupMsgIsError(false);
    try {
      const result = await ipc<{ savedTo: string }>(window.electronAPI.backup.create());
      await fetchSettings(SETTING_KEYS);
      setBackupMsgIsError(false);
      setBackupMsg(t('settingsPage.backupSavedTo', { path: result.savedTo }));
    } catch (err: any) {
      if (err?.message !== 'Cancelled') {
        setBackupMsgIsError(true);
        setBackupMsg(t('settingsPage.backupError', { message: err?.message ?? t('settingsPage.backupFailed') }));
      }
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRestore = async () => {
    setRestoreLoading(true);
    try {
      await ipc(window.electronAPI.backup.restore());
    } catch (err: any) {
      if (err?.message !== 'Cancelled') {
        setBackupMsgIsError(true);
        setBackupMsg(t('settingsPage.backupError', { message: err?.message ?? t('settingsPage.restoreFailed') }));
      }
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleReset = async () => {
    setResetLoading(true);
    try {
      await ipc(window.electronAPI.backup.reset());
    } catch (err: any) {
      if (err?.message !== 'Cancelled') {
        setBackupMsgIsError(true);
        setBackupMsg(t('settingsPage.backupError', { message: err?.message ?? t('settingsPage.resetFailed') }));
      }
    } finally {
      setResetLoading(false);
    }
  };



  // ── Owner Mobile App & Live Web Dashboard (remote owner view) state ──
  interface CloudStatus {
    configured: boolean;
    connected: boolean;
    email: string | null;
    lastSyncAt: string | null;
    lastError: string | null;
  }
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>({
    configured: false, connected: false, email: null, lastSyncAt: null, lastError: null,
  });
  const [cloudEmail, setCloudEmail] = useState('');
  const [cloudPassword, setCloudPassword] = useState('');
  const [cloudShowPassword, setCloudShowPassword] = useState(false);
  const [cloudCreateMode, setCloudCreateMode] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudMsg, setCloudMsg] = useState('');
  const [cloudMsgIsError, setCloudMsgIsError] = useState(false);
  const [cloudQr, setCloudQr] = useState<string | null>(null);
  const [copiedDashboardUrl, setCopiedDashboardUrl] = useState(false);

  const dashboardWebUrl = 'https://molecule-e2e95.web.app';

  useEffect(() => {
    if (activeSection !== 'cloud') return;
    ipc<CloudStatus>(window.electronAPI.cloud.getStatus())
      .then(setCloudStatus)
      .catch(() => {});
    generateQr(dashboardWebUrl).then(setCloudQr);
  }, [activeSection]);

  const handleCopyDashboardUrl = () => {
    navigator.clipboard.writeText(dashboardWebUrl);
    setCopiedDashboardUrl(true);
    toast.success(t('common.copied', 'Dashboard URL copied to clipboard!'));
    setTimeout(() => setCopiedDashboardUrl(false), 2000);
  };

  // Turn a raw cloud auth error into a clear message.
  const friendlyCloudError = (raw: string): string => {
    const code = (raw.match(/\(auth\/[a-z-]+\)/i)?.[0] ?? '').replace(/[()]/g, '');
    const map: Record<string, string> = {
      'auth/weak-password': t('settingsPage.cloudErrWeakPassword', 'Password must be at least 6 characters.'),
      'auth/email-already-in-use': t('settingsPage.cloudErrEmailInUse', 'An account already exists for this email. Uncheck “Create a new account” and just connect.'),
      'auth/invalid-email': t('settingsPage.cloudErrInvalidEmail', 'Please enter a valid email address.'),
      'auth/invalid-credential': t('settingsPage.cloudErrBadCreds', 'Incorrect email or password.'),
      'auth/wrong-password': t('settingsPage.cloudErrBadCreds', 'Incorrect email or password.'),
      'auth/user-not-found': t('settingsPage.cloudErrNoAccount', 'No account found. Check “Create a new account” for first-time setup.'),
      'auth/network-request-failed': t('settingsPage.cloudErrNetwork', 'Network error. Check your internet connection.'),
      'auth/too-many-requests': t('settingsPage.cloudErrTooMany', 'Too many attempts. Please wait a moment and try again.'),
      'auth/operation-not-allowed': t('settingsPage.cloudErrNotAllowed', 'Email/password sign-in is not enabled for this project.'),
    };
    return map[code] ?? raw ?? t('settingsPage.cloudConnectFailed', 'Connection failed.');
  };

  const handleCloudConnect = async () => {
    if (!cloudEmail.trim() || !cloudPassword) {
      setCloudMsgIsError(true);
      setCloudMsg(t('settingsPage.cloudEmailPasswordRequired', 'Enter an email and password.'));
      return;
    }
    if (cloudPassword.length < 6) {
      setCloudMsgIsError(true);
      setCloudMsg(t('settingsPage.cloudErrWeakPassword', 'Password must be at least 6 characters.'));
      return;
    }
    setCloudLoading(true);
    setCloudMsg('');
    setCloudMsgIsError(false);
    try {
      const status = await ipc<CloudStatus>(
        window.electronAPI.cloud.connect(cloudEmail.trim(), cloudPassword, { create: cloudCreateMode })
      );
      setCloudStatus(status);
      setCloudPassword('');
      setCloudMsgIsError(false);
      setCloudMsg(t('settingsPage.cloudConnected', 'Connected successfully! Your mobile web dashboard is now syncing live.'));
      toast.success(t('settingsPage.cloudConnected', 'Connected! Mobile web dashboard is live.'));
    } catch (err: any) {
      setCloudMsgIsError(true);
      setCloudMsg(friendlyCloudError(err?.message ?? ''));
    } finally {
      setCloudLoading(false);
    }
  };

  const handleCloudDisconnect = async () => {
    if (!(await confirm({
      title: t('settingsPage.cloudDisconnect', 'Disconnect'),
      message: t('settingsPage.cloudDisconnectConfirm', 'Stop syncing to your remote mobile dashboard on this device?'),
      confirmLabel: t('settingsPage.disconnect', 'Disconnect'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    }))) return;
    try {
      await ipc(window.electronAPI.cloud.disconnect());
    } catch { /* ignore */ }
    setCloudStatus({ configured: cloudStatus.configured, connected: false, email: null, lastSyncAt: null, lastError: null });
    setCloudMsg('');
    toast.success(t('settingsPage.cloudDisconnected', 'Disconnected from mobile dashboard sync.'));
  };

  const handleCloudSyncNow = async () => {
    setCloudSyncing(true);
    setCloudMsg('');
    setCloudMsgIsError(false);
    try {
      const status = await ipc<CloudStatus>(window.electronAPI.cloud.syncNow());
      setCloudStatus(status);
      setCloudMsgIsError(false);
      setCloudMsg(t('settingsPage.cloudSyncSuccess', 'Dashboard synced successfully.'));
      toast.success(t('settingsPage.cloudSyncSuccess', 'Live sync updated.'));
    } catch (err: any) {
      setCloudMsgIsError(true);
      setCloudMsg(err?.message ?? t('settingsPage.cloudSyncFailed', 'Sync failed.'));
    } finally {
      setCloudSyncing(false);
    }
  };

  const renderCloud = () => (
    <div className="space-y-6 w-full">
      {/* Top Hero Banner */}
      <div className="w-full bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-7 text-white shadow-xl border border-indigo-900/40 relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute right-1/4 -bottom-20 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Mobile PWA App
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1">
              <Globe size={13} />
              Owner Web Dashboard
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
              <Zap size={13} />
              Instant Live Cloud Sync
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-700/60 text-slate-300 border border-slate-600/40 flex items-center gap-1">
              <ShieldCheck size={13} />
              Zero Sensitive Data Leaks
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2 flex items-center gap-2.5">
            <Smartphone className="text-indigo-400" size={28} />
            {t('settingsPage.mobileAppDashboardTitle', 'Owner Mobile App & Live Web Dashboard')}
          </h2>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-4xl">
            {t(
              'settingsPage.mobileAppDashboardDesc',
              "Molecule comes with a companion Web & Mobile Application (PWA) built specifically for restaurant owners and admins. Open it on your smartphone (iPhone or Android) or any web browser anytime, anywhere to watch today's live sales, active tables, cash drawer, and staff activity without having to be at the counter."
            )}
          </p>
        </div>
      </div>

      {!cloudStatus.configured && (
        <div className="w-full bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-3.5 shadow-sm">
          <AlertCircle size={20} className="text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="text-sm font-semibold text-amber-900">Cloud Sync Not Configured</h4>
            <p className="text-xs text-amber-800 mt-0.5">
              {t('settingsPage.cloudNotConfigured', 'Cloud sync is not configured in this build. Please configure cloud service details and try again.')}
            </p>
          </div>
        </div>
      )}

      {/* Main 2-Column Grid: Account Setup + Direct Mobile Access */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full items-stretch">
        {/* Column 1: Owner Account & Cloud Sync Controls */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${cloudStatus.connected ? 'bg-green-100 text-green-700' : 'bg-indigo-50 text-indigo-600'}`}>
                  <Cloud size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Owner Account & Cloud Sync</h3>
                  <p className="text-xs text-gray-500">
                    {cloudStatus.connected ? 'Live connection active' : 'Owner credentials required for remote sync'}
                  </p>
                </div>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${cloudStatus.connected ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-gray-100 text-gray-600'}`}>
                {cloudStatus.connected ? '● Live Connected' : '○ Not Linked'}
              </span>
            </div>

            {!cloudStatus.connected ? (
              <div className="space-y-4">
                <p className="text-xs text-gray-600 leading-relaxed">
                  Sign in with your Owner Email & Password. Use this same email and password to log in on your phone or web browser.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    {t('settingsPage.cloudEmail', 'Owner Email Address')}
                  </label>
                  <input
                    type="email"
                    value={cloudEmail}
                    onChange={(e) => setCloudEmail(e.target.value)}
                    placeholder="owner@yourrestaurant.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    {t('settingsPage.cloudPassword', 'Password')}
                  </label>
                  <div className="relative">
                    <input
                      type={cloudShowPassword ? 'text' : 'password'}
                      value={cloudPassword}
                      onChange={(e) => setCloudPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setCloudShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {cloudShowPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-gray-700 cursor-pointer select-none bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                  <input
                    type="checkbox"
                    checked={cloudCreateMode}
                    onChange={(e) => setCloudCreateMode(e.target.checked)}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 mt-0.5"
                  />
                  <span>
                    <strong className="font-semibold text-gray-900">Create a new account</strong> (check this if setting up for the first time)
                  </span>
                </label>

                <Button
                  variant="primary"
                  loading={cloudLoading}
                  icon={<Smartphone size={16} />}
                  onClick={handleCloudConnect}
                  className="w-full justify-center py-2.5"
                >
                  {cloudCreateMode
                    ? t('settingsPage.cloudCreateConnect', 'Create Account & Connect Mobile App')
                    : t('settingsPage.cloudConnect', 'Connect Mobile App')}
                </Button>

                {cloudMsg && (
                  <div className={`p-3 rounded-lg text-xs font-medium ${cloudMsgIsError ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'}`}>
                    {cloudMsg}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-green-50/80 border border-green-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-green-800 font-semibold text-sm">
                    <CheckCircle2 size={16} className="text-green-600" />
                    Connected as: <span className="font-mono font-bold text-gray-900">{cloudStatus.email}</span>
                  </div>
                  {cloudStatus.lastSyncAt && (
                    <p className="text-xs text-gray-600 flex items-center gap-1.5">
                      <Clock size={13} className="text-gray-400" />
                      {t('settingsPage.cloudLastSync', { time: formatDateTime(cloudStatus.lastSyncAt), defaultValue: 'Last synced {{time}}' })}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<RefreshCw size={15} />}
                    loading={cloudSyncing}
                    onClick={handleCloudSyncNow}
                    className="flex-1 justify-center"
                  >
                    {t('settingsPage.cloudSyncNow', 'Sync Now')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleCloudDisconnect}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                  >
                    {t('settingsPage.cloudDisconnect', 'Disconnect')}
                  </Button>
                </div>

                {cloudStatus.lastError && (
                  <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
                    {t('settingsPage.cloudLastError', { message: cloudStatus.lastError, defaultValue: 'Last error: {{message}}' })}
                  </p>
                )}

                {cloudMsg && (
                  <p className={`text-xs ${cloudMsgIsError ? 'text-red-500' : 'text-green-600'}`}>
                    {cloudMsg}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="bg-slate-50 dark:bg-gray-800/80 rounded-xl p-3.5 border border-slate-200 dark:border-gray-700 space-y-1 text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed mt-4">
            <p className="font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-1">
              <ShieldCheck size={13} className="text-green-600" />
              Privacy & Isolation Guarantee:
            </p>
            <p>
              {t('settingsPage.cloudSecurityNote', 'Only summary totals, table status, and loss prevention alerts are synced. Customer phone numbers and sensitive data never leave this machine.')}
            </p>
          </div>
        </div>

        {/* Column 2: Mobile Access URL & Quick QR Scanner */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100 dark:border-gray-700">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Smartphone size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Mobile Phone & Browser Access</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Open on iPhone, Android, iPad, or any laptop browser</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Dashboard URL
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex-1 flex items-center bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs font-mono text-gray-800 dark:text-gray-200 select-all overflow-hidden text-ellipsis">
                  <Globe size={14} className="text-indigo-600 dark:text-indigo-400 mr-2 flex-shrink-0" />
                  <span className="truncate">{dashboardWebUrl}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyDashboardUrl}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 flex items-center gap-1.5 transition-colors"
                  >
                    {copiedDashboardUrl ? <Check size={14} className="text-green-600 dark:text-emerald-400" /> : <Copy size={14} />}
                    {copiedDashboardUrl ? 'Copied' : 'Copy URL'}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.open(dashboardWebUrl, '_blank')}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    <ExternalLink size={14} />
                    Open in Browser
                  </button>
                </div>
              </div>
            </div>

            {/* QR Code Box */}
            <div className="bg-indigo-50/70 dark:bg-gray-900/90 border border-indigo-100 dark:border-gray-700 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
              {cloudQr ? (
                <div className="bg-white p-2 rounded-xl border border-indigo-200 dark:border-gray-600 shadow-sm flex-shrink-0">
                  <img src={cloudQr} alt="Scan QR to open mobile dashboard" className="w-28 h-28" />
                </div>
              ) : (
                <div className="w-28 h-28 bg-gray-100 dark:bg-gray-800 rounded-xl flex items-center justify-center text-gray-400 flex-shrink-0">
                  <QrCode size={36} />
                </div>
              )}

              <div className="space-y-2 text-xs text-gray-700 dark:text-gray-300">
                <p className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5 text-sm">
                  <QrCode size={16} className="text-indigo-600 dark:text-indigo-400" />
                  Scan with Phone Camera
                </p>
                <p className="text-gray-600 dark:text-gray-400 text-xs leading-relaxed">
                  Open your mobile camera or scanner app and point it at this QR code to load your dashboard on your smartphone instantly.
                </p>
                <div className="pt-1 flex flex-col gap-1 text-[11px] font-medium text-indigo-900 dark:text-indigo-300">
                  <span className="bg-white dark:bg-gray-800 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-gray-700 text-gray-800 dark:text-gray-200">
                    📱 <b>iPhone (Safari):</b> Tap Share → <b>Add to Home Screen</b>
                  </span>
                  <span className="bg-white dark:bg-gray-800 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-gray-700 text-gray-800 dark:text-gray-200">
                    🤖 <b>Android (Chrome):</b> Tap Menu (⋮) → <b>Install App</b>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-950/40 rounded-xl p-3.5 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
            <span>Progressive Web App: Runs in full screen without needing App Store downloads.</span>
          </div>
        </div>
      </div>

      {/* Comprehensive Usages and Features Breakdown */}
      <div className="space-y-4 pt-2 w-full">
        <div className="border-b border-gray-200 pb-3">
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Sparkles className="text-indigo-600" size={20} />
            {t('settingsPage.mobileAppFeaturesTitle', 'All Capabilities & Usages of the Mobile & Web Dashboard')}
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Everything you can monitor, track, and manage remotely from your smartphone or browser in real time:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
          {/* Feature 1 */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
              <TrendingUp size={18} />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Live Sales & Gross Revenue</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Track today's live revenue, order volume, live Average Order Value (AOV), and customer headcount (ARPU) updated automatically as bills are closed.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center mb-3">
              <Zap size={18} />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Sales Velocity & Target Goals</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              View real-time run rates in ₹/hr and orders/hr, lunch vs dinner split, and dynamic progress towards your daily target goal with end-of-day projections.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center mb-3">
              <Activity size={18} />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Live Tables & Order Activity</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Watch active dining tables, guest dwell times, slow table alerts (&gt;45m), and a live activity feed ticker as items are punched at the counter.
            </p>
          </div>

          {/* Feature 4 */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
              <Banknote size={18} />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Cash Drawer & Day Session</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Supervise opening cash in drawer, total cash sales collected, expected cash in register, and daily register closing status from anywhere.
            </p>
          </div>

          {/* Feature 5 */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="w-9 h-9 rounded-lg bg-red-100 text-red-700 flex items-center justify-center mb-3">
              <ShieldAlert size={18} />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Loss Prevention & Anti-Theft</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Detect leakages with instant alerts on order cancellations, cancelled items, cancellation rates, discounts given, and store health ratings.
            </p>
          </div>

          {/* Feature 6 */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center mb-3">
              <BarChart3 size={18} />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Analytics & Spreadsheet Export</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Analyze multi-period sales (Today, Week, Month, Year, Custom dates), Week-over-Week comparisons, 7-day moving averages, and 1-click Excel/spreadsheet export.
            </p>
          </div>

          {/* Feature 7 */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center mb-3">
              <Flame size={18} />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Top Dishes & Low Stock</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Spot bestsellers, revenue share of hero menu items, peak hourly rush heatmaps, and instant low stock inventory warnings.
            </p>
          </div>

          {/* Feature 8 */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all">
            <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center mb-3">
              <Share2 size={18} />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">WhatsApp Share & Chimes</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              1-click WhatsApp daily summary export directly from your phone, plus real-time audio sound chimes whenever a new sale is completed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderOffers = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-gray-900">{t('settingsPage.offersHeading')}</h3>
          <p className="text-sm text-gray-500 mt-0.5">{t('settingsPage.offersDesc')}</p>
        </div>
        <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => openOfferModal()}>
          {t('settingsPage.addOffer')}
        </Button>
      </div>

      {offers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400 gap-3 border-2 border-dashed border-gray-200 rounded-xl">
          <Tag size={40} strokeWidth={1.5} />
          <p className="text-sm">{t('settingsPage.offersEmpty')}</p>
          <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => openOfferModal()}>
            {t('settingsPage.createFirstOffer')}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {offers.map((offer) => (
            <div
              key={offer.id}
              className={`flex items-center gap-4 p-4 rounded-xl border transition-all
                ${offer.isActive ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-200 opacity-60'}`}
            >
              {/* Icon */}
              <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0
                ${offer.type === 'percentage' ? 'bg-green-100' : 'bg-blue-100'}`}>
                <Tag size={18} className={offer.type === 'percentage' ? 'text-green-600' : 'text-blue-600'} />
              </div>

              {/* Details */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900">{offer.name}</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {offer.type === 'percentage'
                    ? t('settingsPage.offerSummaryPercent', { value: offer.value })
                    : t('settingsPage.offerSummaryFlat', { amount: (offer.value / 100).toFixed(0) })}
                  {t('settingsPage.offerSummaryOnOrdersAbove')}
                  <span className="font-medium text-gray-700">{formatCurrency(offer.minOrderAmount)}</span>
                  {offer.maxDiscount ? (
                    <>
                      {t('settingsPage.offerSummaryMax')}
                      <span className="font-medium text-gray-700">{formatCurrency(offer.maxDiscount)}</span>
                    </>
                  ) : null}
                </p>
              </div>

              {/* Active toggle */}
              <button onClick={() => handleToggleOffer(offer)} className="flex-shrink-0">
                {offer.isActive
                  ? <ToggleRight size={28} className="text-green-600" />
                  : <ToggleLeft size={28} className="text-gray-400" />}
              </button>

              {/* Actions */}
              <button onClick={() => openOfferModal(offer)} className="p-1.5 text-gray-400 hover:text-blue-600 rounded transition-colors flex-shrink-0">
                <Pencil size={16} />
              </button>
              <button onClick={() => handleDeleteOffer(offer.id)} className="p-1.5 text-gray-400 hover:text-red-600 rounded transition-colors flex-shrink-0">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Offer Modal */}
      {offerModal && (
        <Modal
          isOpen
          onClose={() => setOfferModal(null)}
          title={offerModal.mode === 'create' ? t('settingsPage.offerModalAdd') : t('settingsPage.offerModalEdit')}
          size="md"
          footer={
            <>
              <Button variant="secondary" onClick={() => setOfferModal(null)}>{t('common.cancel')}</Button>
              <Button
                variant="primary"
                onClick={handleSaveOffer}
                disabled={!offerForm.name.trim() || !offerForm.value || !offerForm.minOrderAmount}
              >
                {offerModal.mode === 'create' ? t('settingsPage.createOffer') : t('settingsPage.saveChanges')}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.offerName')}</label>
              <input
                type="text"
                value={offerForm.name}
                onChange={(e) => setOfferForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={t('settingsPage.offerNamePh')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:outline-none"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.discountType')}</label>
              <div className="flex gap-3">
                {(['percentage', 'flat'] as const).map((offerType) => (
                  <button
                    key={offerType}
                    onClick={() => setOfferForm((f) => ({ ...f, type: offerType }))}
                    className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-colors
                      ${offerForm.type === offerType ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                  >
                    {offerType === 'percentage' ? t('settingsPage.offerTypePercent') : t('settingsPage.offerTypeFlat')}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {offerForm.type === 'percentage' ? t('settingsPage.discountPercentLabel') : t('settingsPage.discountAmountLabel')}
                </label>
                <input
                  type="number"
                  min="0"
                  max={offerForm.type === 'percentage' ? '100' : undefined}
                  value={offerForm.value}
                  onChange={(e) => setOfferForm((f) => ({ ...f, value: e.target.value }))}
                  placeholder={offerForm.type === 'percentage' ? '10' : '50'}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.minOrderAmount')}</label>
                <input
                  type="number"
                  min="0"
                  value={offerForm.minOrderAmount}
                  onChange={(e) => setOfferForm((f) => ({ ...f, minOrderAmount: e.target.value }))}
                  placeholder="500"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:outline-none"
                />
              </div>
            </div>

            {offerForm.type === 'percentage' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('settingsPage.maxDiscountCap')} <span className="text-gray-400 font-normal">{t('settingsPage.optionalEmDash')}</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={offerForm.maxDiscount}
                  onChange={(e) => setOfferForm((f) => ({ ...f, maxDiscount: e.target.value }))}
                  placeholder={t('settingsPage.maxDiscountPlaceholder')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button onClick={() => setOfferForm((f) => ({ ...f, isActive: !f.isActive }))}>
                {offerForm.isActive
                  ? <ToggleRight size={28} className="text-green-600" />
                  : <ToggleLeft size={28} className="text-gray-400" />}
              </button>
              <span className="text-sm text-gray-700">{t('settingsPage.offerActiveLine')}</span>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );

  const renderBackup = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-1">{t('settingsPage.backupRestore')}</h2>
        <p className="text-sm text-gray-500">{t('settingsPage.backupRestoreDesc')}</p>
      </div>

      <div className="space-y-4">
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">{t('settingsPage.manualBackup')}</h3>
          <p className="text-xs text-gray-500 mb-3">{t('settingsPage.manualBackupDesc')}</p>
          <Button
            variant="primary"
            icon={<Download size={16} />}
            loading={backupLoading}
            onClick={handleBackup}
          >
            {t('settingsPage.backupDatabase')}
          </Button>
          {backupMsg && (
            <p className={`mt-2 text-xs ${backupMsgIsError ? 'text-red-500' : 'text-green-600'}`}>
              {backupMsg}
            </p>
          )}
        </div>

        <div className="bg-white rounded-lg border border-sky-200 p-5">
          <div className="flex items-center gap-2 mb-2">
            <Cloud size={18} className="text-sky-600" />
            <h3 className="text-sm font-semibold text-gray-800">
              {t('settingsPage.cloudBackupTitle', 'Cloud Backup (Supabase)')}
            </h3>
          </div>
          <p className="text-xs text-gray-500 mb-3">
            {t(
              'settingsPage.cloudBackupDesc',
              'Securely backup your database to Supabase cloud storage. Backups are isolated per customer license.',
            )}
          </p>
          <div className="flex items-center gap-4 flex-wrap">
            <Button
              variant="primary"
              icon={<Cloud size={16} />}
              loading={cloudBackupLoading}
              onClick={handleCloudBackup}
            >
              {t('settingsPage.cloudBackupButton', 'Backup to Cloud Now')}
            </Button>
            {settings.last_supabase_backup && (
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <Clock size={13} />
                <span>
                  {t('settingsPage.lastCloudBackup', {
                    defaultValue: 'Last cloud backup: {{time}}',
                    time: formatDateTime(settings.last_supabase_backup),
                  })}
                </span>
              </div>
            )}
          </div>
          {cloudBackupMsg && (
            <p className={`mt-2 text-xs ${cloudBackupMsgIsError ? 'text-red-500' : 'text-green-600'}`}>
              {cloudBackupMsg}
            </p>
          )}
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">{t('settingsPage.restoreSection')}</h3>
          <p className="text-xs text-gray-500 mb-3">{t('settingsPage.restoreSectionDesc')}</p>
          <Button
            variant="danger"
            icon={<Upload size={16} />}
            loading={restoreLoading}
            onClick={handleRestore}
          >
            {t('settingsPage.restoreButton')}
          </Button>
        </div>

        <div className="bg-white rounded-lg border border-amber-200 p-5">
          <h3 className="text-sm font-semibold text-amber-800 mb-3">
            {t('settingsPage.archiveOldOrders', 'Archive & Delete Old Orders')}
          </h3>
          <p className="text-xs text-gray-500 mb-3">
            {t('settingsPage.archiveOldOrdersDesc', 'Export completed orders older than 2 years to a JSON file, then permanently delete them from the database. Frees disk space and keeps reports fast. Active and held orders are never deleted.')}
          </p>
          <Button
            variant="secondary"
            icon={<Download size={16} />}
            loading={archiveLoading}
            onClick={handleArchiveOldOrders}
          >
            {t('settingsPage.archiveOldOrdersButton', 'Archive & Delete')}
          </Button>
          {archiveMsg && (
            <p className={`mt-2 text-xs ${archiveMsgIsError ? 'text-red-500' : 'text-green-600'}`}>
              {archiveMsg}
            </p>
          )}
        </div>

        <div className="bg-white rounded-lg border border-red-200 p-5">
          <h3 className="text-sm font-semibold text-red-700 mb-3">{t('settingsPage.resetDatabase', 'Reset Database')}</h3>
          <p className="text-xs text-gray-500 mb-3">{t('settingsPage.resetDatabaseDesc', 'Delete all data and restart with a fresh database. This cannot be undone.')}</p>
          <Button
            variant="danger"
            icon={<Trash2 size={16} />}
            loading={resetLoading}
            onClick={handleReset}
          >
            {t('settingsPage.resetDatabaseButton', 'Clean Database')}
          </Button>
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-gray-700">{t('settingsPage.autoBackupTitle')}</p>
            <p className="text-xs text-gray-500">{t('settingsPage.autoBackupDesc')}</p>
          </div>
          <button onClick={() => handleToggleSetting('auto_backup')}>
            {settings.auto_backup === 'true' ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>

        {settings.last_backup && (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Clock size={14} />
            <span>{t('settingsPage.lastBackup', { time: formatDateTime(settings.last_backup) })}</span>
          </div>
        )}
      </div>
    </div>
  );

  const renderDaySession = () => {
    const isOpen = !!currentSession && !currentSession.closedAt;

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-1">{t('settingsPage.daySession')}</h2>
          <p className="text-sm text-gray-500">{t('settingsPage.daySessionDesc')}</p>
        </div>

        {/* Current session status */}
        <div className={`rounded-xl border p-5 ${isOpen ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
          <div className="flex items-center gap-3 mb-3">
            {isOpen ? (
              <Unlock size={20} className="text-green-600" />
            ) : (
              <Lock size={20} className="text-gray-500" />
            )}
            <span className={`text-sm font-semibold ${isOpen ? 'text-green-700' : 'text-gray-700'}`}>
              {isOpen ? t('settingsPage.sessionOpen') : t('settingsPage.sessionClosed')}
            </span>
          </div>

          {isOpen && currentSession && (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">{t('settingsPage.openedAt')}</span>
                <span className="font-medium">{formatDateTime(currentSession.openedAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">{t('settingsPage.openingCash')}</span>
                <span className="font-medium">{formatCurrency(currentSession.openingCash)}</span>
              </div>
              {currentSession.expectedCash !== undefined && currentSession.expectedCash !== null && (
                <div className="flex justify-between">
                  <span className="text-gray-600">{t('settingsPage.expectedCash')}</span>
                  <span className="font-medium">{formatCurrency(currentSession.expectedCash)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Open or Close session */}
        {isOpen ? (
          <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700">{t('settingsPage.closeDaySession')}</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.closingCashAmount')}</label>
              <div className="relative w-48">
                <CurrencyIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="number"
                  value={closingCash}
                  onChange={(e) => setClosingCash(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                />
              </div>
            </div>

            {currentSession?.expectedCash !== undefined && currentSession.expectedCash !== null && closingCash && (
              <div className="p-3 bg-gray-50 rounded-lg text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">{t('settingsPage.expected')}</span>
                  <span className="font-medium">{formatCurrency(currentSession.expectedCash)}</span>
                </div>
                <div className="flex justify-between mt-1">
                  <span className="text-gray-600">{t('settingsPage.actual')}</span>
                  <span className="font-medium">{formatCurrency(Math.round(parseFloat(closingCash) * 100))}</span>
                </div>
                <div className="flex justify-between mt-1 pt-1 border-t border-gray-200">
                  <span className="font-medium">{t('settingsPage.difference')}</span>
                  <span className={`font-bold ${
                    Math.round(parseFloat(closingCash) * 100) - currentSession.expectedCash >= 0
                      ? 'text-green-600'
                      : 'text-red-600'
                  }`}>
                    {formatCurrency(Math.round(parseFloat(closingCash) * 100) - currentSession.expectedCash)}
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.notesOptional')}</label>
              <textarea
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none resize-none"
                rows={2}
                placeholder={t('settingsPage.closingNotesPh')}
              />
            </div>

            <Button variant="danger" icon={<Lock size={16} />} onClick={handleCloseSession}>
              {t('settingsPage.closeDaySessionBtn')}
            </Button>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-gray-700">{t('settingsPage.openDaySessionSection')}</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.openingCashAmount')}</label>
              <div className="relative w-48">
                <CurrencyIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="number"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('settingsPage.notesOptional')}</label>
              <textarea
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none resize-none"
                rows={2}
                placeholder={t('settingsPage.openingNotesPh')}
              />
            </div>
            <Button variant="success" icon={<Unlock size={16} />} onClick={handleOpenSession}>
              {t('settingsPage.openDaySessionBtn')}
            </Button>
          </div>
        )}
      </div>
    );
  };

  const renderLicense = () => {
    const status = licenseStatus;

    const stateMeta = {
      active:         { icon: <ShieldCheck size={40} className="text-green-500" />, color: 'text-green-600', labelKey: 'licStateActive' as const },
      expiring_soon:  { icon: <ShieldAlert size={40} className="text-amber-500" />, color: 'text-amber-600', labelKey: 'licStateExpiringSoon' as const },
      expired_grace:  { icon: <ShieldAlert size={40} className="text-orange-500" />, color: 'text-orange-600', labelKey: 'licStateExpiredGrace' as const },
      expired_hard:   { icon: <ShieldX size={40} className="text-red-500" />,    color: 'text-red-600',   labelKey: 'licStateExpired' as const },
      invalid:        { icon: <ShieldX size={40} className="text-red-500" />,    color: 'text-red-600',   labelKey: 'licStateInvalid' as const },
      unlicensed:     { icon: <ShieldX size={40} className="text-gray-400" />,   color: 'text-gray-500',  labelKey: 'licStateUnlicensed' as const },
    };

    const state = status?.state ?? 'unlicensed';
    const meta = stateMeta[state as keyof typeof stateMeta] ?? stateMeta.unlicensed;

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-1">{t('settingsPage.license')}</h2>
          <p className="text-sm text-gray-500">{t('settingsPage.licenseDesc')}</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex items-start gap-5">
            <div className="flex-shrink-0">{meta.icon}</div>
            <div className="flex-1 min-w-0">
              <p className={`text-base font-semibold ${meta.color}`}>{t(`settingsPage.${meta.labelKey}`)}</p>

              {!!status?.tier && (
                <p className="text-sm text-gray-600 mt-1">
                  {t('settingsPage.licPlan')}{' '}
                  <span className="font-medium">{t('settingsPage.licPlanMonth', { count: status.tier })}</span>
                </p>
              )}

              {status?.expiryDate && (
                <p className="text-sm text-gray-600 mt-0.5">
                  {t('settingsPage.licExpiry')}{' '}
                  <span className="font-medium">
                    {new Date(status.expiryDate).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'long', year: 'numeric',
                    })}
                  </span>
                </p>
              )}

              {state === 'active' && status?.daysRemaining !== undefined && (
                <p className="text-sm text-gray-500 mt-0.5">
                  {t('settingsPage.licDaysLeft', { count: status.daysRemaining })}
                </p>
              )}

              {state === 'expiring_soon' && status?.daysRemaining !== undefined && (
                <p className="text-sm text-amber-600 mt-1 font-medium">
                  {t('settingsPage.licRenewSoon', { count: status.daysRemaining })}
                </p>
              )}

              {state === 'expired_grace' && status?.daysRemaining !== undefined && (
                <p className="text-sm text-orange-600 mt-1 font-medium">
                  {t('settingsPage.licGraceWarn', { count: status.daysRemaining })}
                </p>
              )}

              {(state === 'expired_hard' || state === 'invalid' || state === 'unlicensed') && (
                <p className="text-sm text-red-500 mt-1">{t('settingsPage.licContactVendor')}</p>
              )}
            </div>
          </div>

          {orderCount > 0 && (
            <div className="mt-6 pt-5 border-t border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-800">{t('settingsPage.exportOrdersTitle', { defaultValue: 'Export Order Records' })}</p>
                <p className="text-xs text-gray-500 mt-0.5">{t('settingsPage.exportOrdersDesc', { defaultValue: 'Download all historical sales and order data to an Excel-compatible CSV file.' })}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={downloadingOrders ? <Loader2 size={14} className="animate-spin" /> : <FileSpreadsheet size={14} className="text-emerald-600" />}
                disabled={downloadingOrders}
                onClick={handleDownloadOrders}
              >
                {downloadingOrders ? t('activate.exportingOrders', { defaultValue: 'Exporting Orders…' }) : t('activate.downloadAllOrders', { defaultValue: 'Download All Orders (Excel)' })}
              </Button>
            </div>
          )}
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs text-gray-400 space-y-1">
          <p>{t('settingsPage.licRenewHelp1')}</p>
          <p>{t('settingsPage.licRenewHelp2')}</p>
        </div>
      </div>
    );
  };

  const [waStatus, setWaStatus] = useState<string>('disconnected');
  const [waQrCode, setWaQrCode] = useState<string>('');
  const [waConnecting, setWaConnecting] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!waQrCode || !qrCanvasRef.current) return;
    import('qrcode').then((QRCode) => {
      const toCanvas = QRCode.toCanvas || QRCode.default?.toCanvas;
      if (toCanvas && qrCanvasRef.current) {
        toCanvas(qrCanvasRef.current, waQrCode, { width: 256, margin: 2 }, (err: any) => {
          if (err) console.error('QR render failed:', err);
        });
      }
    }).catch((err) => {
      console.error('Failed to load qrcode module:', err);
    });
  }, [waQrCode]);

  useEffect(() => {
    if (!WHATSAPP_FEATURE_ENABLED || (activeSection as string) !== 'whatsapp') return;
    ipc<any>(window.electronAPI.whatsapp.getStatus()).then((res: any) => {
      const s = typeof res === 'string' ? res : (res?.data ?? 'disconnected');
      setWaStatus(s);
    }).catch(() => {});
    ipc<any>(window.electronAPI.whatsapp.getLastQr()).then((res: any) => {
      const qr = typeof res === 'string' ? res : (res?.data ?? '');
      if (qr) setWaQrCode(qr);
    }).catch(() => {});

    const onStatusChange = (newStatus: string) => {
      setWaStatus(newStatus);
      if (newStatus === 'connected') setWaConnecting(false);
      if (newStatus === 'disconnected') setWaConnecting(false);
    };
    const onQrCode = (qrDataUri: string) => {
      setWaQrCode(qrDataUri);
    };
    const statusSub = window.electronAPI.on('whatsapp:event:statusChange', onStatusChange);
    const qrSub = window.electronAPI.on('whatsapp:event:qr', onQrCode);
    return () => {
      window.electronAPI.removeListener('whatsapp:event:statusChange', statusSub);
      window.electronAPI.removeListener('whatsapp:event:qr', qrSub);
    };
  }, [activeSection]);

  const DEFAULT_COIN_SLABS = [
    { minAmount: 500, coins: 5 },
    { minAmount: 1000, coins: 15 },
    { minAmount: 2000, coins: 35 },
    { minAmount: 3000, coins: 60 },
  ];

  const parseCoinSlabs = (): { minAmount: number; coins: number }[] => {
    try {
      const raw = settings.coin_slabs;
      if (!raw) return DEFAULT_COIN_SLABS;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      return DEFAULT_COIN_SLABS;
    } catch {
      return DEFAULT_COIN_SLABS;
    }
  };

  const renderCoins = () => {
    const isEnabled = settings.coins_enabled === 'true';
    const slabs = parseCoinSlabs();

    const handleToggleCoins = async () => {
      const newVal = isEnabled ? 'false' : 'true';
      await setSetting('coins_enabled', newVal);
      if (newVal === 'true' && !settings.coin_slabs) {
        await setSetting('coin_slabs', JSON.stringify(DEFAULT_COIN_SLABS));
      }
    };

    const handleSlabChange = async (index: number, field: 'minAmount' | 'coins', value: string) => {
      const num = parseInt(value, 10);
      if (isNaN(num) || num < 0) return;
      const updated = [...slabs];
      updated[index] = { ...updated[index], [field]: num };
      await setSetting('coin_slabs', JSON.stringify(updated));
    };

    const handleAddSlab = async () => {
      const lastMin = slabs.length > 0 ? slabs[slabs.length - 1].minAmount : 0;
      const updated = [...slabs, { minAmount: lastMin + 1000, coins: 10 }];
      await setSetting('coin_slabs', JSON.stringify(updated));
    };

    const handleRemoveSlab = async (index: number) => {
      const updated = slabs.filter((_, i) => i !== index);
      await setSetting('coin_slabs', JSON.stringify(updated));
    };

    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">{t('settings.coinRewardsTitle')}</h3>
          <p className="text-sm text-gray-500 mt-1">
            {t('settings.coinRewardsDesc', { currency: currencySymbolForLanguage(i18n.language) })}
          </p>
        </div>

        <div className="flex items-center justify-between bg-white border border-gray-200 rounded-xl p-4">
          <div>
            <p className="font-medium text-gray-700">{t('settings.enableCoinRewards')}</p>
            <p className="text-sm text-gray-400">{t('settings.enableCoinRewardsDesc')}</p>
          </div>
          <button type="button" onClick={handleToggleCoins}>
            {isEnabled ? <ToggleRight size={32} className="text-green-500" /> : <ToggleLeft size={32} className="text-gray-400" />}
          </button>
        </div>

        {isEnabled && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-700">{t('settings.coinSlabs')}</p>
                <p className="text-xs text-gray-400">{t('settings.coinSlabsDesc')}</p>
              </div>
              <button
                type="button"
                onClick={handleAddSlab}
                className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                <Plus size={14} /> {t('settings.addSlab')}
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-[1fr_1fr_40px] gap-3 text-xs font-medium text-gray-500 px-1">
                <span>{t('settings.minBillAmount', { currency: currencySymbolForLanguage(i18n.language) })}</span>
                <span>{t('settings.coinsEarned')}</span>
                <span />
              </div>
              {slabs.map((slab, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_1fr_40px] gap-3 items-center">
                  <input
                    type="number"
                    min="0"
                    value={slab.minAmount}
                    onChange={(e) => handleSlabChange(idx, 'minAmount', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    value={slab.coins}
                    onChange={(e) => handleSlabChange(idx, 'coins', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-300 focus:border-blue-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSlab(idx)}
                    className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            {slabs.length > 0 && (
              <div className="pt-3 border-t border-gray-100">
                <p className="text-xs text-gray-500">
                  {(() => {
                    const testAmount = slabs.length > 1 ? slabs[1].minAmount + 200 : 600;
                    let earned = 0;
                    for (const s of slabs) {
                      if (testAmount >= s.minAmount) earned = s.coins;
                    }
                    return t('settings.coinSlabHint', {
                      currency: currencySymbolForLanguage(i18n.language),
                      amount: testAmount,
                      coins: earned,
                    });
                  })()}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderReferAndEarn = () => {
    const restaurantName = restaurant?.name || 'our restaurant';
    const shareMessage = `Hey! I'm using Molecule POS for restaurant billing, KOTs, and table management. Highly recommend it! Check it out at https://moleculepos.com or contact Molecule team. Mention my restaurant "${restaurantName}" when you sign up to get an exclusive setup offer!`;

    const handleCopyMessage = () => {
      navigator.clipboard.writeText(shareMessage);
      toast.success(t('settings.copied', 'Referral message copied to clipboard!'));
    };

    const handleShareWhatsApp = () => {
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareMessage)}`;
      window.open(url, '_blank');
    };

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-1">{t('settings.referAndEarn', 'Refer & Earn')}</h2>
          <p className="text-sm text-gray-500">
            Invite fellow restaurant or café owners to Molecule POS and get rewarded with free subscription extensions.
          </p>
        </div>

        {/* Hero Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 text-white p-6 shadow-md">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-semibold tracking-wide">
                <Sparkles size={14} className="text-amber-300" />
                <span>EXCLUSIVE REFERRAL REWARD</span>
              </div>
              <h3 className="text-2xl font-bold tracking-tight text-white">
                Get 3 Months Free POS Subscription
              </h3>
              <p className="text-sm text-blue-100 leading-relaxed">
                For every restaurant, café, bakery, or bar you refer that successfully signs up or activates Molecule POS, you will receive <strong className="text-white font-semibold">3 Months of Free Subscription</strong> added straight to your active plan.
              </p>
            </div>
            <div className="flex-shrink-0 flex items-center justify-center bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20 w-20 h-20 shadow-inner">
              <Gift size={40} className="text-amber-300 animate-bounce" />
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/15 flex flex-wrap items-center gap-4 text-xs text-blue-100">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-emerald-300" />
              <span>3 Months Free per Successful Referral</span>
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-emerald-300" />
              <span>Unlimited Referrals (e.g. 4 Referrals = 1 Year Free)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-emerald-300" />
              <span>Instant License Extension</span>
            </span>
          </div>
        </div>

        {/* How It Works Steps */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            How It Works
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-sm">
                1
              </div>
              <h4 className="font-semibold text-gray-800 text-sm">Share with a Friend</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                Recommend Molecule POS to fellow food business owners, restaurants, cloud kitchens, or cafés.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm">
                2
              </div>
              <h4 className="font-semibold text-gray-800 text-sm">They Subscribe</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                When they purchase or activate their plan, they simply mention your restaurant name (<span className="font-medium text-gray-700">{restaurantName}</span>).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center text-sm">
                3
              </div>
              <h4 className="font-semibold text-gray-800 text-sm">Get 3 Months Free</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                Upon successful onboarding, 3 months are credited directly to your Molecule POS license at zero cost!
              </p>
            </div>
          </div>
        </div>

        {/* Share Referral Message */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">Your Referral Message</h3>
            <span className="text-xs text-gray-500">Ready to share</span>
          </div>
          <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-lg text-xs sm:text-sm text-gray-700 font-mono leading-relaxed whitespace-pre-wrap select-all">
            {shareMessage}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              variant="secondary"
              icon={<Copy size={16} />}
              onClick={handleCopyMessage}
            >
              {t('settings.copy', 'Copy Message')}
            </Button>
            <Button
              variant="primary"
              icon={<MessageCircle size={16} />}
              onClick={handleShareWhatsApp}
            >
              Share via WhatsApp
            </Button>
          </div>
        </div>

        {/* Referral Details & Support */}
        <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-5 flex items-start gap-4">
          <div className="p-2 bg-blue-100 text-blue-700 rounded-lg flex-shrink-0">
            <Share2 size={20} />
          </div>
          <div className="text-xs text-blue-900 space-y-1">
            <p className="font-semibold text-sm text-blue-950">Have a direct referral or question?</p>
            <p className="text-blue-800/90 leading-relaxed">
              If you have a restaurant or café owner ready to onboard, contact your Molecule representative or email <span className="font-medium underline">contact@moleculepos.com</span> to fast-track their setup and apply your 3-month reward immediately.
            </p>
          </div>
        </div>
      </div>
    );
  };

  const renderActiveSection = () => {
    switch (activeSection) {
      case 'restaurant': return renderRestaurantProfile();
      case 'tax': return renderTaxConfig();
      case 'printer': return renderPrinterSetup();
      case 'billing': return renderBillingSettings();
      case 'offers': return renderOffers();
      case 'backup': return renderBackup();
      case 'cloud': return renderCloud();
      case 'day_session': return renderDaySession();
      case 'license': return renderLicense();
      case 'refer_and_earn': return renderReferAndEarn();
      case 'appearance': return renderAppearance();
      case 'language': return renderLanguage();
      case 'coins': return renderCoins();
      case 'kitchen_network': return renderKitchenNetwork();
      case 'waiter_network': return renderWaiterNetwork();
      case 'qr_menu_settings': return renderQrMenuSettings();
      case 'system_update': return renderSystemUpdate();
      default: return null;
    }
  };

  const renderRoleNetwork = (
    role: 'kitchen' | 'waiter',
    titleKey: string,
    titleFallback: string,
    descKey: string,
    descFallback: string,
    enableLabelKey: string,
    enableLabelFallback: string,
    qr: string | null,
    showPortField: boolean,
  ) => {
    const info = netInfo;
    const roleInfo = info ? info[role] : { enabled: false, token: '', url: null };
    const enabled = roleInfo.enabled;
    const running = info?.running ?? false;

    const api = role === 'kitchen' ? window.electronAPI.kitchenNetwork : window.electronAPI.waiterNetwork;

    const handleToggle = async () => {
      if (netBusy) return;
      setNetBusy(true);
      try {
        await ipc(api.setEnabled(!enabled));
        await refreshNetInfo();
        toast.success(
          enabled
            ? t('settings.networkDisabled', 'Network access disabled')
            : t('settings.networkEnabled', 'Network access enabled'),
        );
      } catch (err: any) {
        toast.error(err?.message ?? t('settingsPage.networkToggleFailed'));
      } finally {
        setNetBusy(false);
      }
    };

    const handleSavePort = async () => {
      const port = parseInt(kitchenNetPortInput, 10);
      if (!Number.isFinite(port) || port < 1 || port > 65535) {
        toast.error(t('settings.kitchenNetworkInvalidPort', 'Port must be between 1 and 65535'));
        return;
      }
      if (port === info?.port) return;
      setNetBusy(true);
      try {
        await ipc(window.electronAPI.kitchenNetwork.setPort(port));
        await refreshNetInfo();
        toast.success(t('settings.kitchenNetworkPortUpdated', 'Port updated'));
      } catch (err: any) {
        toast.error(err?.message ?? t('settingsPage.portUpdateFailed'));
      } finally {
        setNetBusy(false);
      }
    };

    const handleCopyUrl = () => {
      if (!roleInfo.url) return;
      navigator.clipboard.writeText(roleInfo.url).then(
        () => toast.success(t('settings.copied', 'Copied')),
        () => toast.error(t('settingsPage.copyFailed')),
      );
    };

    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">{t(titleKey, titleFallback)}</h3>
          <p className="text-sm text-gray-500">{t(descKey, descFallback)}</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">{t(enableLabelKey, enableLabelFallback)}</p>
              <p className="text-xs text-gray-500 mt-1">
                {running
                  ? t('settings.kitchenNetworkRunning', 'Server is running.')
                  : t('settings.kitchenNetworkStopped', 'Server is stopped.')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggle}
              disabled={netBusy}
              className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg hover:bg-gray-50 disabled:opacity-50"
            >
              {enabled ? (
                <ToggleRight size={28} className="text-green-600" />
              ) : (
                <ToggleLeft size={28} className="text-gray-400" />
              )}
            </button>
          </div>
        </div>

        {enabled && (
          <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-4">
            {showPortField && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('settings.kitchenNetworkPort', 'Port')}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={kitchenNetPortInput}
                    onChange={(e) => setKitchenNetPortInput(e.target.value)}
                    className="w-32 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                  <Button variant="secondary" size="sm" onClick={handleSavePort} loading={netBusy} disabled={kitchenNetPortInput === String(info?.port ?? '')}>
                    {t('common.save', 'Save')}
                  </Button>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t('settings.kitchenNetworkPortHint', 'Default 3030. Make sure the port is open in your firewall.')}
                </p>
              </div>
            )}

            {!showPortField && (
              <p className="text-xs text-gray-500">
                {t('settings.networkSharedPort', 'Uses the same port as the Kitchen Network. Configure the port from Kitchen Network settings.')}
              </p>
            )}

            {roleInfo.url ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {role === 'kitchen'
                    ? t('settings.kitchenNetworkUrl', 'Open this URL on the kitchen tablet')
                    : t('settings.waiterNetworkUrl', 'Open this URL on the waiter tablet')}
                </label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-mono break-all">{roleInfo.url}</code>
                  <Button variant="secondary" size="sm" icon={<Copy size={14} />} onClick={handleCopyUrl}>
                    {t('settings.copy', 'Copy')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg p-3">
                {t('settings.kitchenNetworkNoLan', 'Could not detect a LAN IP address. Make sure this PC is connected to your local network (WiFi or Ethernet).')}
              </div>
            )}

            {qr && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('settings.kitchenNetworkQrLabel', 'Or scan this QR code with the tablet')}</label>
                <div className="inline-block p-2 bg-white border border-gray-200 rounded-lg">
                  <img src={qr} alt={t('settingsPage.urlQrAlt')} width={200} height={200} />
                </div>
              </div>
            )}

            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
              {t('settings.networkNoAuthWarning', 'No password is required to open this URL. Anyone on your local network can use it. Make sure your staff WiFi is separate from any guest network.')}
            </p>
          </div>
        )}
      </div>
    );
  };

  const renderKitchenNetwork = () =>
    renderRoleNetwork(
      'kitchen',
      'settings.kitchenNetworkTitle', 'Kitchen Network Access',
      'settings.kitchenNetworkDesc', 'Allow tablets or other devices on your local network to open the Kitchen Display in a browser. Useful when your kitchen is on a different machine than the billing PC.',
      'settings.kitchenNetworkEnableLabel', 'Enable kitchen network access',
      kitchenQr,
      true,
    );

  const renderWaiterNetwork = () =>
    renderRoleNetwork(
      'waiter',
      'settings.waiterNetworkTitle', 'Waiter Network Access',
      'settings.waiterNetworkDesc', 'Allow waiters to take orders from a tablet or phone on your local network. Orders sent from the tablet appear instantly in the billing screen, and KOTs are auto-printed in the kitchen.',
      'settings.waiterNetworkEnableLabel', 'Enable waiter network access',
      waiterQr,
      false,
    );

  const renderQrMenuSettings = () => {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">
            {t('settings.qrMenuTitle', 'Customer QR Menu & Table Stands')}
          </h3>
          <p className="text-sm text-gray-500">
            {t('settings.qrMenuDesc', 'Allow customers to scan physical table QR stands with their smartphone to view a beautiful digital menu.')}
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <QrCode size={22} />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 text-sm">QR Menu Studio</h4>
                <p className="text-xs text-gray-500">Print Table Stands, Tent Cards, and Download Beautiful Menu Images</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/qr-menu')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-sm transition"
            >
              <span>Open QR Menu Studio</span>
              <ExternalLink size={14} />
            </button>
          </div>

          <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-600 leading-relaxed space-y-2">
            <p>
              Molecule includes a full-featured QR Menu generator that lets you:
            </p>
            <ul className="list-disc list-inside space-y-1 text-gray-600">
              <li>Print beautiful physical table tent cards, acrylic stands & stickers for all your tables.</li>
              <li>Download a high-resolution, full-menu image or flyer (A4 300 DPI) for printing or social media.</li>
              <li>Provide instant guest Wi-Fi details printed right onto each table stand.</li>
              <li>Let dining customers view live dishes, prices, and save digital menu cards to their phones.</li>
            </ul>
          </div>
        </div>
      </div>
    );
  };

  const renderSystemUpdate = () => {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">
            {t('settings.systemUpdateTitle', 'System Update')}
          </h3>
          <p className="text-sm text-gray-500">
            {t('settings.systemUpdateDesc', 'Check and install updates to keep the system up to date.')}
          </p>
        </div>

        {/* Current Version Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
              <RefreshCw size={24} className={updateState === 'checking' ? 'animate-spin' : ''} />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">{t('settings.currentVersion', 'Current Version')}</p>
              <p className="text-xs text-gray-500 font-mono mt-0.5">v{appVersion || '...'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => openWhatsNew()}
              icon={<Rocket size={16} className="text-indigo-600" />}
            >
              {t('whatsNew.button', "What's New")}
            </Button>
            <Button
              variant="secondary"
              onClick={handleCheckForUpdates}
              disabled={updateState === 'checking' || updateState === 'downloading' || updateState === 'ready'}
              loading={updateState === 'checking'}
              icon={<RefreshCw size={16} />}
            >
              {updateState === 'checking'
                ? t('settings.checkingUpdates', 'Checking...')
                : t('settings.checkUpdates', 'Check for Updates')}
            </Button>
          </div>
        </div>

        {/* Update Status Details */}
        {updateState !== 'idle' && (
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-gray-700">Update Status</h3>
            
            {updateState === 'checking' && (
              <div className="flex items-center gap-3 text-sm text-gray-600">
                <Loader2 size={18} className="animate-spin text-blue-500" />
                <span>{t('settings.checkingUpdates', 'Checking for updates...')}</span>
              </div>
            )}

            {updateState === 'no-update' && (
              <div className="flex items-center gap-3 text-sm text-green-600">
                <div className="w-6 h-6 rounded-full bg-green-50 flex items-center justify-center text-green-600 flex-shrink-0">
                  <Check size={14} />
                </div>
                <span>{t('settings.upToDate', 'Your system is up to date.')}</span>
              </div>
            )}

            {updateState === 'available' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-amber-50 border border-amber-100 rounded-xl">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-amber-900">
                    {t('settings.updateAvailable', 'Update available: {{version}}', { version: updateVersion })}
                  </p>
                  <p className="text-xs text-amber-700">
                    {t('settings.updateManualDownloadPrompt', 'A new software version is available. Click below to start the download.')}
                  </p>
                </div>
                <Button
                  variant="primary"
                  onClick={async () => {
                    setUpdateState('downloading');
                    setDownloadProgress(0);
                    try {
                      await window.electronAPI.updater.downloadUpdate();
                    } catch (err: any) {
                      setUpdateState('error');
                      setUpdateError(err.message || 'Failed to download update');
                    }
                  }}
                  icon={<Download size={16} />}
                >
                  {t('settings.downloadUpdate', 'Download Update')}
                </Button>
              </div>
            )}

            {updateState === 'downloading' && (
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">
                    {t('settings.updateDownloading', 'Downloading update... {{progress}}%', { progress: downloadProgress })}
                  </span>
                  <span className="font-semibold text-blue-600">{downloadProgress}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {updateState === 'ready' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-blue-50 border border-blue-100 rounded-xl">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-blue-900">
                    {t('settings.updateReady', 'Update ready: {{version}}', { version: updateVersion })}
                  </p>
                  <p className="text-xs text-blue-700">
                    {t('settings.updateReadyDesc', 'Restart the application to apply the update.')}
                  </p>
                </div>
                <Button
                  variant="primary"
                  onClick={() => window.electronAPI.updater.installNow()}
                  icon={<Download size={16} />}
                >
                  {t('settings.restartAndUpdate', 'Restart & Update')}
                </Button>
              </div>
            )}

            {updateState === 'error' && (
              <div className="flex items-start gap-3 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl p-4">
                <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Update check failed</p>
                  <p className="text-xs text-red-500 mt-1">{updateError}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Automatic Updates Toggle Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex items-center justify-between">
          <div className="space-y-0.5 max-w-xl">
            <p className="text-sm font-semibold text-gray-900">
              {t('settings.autoUpdateTitle', 'Automatic Updates')}
            </p>
            <p className="text-xs text-gray-500">
              {t(
                'settings.autoUpdateDesc',
                'Automatically check and prepare stable releases on startup. Turn off to keep this POS terminal locked to its current installed version.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleAutoUpdate}
            className="flex-shrink-0 transition-opacity hover:opacity-80 cursor-pointer"
            aria-label={autoUpdateEnabled ? 'Disable automatic updates' : 'Enable automatic updates'}
          >
            {autoUpdateEnabled ? (
              <ToggleRight size={32} className="text-blue-600" />
            ) : (
              <ToggleLeft size={32} className="text-gray-400" />
            )}
          </button>
        </div>

        {/* Rollback to Previous Version Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 flex-shrink-0 mt-0.5">
                <RotateCcw size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                  <span>{t('settings.rollbackTitle', 'Rollback to Previous Version')}</span>
                  <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {t('settings.safeRollbackBadge', 'Zero Data Loss')}
                  </span>
                </h3>
                <p className="text-xs text-gray-500 max-w-2xl">
                  {t(
                    'settings.rollbackDesc',
                    'If you experience any compatibility or operational issues with the current release, you can revert to an earlier stable version. All your business records, orders, menus, and license activations remain completely intact.'
                  )}
                </p>
              </div>
            </div>
          </div>

          {(() => {
            const olderReleases = pastReleases
              .filter((r) => r.version !== appVersion && r.asset)
              .slice(0, 3);

            if (loadingReleases) {
              return (
                <div className="flex items-center gap-3 text-xs text-gray-500 py-3 px-4 bg-gray-50 rounded-lg border border-gray-100">
                  <Loader2 size={16} className="animate-spin text-amber-500" />
                  <span>{t('settings.loadingReleases', 'Fetching available releases from update archive...')}</span>
                </div>
              );
            }

            if (olderReleases.length === 0) {
              return (
                <div className="text-xs text-gray-500 py-3 px-4 bg-gray-50 rounded-lg border border-gray-100 flex items-center justify-between">
                  <span>{t('settings.noPastReleases', 'No earlier release packages found.')}</span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setLoadingReleases(true);
                      window.electronAPI.updater.getPastReleases?.()
                        .then((res: any) => {
                          const list = res?.success && Array.isArray(res.data) ? res.data : [];
                          setPastReleases(list);
                        })
                        .finally(() => setLoadingReleases(false));
                    }}
                  >
                    {t('common.retry', 'Retry')}
                  </Button>
                </div>
              );
            }

            return (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-700">
                    {t('settings.choosePreviousVersion', 'Choose a Previous Version to Restore:')}
                  </span>
                  <span className="text-gray-400 font-mono text-[11px]">
                    {t('settings.currentlyRunning', 'Current:')} <strong className="text-gray-700">v{appVersion || '...'}</strong>
                  </span>
                </div>

                {/* Last 3 Release Chips */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {olderReleases.map((r, index) => {
                    const isSelected = selectedRollbackVersion === r.version;
                    const dateStr = r.publishedAt
                      ? new Date(r.publishedAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '';
                    const sizeMb = r.asset?.size
                      ? `${(r.asset.size / (1024 * 1024)).toFixed(0)} MB`
                      : '';

                    return (
                      <button
                        key={r.version}
                        type="button"
                        onClick={() => setSelectedRollbackVersion(r.version)}
                        className={`flex flex-col text-left p-3 rounded-xl border transition-all cursor-pointer relative ${
                          isSelected
                            ? 'border-amber-500 bg-amber-50/80 shadow-xs ring-2 ring-amber-500/20'
                            : 'border-gray-200 bg-gray-50/60 hover:bg-gray-100/80 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full mb-1">
                          <span className="font-mono font-bold text-sm text-gray-900">
                            v{r.version}
                          </span>
                          {index === 0 && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
                              {t('settings.previousStable', 'Previous Stable')}
                            </span>
                          )}
                          {isSelected && index !== 0 && (
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-gray-500 mt-1">
                          <span>{dateStr || 'Stable'}</span>
                          {sizeMb && <span className="font-mono text-gray-400">{sizeMb}</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Version Summary & Rollback Button */}
                {selectedRollbackVersion && (
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-gray-100">
                    <div className="text-xs text-gray-600">
                      <span>{t('settings.readyToRestore', 'Ready to restore')}: </span>
                      <span className="font-semibold text-gray-900 font-mono">v{selectedRollbackVersion}</span>
                      <span className="text-gray-400 text-[11px] ml-1.5">
                        ({pastReleases.find((r) => r.version === selectedRollbackVersion)?.asset?.name})
                      </span>
                    </div>

                    <Button
                      variant="warning"
                      onClick={() => setShowRollbackModal(true)}
                      disabled={!selectedRollbackVersion || isRollingBack}
                      icon={<RotateCcw size={15} />}
                    >
                      {t('settings.rollbackButton', 'Rollback to v{{version}}', { version: selectedRollbackVersion })}
                    </Button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Rollback Confirmation Modal */}
        {showRollbackModal && (
          <Modal
            isOpen
            onClose={() => !isRollingBack && setShowRollbackModal(false)}
            title={t('settings.confirmRollbackTitle', 'Confirm Version Rollback')}
            size="md"
            footer={
              <>
                <Button
                  variant="secondary"
                  onClick={() => setShowRollbackModal(false)}
                  disabled={isRollingBack}
                >
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button
                  variant="warning"
                  onClick={handleStartRollback}
                  disabled={isRollingBack}
                  loading={isRollingBack}
                  icon={<RotateCcw size={15} />}
                >
                  {isRollingBack
                    ? t('settings.rollingBack', 'Downloading & Installing...')
                    : t('settings.confirmRollbackBtn', 'Yes, Rollback to v{{version}}', {
                        version: selectedRollbackVersion,
                      })}
                </Button>
              </>
            }
          >
            <div className="space-y-4 py-1">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2">
                <p className="font-semibold text-sm text-amber-950 flex items-center gap-1.5">
                  <AlertCircle size={16} className="text-amber-600 flex-shrink-0" />
                  <span>
                    {t('settings.rollbackNoticeTitle', 'Reverting to v{{version}}', {
                      version: selectedRollbackVersion,
                    })}
                  </span>
                </p>
                <ul className="list-disc list-inside space-y-1 text-amber-800 ml-1">
                  <li>
                    {t(
                      'settings.rollbackNoticeDb',
                      'Your local database (%APPDATA%\\molecule), orders, items, and settings are 100% preserved.'
                    )}
                  </li>
                  <li>
                    {t(
                      'settings.rollbackNoticeAutoUpdate',
                      'Automatic updates will be temporarily paused on this device to keep it on v{{version}}.',
                      { version: selectedRollbackVersion }
                    )}
                  </li>
                  <li>
                    {t(
                      'settings.rollbackNoticeRelaunch',
                      'The v{{version}} installer will be downloaded and launched, then Molecule POS will restart.',
                      { version: selectedRollbackVersion }
                    )}
                  </li>
                </ul>
              </div>

              {isRollingBack && (
                <div className="space-y-2 pt-2">
                  <div className="flex justify-between text-xs font-medium text-gray-700">
                    <span>
                      {rollbackProgress && rollbackProgress.percent >= 100
                        ? t('settings.rollbackLaunching', 'Launching installer and restarting...')
                        : t('settings.rollbackDownloading', 'Downloading installer... {{percent}}%', {
                            percent: rollbackProgress?.percent ?? 0,
                          })}
                    </span>
                    <span className="font-mono text-blue-600 font-semibold">
                      {rollbackProgress?.percent ?? 0}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-amber-500 h-2.5 rounded-full transition-all duration-200"
                      style={{ width: `${rollbackProgress?.percent ?? 0}%` }}
                    />
                  </div>
                  {rollbackProgress && rollbackProgress.total > 0 && (
                    <p className="text-[11px] text-gray-400 text-right font-mono">
                      {(rollbackProgress.downloaded / (1024 * 1024)).toFixed(1)} MB /{' '}
                      {(rollbackProgress.total / (1024 * 1024)).toFixed(1)} MB
                    </p>
                  )}
                </div>
              )}

              {rollbackError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">{t('settings.rollbackFailed', 'Rollback failed')}</p>
                    <p className="mt-0.5">{rollbackError}</p>
                  </div>
                </div>
              )}
            </div>
          </Modal>
        )}
      </div>
    );
  };

  const renderAppearance = () => {
    const activeFestivalMatch = resolveActiveFestival({
      enabled: festivalThemeEnabled,
      previewId: null,
      countryId,
    });
    const nextFestival = getNextUpcomingFestival({ countryId });

    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">{t('settings.appearanceTitle')}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.appearanceDesc')}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => setTheme('light')}
            className={`p-4 rounded-xl border-2 transition-all text-left ${
              currentTheme === 'light'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500'
                : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
            }`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-white border border-gray-200 flex items-center justify-center shadow-xs">
                <Sun size={20} className="text-yellow-500" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-gray-100">{t('settings.themeLight')}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t('settings.themeLightDesc')}</p>
              </div>
            </div>
            <div className="rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
              <div className="h-3 theme-preview-light" />
              <div className="flex">
                <div className="w-6 bg-gray-900 h-8" />
                <div className="flex-1 theme-preview-light-bg h-8 p-1">
                  <div className="w-full h-full theme-preview-light rounded-sm" />
                </div>
              </div>
            </div>
          </button>

          <button
            onClick={() => setTheme('dark')}
            className={`p-4 rounded-xl border-2 transition-all text-left ${
              currentTheme === 'dark'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500'
                : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
            }`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shadow-xs">
                <Moon size={20} className="text-sky-400" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-gray-100">{t('settings.themeDark')}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t('settings.themeDarkDesc')}</p>
              </div>
            </div>
            <div className="rounded-lg overflow-hidden border border-slate-700">
              <div className="h-3 bg-[#1e293b]" />
              <div className="flex">
                <div className="w-6 bg-[#0f172a] h-8" />
                <div className="flex-1 bg-[#1a1f2e] h-8 p-1">
                  <div className="w-full h-full bg-[#1e293b] rounded-sm" />
                </div>
              </div>
            </div>
          </button>

          <button
            onClick={() => setTheme('black')}
            className={`p-4 rounded-xl border-2 transition-all text-left ${
              currentTheme === 'black'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500'
                : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
            }`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-black border border-neutral-800 flex items-center justify-center shadow-xs">
                <Contrast size={20} className="text-zinc-100" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-gray-100">{t('settings.themeBlack', 'Pitch Black')}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{t('settings.themeBlackDesc', 'Pure #000000 OLED black')}</p>
              </div>
            </div>
            <div className="rounded-lg overflow-hidden border border-neutral-800">
              <div className="h-3 bg-neutral-950" />
              <div className="flex">
                <div className="w-6 bg-black h-8 border-r border-neutral-900" />
                <div className="flex-1 bg-black h-8 p-1">
                  <div className="w-full h-full bg-neutral-900 rounded-sm border border-neutral-800" />
                </div>
              </div>
            </div>
          </button>
        </div>

        {/* Animations & Transitions preference */}
        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-1">
            {t('settings.animationsTitle', 'Animations & Transitions')}
          </h4>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
            {t('settings.animationsDesc', 'Control page transitions, panel fades, and micro-animations across the app.')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <button
              type="button"
              onClick={() => setReducedMotion(false)}
              className={`p-3.5 rounded-xl border-2 transition-all text-left flex items-center gap-3 ${
                !reducedMotion
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                <Sparkles size={18} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  {t('settings.animationsSmooth', 'Smooth (Recommended)')}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t('settings.animationsSmoothDesc', 'Fluid transitions for navigation, modals, and cart updates')}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setReducedMotion(true)}
              className={`p-3.5 rounded-xl border-2 transition-all text-left flex items-center gap-3 ${
                reducedMotion
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 flex items-center justify-center shrink-0">
                <Zap size={18} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  {t('settings.animationsReduced', 'Reduced / Instant')}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t('settings.animationsReducedDesc', 'Minimize motion for low-power hardware or personal preference')}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Festival Sidebar Themes */}
        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
                <Sparkles size={15} className="text-amber-500" />
                {t('settings.festivalThemesTitle', 'Festival Navigation & Login Themes')}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {t(
                  'settings.festivalThemesDesc',
                  'Automatically styles the left navigation bar and login screen with festive colors, a top crest dome, and gentle particle animation starting 5 days before each festival.'
                )}
              </p>
              {nextFestival && (
                <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 mt-1">
                  {activeFestivalMatch
                    ? `Currently active by calendar: ${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.name} (${
                        activeFestivalMatch.daysUntil === 0
                          ? 'Today'
                          : `in ${activeFestivalMatch.daysUntil} day${activeFestivalMatch.daysUntil === 1 ? '' : 's'}`
                      })`
                    : `Next scheduled: ${nextFestival.festival.emoji} ${nextFestival.festival.name} on ${nextFestival.targetDate} (activates ${nextFestival.startDate})`}
                </p>
              )}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={festivalThemeEnabled}
              onClick={() => setFestivalThemeEnabled(!festivalThemeEnabled)}
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-200 transition-colors"
            >
              {festivalThemeEnabled ? (
                <>
                  <ToggleRight size={18} className="text-blue-600 dark:text-blue-400" />
                  <span>{t('common.enabled', 'Auto Enabled')}</span>
                </>
              ) : (
                <>
                  <ToggleLeft size={18} className="text-gray-400" />
                  <span>{t('common.disabled', 'Disabled')}</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-3">
            <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 mb-2">
              {t('settings.festivalPreviewLabel', 'Live preview on navigation bar & login screen (leave on Calendar Auto for automatic 5-day switching):')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFestivalThemePreview(null)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  festivalThemePreview === null
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                Calendar Auto
              </button>
              {FESTIVAL_THEMES.map((fest) => {
                const isSelected = festivalThemePreview === fest.id;
                return (
                  <button
                    key={fest.id}
                    type="button"
                    onClick={() => setFestivalThemePreview(isSelected ? null : fest.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-1 ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 ring-1 ring-blue-500'
                        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                    }`}
                  >
                    <span>{fest.emoji}</span>
                    <span>{fest.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderLanguage = () => {
    const resolveLng = (code: string): LocaleCode =>
      LOCALE_CODES.includes(code as LocaleCode) ? (code as LocaleCode) : 'en';

    const activeUiLang = resolveLng(i18n.language.split('-')[0].toLowerCase());
    const currentCountry = getCountryById(countryId);

    const applyLanguage = (code: LocaleCode) => {
      const meta = LOCALE_DISPLAY[code];
      localStorage.setItem('app_language', code);
      void i18n.changeLanguage(resolveLng(code));
      toast.success(t('toast.languageSwitched', { flag: meta.flag, name: meta.native }));
    };

    const applyCountry = (id: CountryId) => {
      const c = getCountryById(id);
      setCountryId(id);
      const cur = resolveLng(i18n.language.split('-')[0].toLowerCase());
      if (!c.languages.includes(cur)) {
        localStorage.setItem('app_language', c.defaultLang);
        void i18n.changeLanguage(c.defaultLang);
      }
      toast.success(t('toast.countrySwitched', { name: t(c.nameKey) }));
    };

    const langOptions = currentCountry.languages.map((code) => ({
      code,
      ...LOCALE_DISPLAY[code],
    }));

    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-base font-semibold text-gray-900">{t('language.title')}</h3>
          <p className="text-sm text-gray-500 mt-0.5">{t('language.description')}</p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-gray-800 mb-2">{t('language.countryTitle')}</h4>
          <p className="text-xs text-gray-500 mb-2.5">{t('language.countrySubtitle')}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {COUNTRIES.map((c) => {
              const isSelected = countryId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => applyCountry(c.id)}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border-2 transition-all text-left
                    ${isSelected
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                    }`}
                >
                  <span className="text-xl leading-none">{c.flag}</span>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-semibold truncate ${isSelected ? 'text-blue-700' : 'text-gray-800'}`}>
                      {t(c.nameKey)}
                    </p>
                    <p className="text-[10px] text-gray-400 truncate">
                      {t(`language.currencyLabel.${c.currency}`)}
                    </p>
                  </div>
                  {isSelected ? (
                    <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0">
                      <Check size={10} className="text-white" />
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {currentCountry.languages.length > 1 ? (
          <div>
            <h4 className="text-sm font-semibold text-gray-800 mb-1">{t('language.languageTitle')}</h4>
            <p className="text-xs text-gray-500 mb-2.5">{t('language.languageSubtitle')}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {langOptions.map((lang) => {
                const isSelected = activeUiLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => applyLanguage(lang.code)}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border-2 transition-all text-left
                      ${isSelected
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                      }`}
                  >
                    <span className="text-xl leading-none">{lang.flag}</span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold truncate ${isSelected ? 'text-blue-700' : 'text-gray-800'}`}>
                        {lang.native}
                      </p>
                      <p className="text-[10px] text-gray-400 truncate">{lang.label}</p>
                    </div>
                    {isSelected ? (
                      <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0">
                        <Check size={10} className="text-white" />
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  const renderDisableCancelPasswordModal = () => {
    if (!showDisableCancelPasswordModal) return null;

    return (
      <Modal
        isOpen
        onClose={() => {
          setShowDisableCancelPasswordModal(false);
          setDisableCancelPasswordInput('');
          setDisableCancelPasswordError('');
        }}
        title={t('settingsPage.disablePasswordModalTitle', 'Disable Cancellation Password Check')}
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowDisableCancelPasswordModal(false);
                setDisableCancelPasswordInput('');
                setDisableCancelPasswordError('');
              }}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={!disableCancelPasswordInput.trim()}
              onClick={handleConfirmDisableCancelPassword}
            >
              {t('settingsPage.confirmDisablePassword', 'Disable Check')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5">
            <Lock size={18} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <p className="font-semibold">
                {t('settingsPage.authRequiredTitle', 'Manager / Admin Authorization Required')}
              </p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                {t(
                  'settingsPage.disablePasswordPrompt',
                  'Enter master authorization password to disable the password check for cancellations.'
                )}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              {t('reports.password', 'Enter Password')}
            </label>
            <div className="relative">
              <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                value={disableCancelPasswordInput}
                onChange={(e) => {
                  setDisableCancelPasswordInput(e.target.value);
                  setDisableCancelPasswordError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && disableCancelPasswordInput.trim()) {
                    e.preventDefault();
                    handleConfirmDisableCancelPassword();
                  }
                }}
                placeholder={t('reports.password', 'Enter Password')}
                autoFocus
                className={`w-full pl-9 pr-3 py-2 text-sm font-medium border rounded-lg focus:outline-none focus:ring-2 bg-white ${
                  disableCancelPasswordError
                    ? 'border-red-500 focus:ring-red-400 text-red-600'
                    : 'border-gray-300 focus:ring-blue-400 focus:border-blue-500 text-gray-900'
                }`}
              />
            </div>
            {disableCancelPasswordError && (
              <p className="text-xs text-red-600 font-medium mt-1.5 flex items-center gap-1">
                <AlertCircle size={13} className="shrink-0" />
                {disableCancelPasswordError}
              </p>
            )}
          </div>
        </div>
      </Modal>
    );
  };

  const renderChangeDeletePasswordModal = () => {
    const canSubmit =
      !isSavingDeletePassword &&
      currentDeletePasswordInput.trim().length > 0 &&
      newDeletePasswordInput.trim().length > 0 &&
      confirmDeletePasswordInput.trim().length > 0;

    const fields = [
      {
        id: 'current-delete-password',
        label: t('settingsPage.currentPasswordLabel', 'Current Password'),
        placeholder: t('settingsPage.currentPasswordPlaceholder', 'Enter current password'),
        value: currentDeletePasswordInput,
        onChange: setCurrentDeletePasswordInput,
        visible: showCurrentDeletePwd,
        onToggleVisible: () => setShowCurrentDeletePwd((v) => !v),
        autoFocus: true,
      },
      {
        id: 'new-delete-password',
        label: t('settingsPage.newPasswordLabel', 'New Password'),
        placeholder: t('settingsPage.newPasswordPlaceholder', 'Minimum 4 characters'),
        value: newDeletePasswordInput,
        onChange: setNewDeletePasswordInput,
        visible: showNewDeletePwd,
        onToggleVisible: () => setShowNewDeletePwd((v) => !v),
        autoFocus: false,
      },
      {
        id: 'confirm-delete-password',
        label: t('settingsPage.confirmNewPasswordLabel', 'Confirm New Password'),
        placeholder: t('settingsPage.confirmNewPasswordPlaceholder', 'Re-enter new password'),
        value: confirmDeletePasswordInput,
        onChange: setConfirmDeletePasswordInput,
        visible: showConfirmDeletePwd,
        onToggleVisible: () => setShowConfirmDeletePwd((v) => !v),
        autoFocus: false,
      },
    ];

    return (
      <Modal
        isOpen={showChangeDeletePasswordModal}
        onClose={resetChangeDeletePasswordModal}
        title={t('settingsPage.changeDeletePasswordModalTitle', 'Change Delete Order Password')}
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="secondary"
              size="sm"
              onClick={resetChangeDeletePasswordModal}
              disabled={isSavingDeletePassword}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={
                isSavingDeletePassword ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )
              }
              disabled={!canSubmit}
              onClick={() => void handleConfirmChangeDeletePassword()}
            >
              {t('settingsPage.updatePasswordBtn', 'Update Password')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2.5">
            <Lock size={17} className="text-blue-600 shrink-0 mt-0.5" />
            <p className="text-xs text-blue-900">
              {t(
                'settingsPage.changeDeletePasswordHint',
                'This password is required when deleting orders in Reports and authorizing order or item cancellations.'
              )}
            </p>
          </div>

          <div className="space-y-3">
            {fields.map((field) => (
              <div key={field.id}>
                <label
                  htmlFor={field.id}
                  className="block text-xs font-semibold text-gray-700 mb-1"
                >
                  {field.label}
                </label>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    id={field.id}
                    type={field.visible ? 'text' : 'password'}
                    value={field.value}
                    onChange={(e) => {
                      field.onChange(e.target.value);
                      if (changeDeletePasswordError) setChangeDeletePasswordError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && canSubmit) {
                        e.preventDefault();
                        void handleConfirmChangeDeletePassword();
                      }
                    }}
                    placeholder={field.placeholder}
                    autoFocus={field.autoFocus}
                    className="w-full pl-9 pr-9 py-2 text-sm font-medium border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-500 bg-white text-gray-900"
                  />
                  <button
                    type="button"
                    onClick={field.onToggleVisible}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {field.visible ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {changeDeletePasswordError && (
            <p className="text-xs text-red-600 font-medium flex items-center gap-1">
              <AlertCircle size={13} className="shrink-0" />
              {changeDeletePasswordError}
            </p>
          )}
        </div>
      </Modal>
    );
  };

  const renderDayEndSummaryModal = () => {
    if (!dayEndSummary) return null;
    const s = dayEndSummary;
    const modeIcons: Record<string, React.ReactNode> = {
      cash: <Banknote size={16} className="text-green-600" />,
      card: <CreditCard size={16} className="text-blue-600" />,
      upi: <Smartphone size={16} className="text-purple-600" />,
    };

    const paymentModeLabel = (mode: string) => {
      const key = mode as 'cash' | 'card' | 'upi';
      if (key === 'cash' || key === 'card' || key === 'upi') return t(`header.${key}`);
      return mode;
    };

    const orderTypeLabel = (type: string) => {
      const map: Record<string, string> = {
        dine_in: t('billing.dineIn'),
        takeaway: t('billing.takeaway'),
        delivery: t('billing.delivery'),
      };
      return map[type] ?? type.replace('_', ' ');
    };

    return (
      <Modal
        isOpen={showDayEndSummary}
        onClose={() => setShowDayEndSummary(false)}
        title={t('settingsPage.dayEndTitle')}
        size="lg"
        footer={
          <Button variant="primary" onClick={() => setShowDayEndSummary(false)}>
            {t('settingsPage.dayEndClose')}
          </Button>
        }
      >
        <div className="space-y-5">
          {/* Key metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-blue-50 rounded-lg p-3 text-center">
              <p className="text-xl font-bold text-blue-900">{formatCurrency(s.totalRevenue)}</p>
              <p className="text-xs text-blue-600">{t('settingsPage.dayEndTotalRevenue')}</p>
            </div>
            <div className="bg-green-50 rounded-lg p-3 text-center">
              <p className="text-xl font-bold text-green-900">{s.totalOrders}</p>
              <p className="text-xs text-green-600">{t('settingsPage.dayEndTotalOrders')}</p>
            </div>
            <div className="bg-purple-50 rounded-lg p-3 text-center">
              <p className="text-xl font-bold text-purple-900">{s.totalCovers}</p>
              <p className="text-xs text-purple-600">{t('settingsPage.dayEndItemsSold')}</p>
            </div>
            <div className="bg-amber-50 rounded-lg p-3 text-center">
              <p className="text-xl font-bold text-amber-900">{formatCurrency(s.averageOrderValue)}</p>
              <p className="text-xs text-amber-600">{t('settingsPage.dayEndAvgOrder')}</p>
            </div>
          </div>

          {/* Payment breakdown */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">{t('settingsPage.dayEndPaymentBreakdown')}</h3>
            <div className="space-y-2">
              {(s.paymentBreakdown ?? []).map((p: any) => (
                <div key={p.mode} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-gray-700">
                    {modeIcons[p.mode] ?? null}
                    {paymentModeLabel(p.mode)}
                    <span className="text-xs text-gray-400">{t('settingsPage.dayEndTxns', { count: p.count })}</span>
                  </span>
                  <span className="font-medium">{formatCurrency(p.total)}</span>
                </div>
              ))}
              {(s.paymentBreakdown ?? []).length === 0 && (
                <p className="text-sm text-gray-400">{t('settingsPage.dayEndNoPayments')}</p>
              )}
            </div>
          </div>

          {/* Coin redemptions */}
          {(s.coinsRedeemed ?? 0) > 0 && (
            <div className="bg-yellow-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-yellow-800 mb-2">{t('settingsPage.coinRedemptions')}</h3>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-yellow-700">{t('settingsPage.coinsRedeemedLabel')}</span>
                  <span className="font-medium text-yellow-800">{formatCurrency(s.coinsRedeemed)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-yellow-700">{t('settingsPage.coinsEarnedLabel')}</span>
                  <span className="font-medium text-yellow-800">{s.coinsEarned ?? 0}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-yellow-200">
                  <span className="font-medium text-yellow-800">{t('settingsPage.actualReceived')}</span>
                  <span className="font-bold text-yellow-900">{formatCurrency(s.totalRevenue - s.coinsRedeemed)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Cash reconciliation */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">{t('settingsPage.dayEndCashRecon')}</h3>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">{t('settingsPage.dayEndExpectedCash')}</span>
                <span className="font-medium">{formatCurrency(s.expectedCash)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">{t('settingsPage.dayEndActualClosing')}</span>
                <span className="font-medium">{formatCurrency(s.closingCash)}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-gray-200">
                <span className="font-medium">{t('settingsPage.difference')}</span>
                <span className={`font-bold ${(s.closingCash - s.expectedCash) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {formatCurrency(s.closingCash - s.expectedCash)}
                </span>
              </div>
            </div>
          </div>

          {/* Top 5 items */}
          {(s.topItems ?? []).length > 0 && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <TrendingUp size={14} />
                {t('settingsPage.dayEndTopItems')}
              </h3>
              <div className="space-y-2">
                {s.topItems.map((item: any, i: number) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700">
                      <span className="text-gray-400 mr-2">#{i + 1}</span>
                      {item.name}
                    </span>
                    <span className="text-gray-500">
                      {t('settingsPage.dayEndSold', { qty: item.quantity, revenue: formatCurrency(item.revenue) })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Orders by type */}
          {(s.ordersByType ?? []).length > 0 && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">{t('settingsPage.dayEndOrdersByType')}</h3>
              <div className="flex gap-4">
                {s.ordersByType.map((row: any) => (
                  <div key={row.type} className="text-sm">
                    <span className="text-gray-600">{orderTypeLabel(row.type)}</span>
                    <span className="ml-2 font-medium">{t('settingsPage.dayEndOrdersCount', { count: row.count })}</span>
                    <span className="ml-1 text-gray-400">({formatCurrency(row.revenue)})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Discount & Tax */}
          <div className="flex gap-4 text-sm">
            <div className="flex-1 bg-gray-50 rounded-lg p-3 text-center">
              <p className="font-bold text-gray-900">{formatCurrency(s.totalDiscount)}</p>
              <p className="text-xs text-gray-500">{t('settingsPage.dayEndTotalDiscounts')}</p>
            </div>
            <div className="flex-1 bg-gray-50 rounded-lg p-3 text-center">
              <p className="font-bold text-gray-900">{formatCurrency(s.totalTax)}</p>
              <p className="text-xs text-gray-500">{t('settingsPage.dayEndTotalTax')}</p>
            </div>
          </div>
        </div>
      </Modal>
    );
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <Loader2 size={32} className="animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-50">
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 flex-shrink-0 bg-white border-r border-gray-200/80 overflow-y-auto">
          <div className="px-5 pt-5 pb-3 space-y-2.5">
            <h2 className="text-lg font-semibold tracking-tight text-gray-900">{t('nav.settings')}</h2>
            <input
              type="search"
              value={sectionSearch}
              onChange={(e) => setSectionSearch(e.target.value)}
              placeholder={t('settingsPage.searchPlaceholder', 'Find setting...')}
              aria-label={t('settingsPage.searchPlaceholder', 'Find setting')}
              className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-blue-400 outline-none"
            />
          </div>
          <nav className="px-3 pb-6 space-y-5">
            {SECTION_GROUPS.map((group) => {
              const q = sectionSearch.trim().toLowerCase();
              const visibleKeys = group.keys.filter((key) => {
                const section = sectionNavItems.find((s) => s.key === key);
                if (!section) return false;
                if (!q) return true;
                return String(section.label).toLowerCase().includes(q) || key.toLowerCase().includes(q);
              });
              if (visibleKeys.length === 0) return null;
              return (
              <div key={group.fallback}>
                <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  {t(group.labelKey, group.fallback)}
                </p>
                <div className="space-y-0.5">
                  {visibleKeys.map((key) => {
                    const section = sectionNavItems.find((s) => s.key === key);
                    if (!section) return null;
                    const isActive = activeSection === key;
                    return (
                      <button
                        key={key}
                        onClick={() => handleSectionChange(key)}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                      >
                        <span className={isActive ? 'text-white' : 'text-gray-400'}>
                          {section.icon}
                        </span>
                        {section.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
            })}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8">
          <div className={activeSection === 'printer' || activeSection === 'cloud' ? 'w-full max-w-6xl' : 'max-w-2xl'}>
            {saveSuccess && (
              <div role="status" className="mb-4 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-emerald-700 text-xs font-medium">
                <Check size={14} />
                {t('common.saved', 'Changes saved')}
              </div>
            )}
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-600 text-sm">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
            {renderActiveSection()}
          </div>
        </div>
      </div>

      {/* Day-end summary modal */}
      {renderDayEndSummaryModal()}

      {/* Disable cancellation password check modal */}
      {renderDisableCancelPasswordModal()}

      {/* Change delete/master order password modal */}
      {renderChangeDeletePasswordModal()}
      {confirmDialog}
    </div>
  );
};

export default Settings;
