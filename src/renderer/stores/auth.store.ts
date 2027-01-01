import { create } from 'zustand';
import { ipc } from '../lib/ipc';

interface Staff {
  id: number;
  name: string;
  role: string;
  phone?: string;
  email?: string;
  roleId: number;
  permissions: string[];
}

interface AuthState {
  currentUser: Staff | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (pin: string) => Promise<boolean>;
  logout: () => void;
  getCurrentUser: () => Staff | null;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  currentUser: null,
  isAuthenticated: false,
  isLoading: false,

  login: async (pin: string) => {
    set({ isLoading: true });
    try {
      const user: any = await ipc(window.electronAPI.staff.login(pin));
      const rawPerms = user.role?.permissions;
      let permissions: string[] = [];
      if (Array.isArray(rawPerms)) {
        permissions = rawPerms;
      } else if (typeof rawPerms === 'string') {
        try {
          const parsed = JSON.parse(rawPerms);
          if (Array.isArray(parsed)) permissions = parsed;
        } catch {
          permissions = [];
        }
      }
      const staff: Staff = {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        roleId: user.roleId,
        role: user.role?.name ?? '',
        permissions,
      };
      set({
        currentUser: staff,
        isAuthenticated: true,
        isLoading: false,
      });
      return user.licenseCancelled === true;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: () => {
    set({
      currentUser: null,
      isAuthenticated: false,
    });
  },

  getCurrentUser: () => {
    return get().currentUser;
  },
}));
