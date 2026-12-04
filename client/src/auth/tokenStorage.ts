const TOKEN_STORAGE_KEY = "infrapulse_access_token";

export const AUTH_EXPIRED_EVENT = "infrapulse:auth-expired";

export function getAccessToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string): void {
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function clearAccessToken(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function notifyAuthExpired(message?: string): void {
  window.dispatchEvent(
    new CustomEvent(AUTH_EXPIRED_EVENT, {
      detail: { message: message ?? "Session expired. Please sign in again." },
    })
  );
}

