"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { fetchMe, loginAndFetchMe, logout, logoutEverywhere } from "@/lib/api/auth";

type MePayload = Awaited<ReturnType<typeof fetchMe>>;

type AuthState = {
  loading: boolean;
  isAuthenticated: boolean;
  me: MePayload | null;
  refresh: () => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  logoutEverywhere: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

async function handleKeycloakCallback(): Promise<boolean> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");

  if (!code) return false;

  // redirect_uri must match exactly what was used in the authorization request
  const currentPath = window.location.pathname;
  const redirectUri = `http://app.localhost${currentPath}`;

  try {
    const tokenResponse = await fetch("http://app.localhost/login/realms/pallad/protocol/openid-connect/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: "pallad-frontend",
        code: code,
        redirect_uri: redirectUri,
      }),
    });

    if (tokenResponse.ok) {
      const tokens = await tokenResponse.json();
      localStorage.setItem("keycloak_token", tokens.access_token);
      if (tokens.refresh_token) {
        localStorage.setItem("keycloak_refresh_token", tokens.refresh_token);
      }
      return true;
    }
  } catch (e) {
    console.error("Keycloak token exchange failed:", e);
  }
  return false;
}

function hasKeycloakToken(): boolean {
  if (typeof window === "undefined") return false;
  const token = localStorage.getItem("keycloak_token");
  if (!token) return false;
  // Basic JWT expiry check
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MePayload | null>(null);
  const [keycloakAuthenticated, setKeycloakAuthenticated] = useState(false);

  const refresh = async () => {
    try {
      const data = await fetchMe();
      setMe(data);
    } catch {
      setMe(null);
    }
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      const keycloakHandled = await handleKeycloakCallback();
      if (keycloakHandled) {
        setKeycloakAuthenticated(true);
        setLoading(false);
        window.history.replaceState({}, "", window.location.pathname);
        return;
      }
      // Check if we already have a valid Keycloak token
      if (hasKeycloakToken()) {
        setKeycloakAuthenticated(true);
        setLoading(false);
        return;
      }
      await refresh();
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<AuthState>(() => {
    const isAuthenticated = keycloakAuthenticated || !!me?.authenticated;

    return {
      loading,
      isAuthenticated,
      me,
      refresh,
      login: async (email, password, rememberMe = true) => {
        const data = await loginAndFetchMe({ email, password, rememberMe });
        setMe(data);
      },
      logout: async () => {
        await logout();
        setMe(null);
      },
      logoutEverywhere: async () => {
        await logoutEverywhere();
        setMe(null);
      },
    };
  }, [loading, me, keycloakAuthenticated]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}