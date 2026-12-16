import { z } from 'zod';

/** Typy i reguły wspólne dla przeglądarki i serwera. */
export type AdminRole = 'admin' | 'editor';
export interface AdminIdentity {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  mfaEnabled: boolean;
}
export interface TeamMember extends AdminIdentity {
  disabled: boolean;
}
export interface AuditEntry {
  id: string;
  action: string;
  actor: string | null;
  name: string | null;
  revision: number | null;
  createdAt: string;
}
export interface AuthState {
  user: AdminIdentity | null;
  needsSetup: boolean;
  setupAllowed: boolean;
}

export const ROLE_LABELS: Record<AdminRole, string> = { admin: 'Administrator', editor: 'Redaktor' };
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

export const emailSchema = z.string().trim().toLowerCase().max(120).pipe(z.email());
export const nameSchema = z.string().trim().min(2).max(80);
export const newPasswordSchema = z.string().min(PASSWORD_MIN).max(PASSWORD_MAX);

export const ACTION_LABELS: Record<string, string> = {
  'auth.bootstrap': 'Utworzono pierwsze konto administratora',
  'auth.login': 'Zalogowano do panelu',
  'auth.mfa_enabled': 'Włączono MFA',
  'auth.recovery_used': 'Użyto kodu zapasowego',
  'offer.created': 'Dodano ofertę',
  'offer.updated': 'Zapisano szkic oferty',
  'offer.published': 'Opublikowano ofertę',
  'offer.archived': 'Wycofano ofertę',
  'offer.seeded': 'Przeniesiono ofertę do bazy',
  'import.previewed': 'Sprawdzono paczkę ofert',
  'import.applied': 'Zapisano szkice z paczki',
  'partner_sync.previewed': 'Sprawdzono ofertę sieci partnerskiej',
  'partner_sync.scheduled': 'Automatycznie sprawdzono sieć partnerską',
  'partner_sync.failed': 'Nie udało się sprawdzić sieci partnerskiej',
  'partner_sync.applied': 'Zapisano oferty z sieci partnerskiej',
  'content.updated': 'Zmieniono treści',
  'media.uploaded': 'Dodano obraz do biblioteki',
  'media.assigned': 'Zmieniono obraz na stronie',
  'media.deleted': 'Usunięto obraz z biblioteki',
  'theme.updated': 'Zmieniono kolory strony',
  'theme.reset': 'Przywrócono domyślne kolory',
  'blog.created': 'Utworzono wpis w Poradniku',
  'blog.updated': 'Zapisano wpis w Poradniku',
  'blog.published': 'Opublikowano wpis w Poradniku',
  'blog.scheduled': 'Zaplanowano wpis w Poradniku',
  'blog.unpublished': 'Cofnięto publikację wpisu',
  'blog.archived': 'Przeniesiono wpis do archiwum',
  'blog.restored': 'Przywrócono wpis z archiwum',
  'blog.deleted': 'Usunięto wpis z Poradnika',
  'blog.imported': 'Zaimportowano wpis z kodu',
  'seo.synced': 'Pobrano dane z wyszukiwarek',
  'seo.failed': 'Nie udało się pobrać danych z wyszukiwarek',
  'user.created': 'Dodano użytkownika',
  'user.disabled': 'Zablokowano użytkownika',
  'user.enabled': 'Odblokowano użytkownika',
};
