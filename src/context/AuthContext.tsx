import * as React from 'react';
import {
  fieldtwinApi,
  getStoredJwtToken,
  setStoredJwtToken,
  type AuthLoginResponse,
  type AuthUserProfile,
} from '@/api/fieldtwinApi';
import { PERSONAS, type PersonaId } from '@/data/personas';

interface AuthContextValue {
  readonly user: AuthUserProfile | null;
  readonly isJwtAuthenticated: boolean;
  readonly strictAuthMode: boolean;
  readonly authModalOpen: boolean;
  readonly setAuthModalOpen: (open: boolean) => void;
  readonly login: (
    username: string,
    password: string,
  ) => Promise<{ ok: boolean; errorCode?: string; message?: string; personaId?: PersonaId }>;
  readonly logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

const USER_STORAGE_KEY = 'fieldtwin_jwt_user_profile';

function loadStoredUser(): AuthUserProfile | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUserProfile) : null;
  } catch {
    return null;
  }
}

function saveStoredUser(user: AuthUserProfile | null): void {
  try {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export const AuthProvider: React.FC<{
  readonly children: React.ReactNode;
}> = ({ children }) => {
  const [user, setUser] = React.useState<AuthUserProfile | null>(() => {
    const token = getStoredJwtToken();
    return token ? loadStoredUser() : null;
  });
  const [authModalOpen, setAuthModalOpen] = React.useState(false);

  const strictAuthMode = React.useMemo(() => {
    try {
      const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
      return String(env?.VITE_STRICT_AUTH ?? '').toLowerCase() === 'true';
    } catch {
      return false;
    }
  }, []);

  React.useEffect(() => {
    const token = getStoredJwtToken();
    if (!token) return;
    let cancelled = false;
    void fieldtwinApi.getAuthMe().then((res) => {
      if (cancelled) return;
      if (res.ok && res.data?.authenticated && res.data.username) {
        const hydrated: AuthUserProfile = {
          userLoginId: res.data.userLoginId ?? user?.userLoginId ?? '',
          username: res.data.username,
          tenantId: res.data.tenantId ?? 'blueforce',
          personaId: res.data.personaId ?? 'p1',
          partyId: user?.partyId ?? '',
          status: 'ACTIVE',
          securityGroups: user?.securityGroups ?? [],
        };
        setUser(hydrated);
        saveStoredUser(hydrated);
      } else if (res.status === 401) {
        setStoredJwtToken(null);
        saveStoredUser(null);
        setUser(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = React.useCallback(async (username: string, password: string) => {
    const res = await fieldtwinApi.login({ username, password });
    if (!res.ok || !res.data?.accessToken) {
      return {
        ok: false,
        errorCode: res.error?.errorCode ?? (res.networkError ? 'BACKEND_OFFLINE' : 'LOGIN_FAILED'),
        message: res.error?.message ?? 'Authentication failed.',
      };
    }
    const payload: AuthLoginResponse = res.data;
    setStoredJwtToken(payload.accessToken);
    setUser(payload.user);
    saveStoredUser(payload.user);
    const matchedPersona = PERSONAS.find((p) => p.id === payload.user.personaId)?.id;
    return { ok: true, personaId: matchedPersona };
  }, []);

  const logout = React.useCallback(async () => {
    await fieldtwinApi.logout();
    setStoredJwtToken(null);
    saveStoredUser(null);
    setUser(null);
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isJwtAuthenticated: Boolean(user && getStoredJwtToken()),
      strictAuthMode,
      authModalOpen,
      setAuthModalOpen,
      login,
      logout,
    }),
    [user, strictAuthMode, authModalOpen, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};
