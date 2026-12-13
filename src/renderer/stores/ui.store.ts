import { create } from 'zustand';
import type { FestivalId } from '../lib/festivalThemes';

interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  timestamp: number;
}

export type Theme = 'light' | 'dark' | 'black';

interface UIState {
  sidebarCollapsed: boolean;
  activeModal: string | null;
  modalData: any;
  notifications: Notification[];
  theme: Theme;
  reducedMotion: boolean;
  festivalThemeEnabled: boolean;
  festivalThemePreview: FestivalId | null;

  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  showModal: (modalId: string, data?: any) => void;
  hideModal: () => void;
  addNotification: (type: Notification['type'], message: string) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
  setTheme: (theme: Theme) => void;
  setReducedMotion: (reduced: boolean) => void;
  setFestivalThemeEnabled: (enabled: boolean) => void;
  setFestivalThemePreview: (id: FestivalId | null) => void;
}

function getInitialTheme(): Theme {
  const saved = localStorage.getItem('theme');
  if (saved === 'dark' || saved === 'light' || saved === 'black') return saved;
  return 'light';
}

function applyThemeClasses(theme: Theme) {
  const root = document.documentElement.classList;
  const isAnyDark = theme === 'dark' || theme === 'black';
  root.toggle('dark', isAnyDark);
  root.toggle('theme-dark', theme === 'dark');
  root.toggle('theme-black', theme === 'black');
}

function getInitialReducedMotion(): boolean {
  try {
    return localStorage.getItem('reduced_motion') === 'true';
  } catch {
    return false;
  }
}

function applyReducedMotionClass(reduced: boolean) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('reduce-motion', reduced);
  }
}

function getInitialFestivalThemeEnabled(): boolean {
  try {
    return localStorage.getItem('festival_theme_enabled') !== 'false';
  } catch {
    return true;
  }
}

function getInitialFestivalThemePreview(): FestivalId | null {
  try {
    const val = localStorage.getItem('festival_theme_preview');
    return val ? (val as FestivalId) : null;
  } catch {
    return null;
  }
}

export const useUIStore = create<UIState>((set, get) => ({
  sidebarCollapsed: true,
  activeModal: null,
  modalData: null,
  notifications: [],
  theme: getInitialTheme(),
  reducedMotion: getInitialReducedMotion(),
  festivalThemeEnabled: getInitialFestivalThemeEnabled(),
  festivalThemePreview: getInitialFestivalThemePreview(),

  toggleSidebar: () => {
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
  },

  setSidebarCollapsed: (collapsed: boolean) => {
    set({ sidebarCollapsed: collapsed });
  },

  showModal: (modalId: string, data?: any) => {
    set({ activeModal: modalId, modalData: data ?? null });
  },

  hideModal: () => {
    set({ activeModal: null, modalData: null });
  },

  addNotification: (type: Notification['type'], message: string) => {
    const notification: Notification = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      type,
      message,
      timestamp: Date.now(),
    };
    set((state) => ({
      notifications: [...state.notifications, notification],
    }));

    // Auto-remove after 5 seconds
    setTimeout(() => {
      get().removeNotification(notification.id);
    }, 5000);
  },

  removeNotification: (id: string) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    }));
  },

  clearNotifications: () => {
    set({ notifications: [] });
  },

  setTheme: (theme: Theme) => {
    localStorage.setItem('theme', theme);
    applyThemeClasses(theme);
    set({ theme });
  },

  setReducedMotion: (reduced: boolean) => {
    try {
      localStorage.setItem('reduced_motion', reduced ? 'true' : 'false');
    } catch {
      // ignore
    }
    applyReducedMotionClass(reduced);
    set({ reducedMotion: reduced });
  },

  setFestivalThemeEnabled: (enabled: boolean) => {
    try {
      localStorage.setItem('festival_theme_enabled', enabled ? 'true' : 'false');
    } catch {
      // ignore
    }
    set({ festivalThemeEnabled: enabled });
  },

  setFestivalThemePreview: (id: FestivalId | null) => {
    try {
      if (id) {
        localStorage.setItem('festival_theme_preview', id);
      } else {
        localStorage.removeItem('festival_theme_preview');
      }
    } catch {
      // ignore
    }
    set({ festivalThemePreview: id });
  },
}));

// Apply theme and motion preferences on load
(() => {
  const theme = getInitialTheme();
  applyThemeClasses(theme);
  applyReducedMotionClass(getInitialReducedMotion());
})();
