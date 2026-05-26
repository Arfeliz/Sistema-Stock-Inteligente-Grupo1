/**
 * Servicio de autenticación
 */
import type { LoginCredentials, User } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export const authService = {
  /**
   * Autentica un usuario con sus credenciales
   */
  async login(credentials: LoginCredentials): Promise<{ token: string; user: User }> {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      throw new Error('Autenticación fallida');
    }

    return response.json();
  },

  /**
   * Cierra la sesión del usuario
   */
  async logout(): Promise<void> {
    const token = localStorage.getItem('auth_token');
    
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    localStorage.removeItem('auth_token');
  },

  /**
   * Obtiene la información del usuario actual
   */
  async getCurrentUser(): Promise<User> {
    const token = localStorage.getItem('auth_token');
    
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error('No se pudo obtener la información del usuario');
    }

    return response.json();
  },
};
