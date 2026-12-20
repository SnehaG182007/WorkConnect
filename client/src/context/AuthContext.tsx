import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { EmployerProfile, Language, User, WorkerProfile } from '../types';

interface AuthState {
  user: User | null;
  workerProfile: WorkerProfile | null;
  employerProfile: EmployerProfile | null;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  setAuthData: (data: {
    user: User | null;
    token?: string;
    workerProfile?: WorkerProfile | null;
    employerProfile?: EmployerProfile | null;
  }) => void;
  logout: () => Promise<void>;
  updateLanguagePreference: (lang: Language) => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [employerProfile, setEmployerProfile] = useState<EmployerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest<{
        user: User | null;
        workerProfile: WorkerProfile | null;
        employerProfile: EmployerProfile | null;
      }>('/auth/me');
      setUser(data.user);
      setWorkerProfile(data.workerProfile);
      setEmployerProfile(data.employerProfile);
    } catch {
      setUser(null);
      setWorkerProfile(null);
      setEmployerProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const setAuthData = useCallback(
    (data: {
      user: User | null;
      token?: string;
      workerProfile?: WorkerProfile | null;
      employerProfile?: EmployerProfile | null;
    }) => {
      if (data.token !== undefined) {
        setAuthToken(data.token);
      }
      setUser(data.user);
      if (data.workerProfile !== undefined) setWorkerProfile(data.workerProfile);
      if (data.employerProfile !== undefined) setEmployerProfile(data.employerProfile);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
      setUser(null);
      setWorkerProfile(null);
      setEmployerProfile(null);
    }
  }, []);

  const updateLanguagePreference = useCallback(
    async (lang: Language) => {
      if (!user) return;
      await apiRequest('/auth/language', {
        method: 'PATCH',
        body: JSON.stringify({ preferredLanguage: lang }),
      });
      setUser((prev) => (prev ? { ...prev, preferredLanguage: lang } : prev));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        workerProfile,
        employerProfile,
        loading,
        refreshAuth,
        setAuthData,
        logout,
        updateLanguagePreference,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
