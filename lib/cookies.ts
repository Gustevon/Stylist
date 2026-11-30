export type CookieConsent = {
  essential: true;
  interfacePreferences: boolean;
  metricsCommunity: boolean;
};

export const CONSENT_COOKIE_NAME = "stylist_cookie_consent";
export const UI_PREFERENCES_COOKIE_NAME = "stylist_ui_preferences";
export const SERVER_CONSENT_SNAPSHOT = "__server_consent_snapshot__";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;
const CONSENT_CHANGE_EVENT = "stylist:cookie-consent-change";

export function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;

  const cookiePrefix = `${encodeURIComponent(name)}=`;
  const cookie = document.cookie
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(cookiePrefix));

  if (!cookie) return null;

  try {
    return decodeURIComponent(cookie.slice(cookiePrefix.length));
  } catch {
    return null;
  }
}

export function setCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;

  const secure = window.location.protocol === "https:" || process.env.NODE_ENV === "production";
  const attributes = [
    "Path=/",
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}`,
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
  ].join("; ");

  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; ${attributes}`;
  if (name === CONSENT_COOKIE_NAME) {
    window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
  }
}

export function removeCookie(name: string): void {
  if (typeof document === "undefined") return;

  const secure = window.location.protocol === "https:" || process.env.NODE_ENV === "production";
  const attributes = ["Path=/", "Max-Age=0", "SameSite=Lax", ...(secure ? ["Secure"] : [])].join("; ");

  document.cookie = `${encodeURIComponent(name)}=; ${attributes}`;
  if (name === CONSENT_COOKIE_NAME) {
    window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
  }
}

export function parseCookieConsent(value: string | null): CookieConsent | null {
  if (!value) return null;

  const [version, interfaceValue, metricsValue, ...extraValues] = value.split("|");
  if (
    version !== "v1"
    || !["0", "1"].includes(interfaceValue)
    || !["0", "1"].includes(metricsValue)
    || extraValues.length > 0
  ) {
    return null;
  }

  return {
    essential: true,
    interfacePreferences: interfaceValue === "1",
    metricsCommunity: metricsValue === "1",
  };
}

export function getConsentCookieSnapshot(): string {
  return getCookie(CONSENT_COOKIE_NAME) ?? "";
}

export function getServerConsentCookieSnapshot(): string {
  return SERVER_CONSENT_SNAPSHOT;
}

export function subscribeToConsentCookie(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(CONSENT_CHANGE_EVENT, callback);
  return () => window.removeEventListener(CONSENT_CHANGE_EVENT, callback);
}

export function readCookieConsent(): CookieConsent | null {
  return parseCookieConsent(getCookie(CONSENT_COOKIE_NAME));
}

export function writeCookieConsent(consent: CookieConsent): void {
  const value = `v1|${consent.interfacePreferences ? "1" : "0"}|${consent.metricsCommunity ? "1" : "0"}`;
  setCookie(CONSENT_COOKIE_NAME, value);
}
