const AUTH_COOKIE_NAME = "adss_pos_auth";
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

export function hashPosPassword(password: string): string {
  // Lightweight deterministic token so the raw password isn't stored in cookies
  let hash = 5381;
  const input = `adss-pos:${password}`;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
  }
  return `v1_${(hash >>> 0).toString(36)}`;
}

export function getAuthCookie(): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${AUTH_COOKIE_NAME}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function setAuthCookie(password: string): void {
  if (typeof document === "undefined") return;
  const token = encodeURIComponent(hashPosPassword(password));
  document.cookie = `${AUTH_COOKIE_NAME}=${token}; path=/; max-age=${THIRTY_DAYS_SECONDS}; SameSite=Lax`;
}

export function clearAuthCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export function isAuthCookieValid(expectedPassword: string): boolean {
  const token = getAuthCookie();
  if (!token) return false;
  return token === hashPosPassword(expectedPassword || "password");
}
