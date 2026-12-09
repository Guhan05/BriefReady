import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { api } from '../services/api';
import type { AuthState, UserCreate, UserUpdate } from '../types';

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  register: (data: UserCreate) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: UserUpdate) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: true,
  });

  useEffect(() => {
    const initAuth = async () => {
      const token = api.getToken();
      if (token) {
        try {
          const user = await api.getCurrentUser();
          setState({ user, token, isAuthenticated: true, isLoading: false });
        } catch {
          api.clearToken();
          setState({ user: null, token: null, isAuthenticated: false, isLoading: false });
        }
      } else {
        setState({ user: null, token: null, isAuthenticated: false, isLoading: false });
      }
    };
    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      const { access_token } = await api.login(email, password);
      api.setToken(access_token);
      const user = await api.getCurrentUser();
      setState({ user, token: access_token, isAuthenticated: true, isLoading: false });
    } catch (error) {
      setState(prev => ({ ...prev, isLoading: false }));
      throw error;
    }
  };

  const register = async (data: UserCreate) => {
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      await api.register(data);
      const { access_token } = await api.login(data.email, data.password);
      api.setToken(access_token);
      const user = await api.getCurrentUser();
      setState({ user, token: access_token, isAuthenticated: true, isLoading: false });
    } catch (error) {
      setState(prev => ({ ...prev, isLoading: false }));
      throw error;
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout errors
    } finally {
      api.clearToken();
      setState({ user: null, token: null, isAuthenticated: false, isLoading: false });
    }
  };

  const updateProfile = async (data: UserUpdate) => {
    const user = await api.updateCurrentUser(data);
    setState(prev => ({ ...prev, user }));
  };

  const refreshUser = async () => {
    if (state.isAuthenticated) {
      try {
        const user = await api.getCurrentUser();
        setState(prev => ({ ...prev, user }));
      } catch {
        logout();
      }
    }
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, updateProfile, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}