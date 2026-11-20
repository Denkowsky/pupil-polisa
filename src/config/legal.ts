/**
 * Dane administratora serwisu (RODO art. 13) — UZUPEŁNIJ przed publikacją.
 * Puste pola są renderowane jako "do uzupełnienia", a build wypisuje ostrzeżenie.
 */
export const LEGAL = {
  administrator: {
    /** Pełna nazwa podmiotu (firma z CEIDG/KRS) lub imię i nazwisko. */
    name: '',
    address: '',
    /** NIP; dla spółek także KRS. */
    taxId: '',
    email: '',
  },
  /** Data, od której obowiązuje bieżąca wersja polityki prywatności (RRRR-MM-DD). */
  privacyPolicyEffectiveFrom: '2026-11-20',
  /** Dostawca hostingu przetwarzający logi serwera. */
  hosting: {
    name: 'Cloudflare, Inc.',
    privacyUrl: 'https://www.cloudflare.com/privacypolicy/',
  },
} as const;

export function missingAdministratorFields(): string[] {
  return Object.entries(LEGAL.administrator)
    .filter(([, value]) => value.trim() === '')
    .map(([key]) => key);
}
