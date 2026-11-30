export type ExpoRole =
  | "customer"
  | "business"
  | "admin"
  | "agent"
  | "consultant"
  | "account_manager"
  | "partner";

export interface ExpoUser {
  name: string;
  email: string;
  role: ExpoRole;
}

const STORAGE_KEY = "expo_user";
const TOKEN_KEY = "expo_token";

export function getStoredUser(): ExpoUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredUser(user: ExpoUser): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  } catch (e) {
    console.error("Failed to persist user session", e);
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch (e) {
    console.error("Failed to persist access token", e);
  }
}

export function setStoredSession(user: ExpoUser, token: string): void {
  setStoredUser(user);
  setStoredToken(token);
}

export function clearStoredUser(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TOKEN_KEY);
  } catch (e) {
    console.error("Failed to clear user session", e);
  }
}

export function isUserAuthenticated(): boolean {
  return getStoredUser() !== null;
}
