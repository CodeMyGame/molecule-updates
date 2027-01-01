import { create } from 'zustand';
import { ipc } from '../lib/ipc';
import type { LicenseStatus } from '../../shared/types/license.types';

interface LicenseState {
  status: LicenseStatus | null;
  isLoading: boolean;
  revocationNoticeOpen: boolean;
  fetch: () => Promise<void>;
  activate: (key: string) => Promise<LicenseStatus>;
  markUnlicensed: () => void;
  showRevocationNotice: () => void;
  dismissRevocationNotice: () => void;
}

export const useLicenseStore = create<LicenseState>((set, get) => ({
  status: null,
  isLoading: false,
  revocationNoticeOpen: false,

  fetch: async () => {
    if (get().status === null) {
      set({ isLoading: true });
    }
    try {
      const status = await ipc<LicenseStatus>(window.electronAPI.license.getStatus());
      set({ status, isLoading: false });
    } catch {
      set({ status: { state: 'unlicensed' }, isLoading: false });
    }
  },

  activate: async (key: string) => {
    const status = await ipc<LicenseStatus>(window.electronAPI.license.activate(key));
    set({ status });
    return status;
  },

  markUnlicensed: () => set({ status: { state: 'unlicensed' }, isLoading: false }),
  showRevocationNotice: () => set({ revocationNoticeOpen: true }),
  dismissRevocationNotice: () => set({ revocationNoticeOpen: false }),
}));
