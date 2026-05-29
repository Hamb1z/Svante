import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { storage } from "@/src/utils/storage";

const API = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;

export type User = {
  id: string;
  email: string;
  name: string;
  username: string;
  bio?: string;
  avatar_b64?: string;
  age: number;
  gender?: string;
  has_vehicle: boolean;
  vehicle_info?: string;
  wallet_balance: number;
  rating_avg: number;
  rating_count: number;
};

type Ctx = {
  user: User | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (payload: SignUpPayload) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

export type SignUpPayload = {
  email: string; password: string; name: string; username: string;
  date_of_birth: string; gender: string; has_vehicle: boolean; vehicle_info: string;
};

const AuthCtx = createContext<Ctx | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const t = await storage.secureGet("authToken", "");
      if (t) {
        setToken(t);
        try {
          const res = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${t}` } });
          if (res.ok) setUser(await res.json());
          else { await storage.secureRemove("authToken"); setToken(null); }
        } catch {}
      }
      setLoading(false);
    })();
  }, []);

  async function signIn(email: string, password: string) {
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j?.detail || "Inloggning misslyckades");
    }
    const data = await res.json();
    await storage.secureSet("authToken", data.access_token);
    await storage.setItem("lastEmail", email);
    setToken(data.access_token);
    setUser(data.user);
  }

  async function signUp(p: SignUpPayload) {
    const res = await fetch(`${API}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      const detail = j?.detail;
      let msg = "Registrering misslyckades";
      if (Array.isArray(detail)) msg = detail.map((d: any) => d.msg).join(", ");
      else if (typeof detail === "string") msg = detail;
      throw new Error(msg);
    }
    const data = await res.json();
    await storage.secureSet("authToken", data.access_token);
    await storage.setItem("lastEmail", p.email);
    setToken(data.access_token);
    setUser(data.user);
  }

  async function signOut() {
    await storage.secureRemove("authToken");
    setToken(null);
    setUser(null);
  }

  async function refresh() {
    if (!token) return;
    const res = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setUser(await res.json());
  }

  return <AuthCtx.Provider value={{ user, token, loading, signIn, signUp, signOut, refresh }}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export async function apiFetch(token: string | null, path: string, opts: RequestInit = {}) {
  const headers: any = { "Content-Type": "application/json", ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...opts, headers });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    let msg = j?.detail || `Request failed (${res.status})`;
    if (Array.isArray(msg)) msg = msg.map((d: any) => d.msg).join(", ");
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return res.json();
}
