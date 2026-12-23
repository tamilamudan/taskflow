import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import api, {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };

    window.addEventListener('taskflow:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('taskflow:unauthorized', handleUnauthorized);
    };
  }, [logout]);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      const existingToken = getStoredToken();
      if (!existingToken) {
        if (!cancelled) {
          setToken(null);
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const { data } = await api.get('/auth/me');
        if (!cancelled) {
          setToken(existingToken);
          setUser(data.user);
        }
      } catch {
        if (!cancelled) {
          clearStoredToken();
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async ({ email, password, rememberMe = false }) => {
    const { data } = await api.post('/auth/login', {
      email,
      password,
      rememberMe: Boolean(rememberMe),
    });

    setStoredToken(data.token, Boolean(rememberMe));
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const register = useCallback(
    async ({ name, email, password, confirmPassword }) => {
      const { data } = await api.post('/auth/register', {
        name,
        email,
        password,
        confirmPassword,
      });

      setStoredToken(data.token, true);
      setToken(data.token);
      setUser(data.user);
      return data;
    },
    []
  );

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      login,
      register,
      logout,
    }),
    [user, token, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
