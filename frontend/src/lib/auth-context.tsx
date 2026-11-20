"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, logout as apiLogout } from "./api";

export interface User {
  id: string;
  phone: string;
  fullName: string;
  email?: string | null;
  role: "admin" | "sales_manager" | "sales_agent" | string;
  isActive: boolean;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (userData: any) => void;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const router = useRouter();

  // plan 024: no token in localStorage — the HttpOnly cookie IS the session.
  // Bootstrap = probe a cheap authed endpoint and see if it 200s.
  const refreshProfile = async () => {
    try {
      const data: any = await apiFetch("/auth/me");
      setUser({
        id: data.id,
        phone: data.phone,
        fullName: data.full_name || data.fullName,
        email: data.email,
        role: data.role,
        isActive: data.is_active ?? data.isActive ?? true,
      });
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshProfile();
  }, []);

  const login = (userData: any) => {
    setUser({
      id: userData.id,
      phone: userData.phone,
      fullName: userData.full_name || userData.fullName,
      email: userData.email,
      role: userData.role,
      isActive: userData.is_active ?? userData.isActive ?? true,
    });
    router.push("/dashboard");
  };

  const logout = () => {
    apiLogout(); // backend clears the HttpOnly cookies
    setUser(null);
    router.push("/login");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
