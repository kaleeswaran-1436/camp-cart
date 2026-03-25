import { create } from 'zustand';

interface User {
  id: string;
  email: string;
  name?: string | null;
  role?: string;
  collegeId: string | null;
  collegeName?: string | null;
  isVerified: boolean;
}

interface AuthState {
  user: User | null;
  token: string | null;
  setUser: (user: User | null, token?: string) => void;
  setVerified: (collegeId: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  setUser: (user, token) => {
    if (token) {
      localStorage.setItem('token', token);
    }
    set({ user, token: token || localStorage.getItem('token') });
  },
  setVerified: (collegeId) => set((state) => ({
    user: state.user ? { ...state.user, isVerified: true, collegeId } : null
  })),
  logout: () => {
    localStorage.removeItem('token');
    set({ user: null, token: null });
  }
}));
