import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mustChangePassword, setMustChangePassword] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const data = await api.getMe();
      setUser(data.user);
      setProfile(data.profile);
      setMustChangePassword(data.profile?.must_change_password || false);
    } catch {
      setUser(null);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    // Check for existing session
    const initAuth = async () => {
      const token = localStorage.getItem('access_token');
      if (token) {
        await fetchProfile();
      }
      setLoading(false);
    };
    initAuth();

    // Listen for auth state changes from Supabase (for password reset flow)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        // Store tokens for the reset password page
        if (session) {
          localStorage.setItem('access_token', session.access_token);
          localStorage.setItem('refresh_token', session.refresh_token);
        }
      }
    });

    return () => subscription?.unsubscribe();
  }, [fetchProfile]);

  const login = async (email, password, captchaToken) => {
    const data = await api.login({ email, password, captchaToken });
    localStorage.setItem('access_token', data.session.access_token);
    localStorage.setItem('refresh_token', data.session.refresh_token);
    setUser(data.user);
    setProfile(data.profile);
    setMustChangePassword(data.mustChangePassword);
    return data;
  };

  const register = async (formData) => {
    return await api.register(formData);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setUser(null);
    setProfile(null);
    setMustChangePassword(false);
  };

  const changePassword = async (newPassword) => {
    await api.changePassword({ newPassword });
    setMustChangePassword(false);
    if (profile) {
      setProfile({ ...profile, must_change_password: false });
    }
  };

  const value = {
    user,
    profile,
    loading,
    mustChangePassword,
    login,
    register,
    logout,
    changePassword,
    fetchProfile,
    isAdmin: profile?.role === 'admin',
    isStudent: profile?.role === 'student',
    isFaculty: profile?.role === 'faculty',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
