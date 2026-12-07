import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, { tokens } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    if (!tokens.access) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get("/auth/me/");
      setUser(data);
    } catch {
      tokens.clear();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
    const onLogout = () => setUser(null);
    window.addEventListener("ep:logout", onLogout);
    return () => window.removeEventListener("ep:logout", onLogout);
  }, [loadMe]);

  const login = async (username, password) => {
    const { data } = await api.post("/auth/login/", { username, password });
    tokens.set(data);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout/", { refresh: tokens.refresh });
    } catch {
      /* token may already be invalid */
    }
    tokens.clear();
    setUser(null);
  };

  const value = useMemo(() => {
    const perms = new Set(user?.permissions || []);
    return {
      user,
      loading,
      login,
      logout,
      reload: loadMe,
      can: (perm) => !perm || perms.has(perm),
      canAny: (list) => list.some((p) => perms.has(p)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
