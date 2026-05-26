/**
 * Hook customizado para autenticación
 */
import { useState, useCallback } from 'react';
import type { User, LoginCredentials } from '../types';

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = useCallback(async (credentials: LoginCredentials) => {
    setLoading(true);
    setError(null);
    
    try {
      // TODO: Implementar llamada a API de autenticación
      console.log('Login attempt:', credentials);
      
      // Mock usuario para desarrollo
      setUser({
        id: '1',
        operatorId: credentials.operatorId,
        name: 'Test Operator',
        role: 'admin',
        permissions: ['read', 'write'],
      });
    } catch (err) {
      setError('Error durante la autenticación');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setError(null);
  }, []);

  return {
    user,
    loading,
    error,
    login,
    logout,
    isAuthenticated: !!user,
  };
};
