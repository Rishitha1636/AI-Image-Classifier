import { createContext, useContext, useEffect, useState, useCallback } from "react";

export interface StoredUser {
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

export interface SessionUser {
  email: string;
  name: string;
}

interface AuthContextValue {
  user: SessionUser | null;
  isReady: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const USERS_KEY = "classifier-users";
const SESSION_KEY = "classifier-session";

// Lightweight, deterministic hashing using Web Crypto SHA-256. This is NOT
// production-grade auth — accounts live entirely in this browser's storage.
// We use it to keep demo passwords from sitting around in cleartext, not as
// a real security boundary.
async function hash(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } else {
    // Fallback for non-secure contexts (e.g., HTTP over IP) where crypto.subtle is undefined
    let h = 0xdeadbeef;
    for (let i = 0; i < input.length; i++) {
        h = Math.imul(h ^ input.charCodeAt(i), 2654435761);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507) ^ Math.imul(h >>> 13, 3266489909);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}

function readUsers(): Record<string, StoredUser> {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch {
    return {};
  }
}

function writeUsers(users: Record<string, StoredUser>) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isReady: false,
  signIn: async () => {},
  register: async () => {},
  signOut: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.email === "string" && typeof parsed.name === "string") {
          setUser({ email: parsed.email, name: parsed.name });
        }
      }
    } catch {
      // ignore parse errors
    }
    setIsReady(true);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const normalized = email.trim().toLowerCase();
    const users = readUsers();
    const stored = users[normalized];
    if (!stored) {
      throw new Error("No account found with that email.");
    }
    const passwordHash = await hash(password);
    if (passwordHash !== stored.passwordHash) {
      throw new Error("That password doesn't match.");
    }
    const session: SessionUser = { email: stored.email, name: stored.name };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    setUser(session);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const trimmedName = name.trim();
    const normalized = email.trim().toLowerCase();
    if (!trimmedName) throw new Error("Please enter your name.");
    if (!normalized.includes("@")) throw new Error("That doesn't look like an email.");
    if (password.length < 6) throw new Error("Use at least 6 characters for your password.");

    const users = readUsers();
    if (users[normalized]) {
      throw new Error("An account with that email already exists. Try signing in.");
    }
    const passwordHash = await hash(password);
    const stored: StoredUser = {
      email: normalized,
      name: trimmedName,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    users[normalized] = stored;
    writeUsers(users);
    const session: SessionUser = { email: stored.email, name: stored.name };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    setUser(session);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isReady, signIn, register, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
