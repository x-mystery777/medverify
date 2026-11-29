// src/context/AuthContext.tsx
import React, { createContext, useContext, useState } from "react";
import { apiClient, tokenStorage } from "../api/client";
import type { AuthUser, UserRole } from "../types/api";

interface AuthContextValue {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    email: string;
    password: string;
    phone_number?: string;
    role?: UserRole;
  }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem("mv_user");
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  });

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiClient.post("/auth/login/", { email, password });
    tokenStorage.setTokens(res.data.access, res.data.refresh);
    const loggedInUser: AuthUser = res.data.user;
    localStorage.setItem("mv_user", JSON.stringify(loggedInUser));
    setUser(loggedInUser);
    return loggedInUser;
  };

  const register = async (payload: {
    email: string;
    password: string;
    phone_number?: string;
    role?: UserRole;
  }): Promise<void> => {
    await apiClient.post("/auth/register/", payload);
    tokenStorage.clear();
    setUser(null);
  };

  const logout = () => {
    tokenStorage.clear();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};