"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch, logout as apiLogout, sanitizeNextPath } from "./api";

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
  login: (userData: any, nextPath?: string) => void;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const router = useRouter();
  const queryClient = useQueryClient();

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

  const login = (userData: any, nextPath?: string) => {
    setUser({
      id: userData.id,
      phone: userData.phone,
      fullName: userData.full_name || userData.fullName,
      email: userData.email,
      role: userData.role,
      isActive: userData.is_active ?? userData.isActive ?? true,
    });
    const rawNext =
      nextPath ??
      (typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("next")
        : null);
    const safeTarget =
      (typeof sanitizeNextPath === "function" ? sanitizeNextPath(rawNext) : null) ??
      "/dashboard";
    router.push(safeTarget);
  };

  const logout = () => {
    apiLogout(); // backend clears the HttpOnly cookies
    queryClient.clear(); // clear cached data to isolate sessions (T030)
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
