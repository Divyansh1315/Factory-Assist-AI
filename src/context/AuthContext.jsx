import { createContext, useState, useEffect, useCallback } from 'react';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('fa_token'));
  const [loading, setLoading] = useState(true);

  // Fetch current user profile on mount if token exists
  useEffect(() => {
    if (token) {
      fetchProfile();
    } else {
      setLoading(false);
    }
  }, []);

  async function fetchProfile() {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        // Token invalid/expired — clear it
        logout();
      }
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  }

  const login = useCallback((newToken, userData) => {
    localStorage.setItem('fa_token', newToken);
    setToken(newToken);
    setUser(userData);
  }, []);

  const loginAsGuest = useCallback(async () => {
    const res = await fetch('/api/auth/demo-login', { method: 'POST' });
    if (!res.ok) throw new Error('Demo login failed');
    const data = await res.json();
    localStorage.setItem('fa_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('fa_token');
    setToken(null);
    setUser(null);
  }, []);

  const isAuthenticated = !!token && !!user;

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated, login, loginAsGuest, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
