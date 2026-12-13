import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { setAuthToken, getAuthToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [patientProfile, setPatientProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setPatientProfile(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setPatientProfile(data.patientProfile || null);
    } catch {
      setAuthToken('');
      setUser(null);
      setPatientProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setAuthToken(data.token);
    setUser(data.user);
    setPatientProfile(data.patientProfile || null);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    setAuthToken(data.token);
    setUser(data.user);
    setPatientProfile(data.patientProfile || null);
    return data;
  };

  const selectRole = async (role) => {
    const { data } = await api.post('/auth/role', { role });
    setAuthToken(data.token);
    setUser(data.user);
    setPatientProfile(data.patientProfile || null);
    return data;
  };

  const logout = () => {
    setAuthToken('');
    setUser(null);
    setPatientProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        patientProfile,
        setUser,
        setPatientProfile,
        loading,
        login,
        register,
        selectRole,
        logout,
        refreshUser: loadMe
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
