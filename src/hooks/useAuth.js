import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

/**
 * Hook to access auth state and actions
 * @returns {{ user, token, loading, isAuthenticated, login, logout }}
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
