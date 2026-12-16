/** Zgoda na pomiar kliknięć i przewijania. Wybór zostaje w przeglądarce, serwer go nie zapisuje. */
export const CONSENT_KEY = 'spokojnyogon-zgoda';
export const CONSENT_DAYS = 180;
/** Zmiana wyboru w tej samej karcie. O innych kartach mówi zdarzenie `storage`. */
export const CONSENT_EVENT = 'spokojnyogon:zgoda';
export const CONSENT_OPEN_EVENT = 'spokojnyogon:ustawienia-zgody';

interface Consent {
  version: 1;
  measurement: boolean;
  expires: number;
}

/** `null`: nie ma ważnego wyboru, więc nie mierzymy. */
export function parseConsent(raw: string | null, now = Date.now()): Consent | null {
  try {
    const value = JSON.parse(raw ?? 'null') as Partial<Consent> | null;
    const valid = value?.version === 1 && typeof value.measurement === 'boolean' && typeof value.expires === 'number' && value.expires > now && value.expires <= now + CONSENT_DAYS * 86_400_000;
    return valid ? (value as Consent) : null;
  } catch {
    return null;
  }
}

export function readConsent(): Consent | null {
  try {
    return parseConsent(localStorage.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

/** Zwraca `false`, gdy przeglądarka nie pozwala zapisać wyboru. Wtedy nie mierzymy. */
export function saveConsent(measurement: boolean): boolean {
  let saved = true;
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ version: 1, measurement, expires: Date.now() + CONSENT_DAYS * 86_400_000 } satisfies Consent));
  } catch {
    saved = false;
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
  return saved;
}

/** Sygnał „nie śledź” ustawiony w przeglądarce traktujemy jak odmowę i nie pytamy drugi raz. */
export const refusesTracking = (): boolean => (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
