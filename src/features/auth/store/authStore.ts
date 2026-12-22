import {create} from 'zustand';
import { persist } from 'zustand/middleware';
import { useUserStore } from './userStore';
import { endOfficeSession } from '@/features/auth/lib/endOfficeSession';
import { sulikoUserId } from '@/office/shared/auth/owner';

// Helper function to set cookies (client-side)
const setCookie = (name: string, value: string | null) => {
  if (typeof window !== 'undefined') {
    if (value === null) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Strict; Secure`;
    } else {
      // Set cookie to expire in 30 days
      const expires = new Date();
      expires.setDate(expires.getDate() + 30);
      document.cookie = `${name}=${value}; expires=${expires.toUTCString()}; path=/; SameSite=Strict; Secure`;
    }
  }
};

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  showWelcomeModal: boolean;
  setToken: (token: string | null) => void;
  setRefreshToken: (refreshToken: string | null) => void;
  setShowWelcomeModal: (show: boolean) => void;
  triggerWelcomeModal: () => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      refreshToken: null,
      showWelcomeModal: false,
      setToken: (token) => {
        const before = sulikoUserId(get().token);
        const after = sulikoUserId(token);
        set({ token });
        setCookie('token', token);
        // Another person signed in over the last one: their Office session goes.
        if (before && after && before !== after) endOfficeSession();
      },
      setRefreshToken: (refreshToken) => {
        set({ refreshToken });
        setCookie('refreshToken', refreshToken);
      },
      setShowWelcomeModal: (show) => {
        set({ showWelcomeModal: show });
      },
      triggerWelcomeModal: () => {
        set({ showWelcomeModal: true });
      },
      reset: () => {
        const signedIn = Boolean(get().token);
        set({ token: null, refreshToken: null, showWelcomeModal: false });
        setCookie('token', null);
        setCookie('refreshToken', null);
        useUserStore.getState().clearUserData();
        // Signed out, or the sign-in is over: Office shares it, so it ends too.
        if (signedIn) endOfficeSession();
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ 
        token: state.token, 
        refreshToken: state.refreshToken 
        // Don't persist showWelcomeModal - it should only be triggered by manual login
      }),
    }
  )
);
