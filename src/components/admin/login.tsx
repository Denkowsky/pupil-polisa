'use client';
import Link from 'next/link';
import { useCallback, useMemo } from 'react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { PasswordField } from '@/components/ui/password-field';
import { useFormErrors, type Rules } from '@/components/ui/use-form-errors';
import { PASSWORD_MAX, PASSWORD_MIN, emailSchema, nameSchema, newPasswordSchema } from '@/lib/admin';
import { api } from './api';
import { TaskMessages, useTask } from './panel-context';

export const emailRule = (v: string) => (emailSchema.safeParse(v).success ? undefined : 'Podaj adres e-mail, np. ania@spokojnyogon.pl.');
export const nameRule = (v: string) => (nameSchema.safeParse(v).success ? undefined : 'Podaj nazwę, od 2 do 80 znaków.');
export const newPasswordRule = (v: string) => (newPasswordSchema.safeParse(v).success ? undefined : `Hasło musi mieć co najmniej ${PASSWORD_MIN} znaków.`);

function Frame({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <main id="tresc" tabIndex={-1} className="mx-auto w-full max-w-[460px] px-4 py-10 outline-none md:py-16">
      <Link href="/" className="inline-block rounded-etykieta"><Logo width={200} label="SpokojnyOgon, strona główna" /></Link>
      <h1 className="mt-8 md:text-[34px]! md:leading-[38px]!">{title}</h1>
      <p className="mt-2 text-lupek">{lead}</p>
      <div className="mt-6">{children}</div>
    </main>
  );
}

export function PanelUnavailable({ error, busy, onRetry }: { error: string; busy: boolean; onRetry: () => void }) {
  return (
    <Frame title="Panel jest niedostępny" lead="Nie udało się połączyć z bazą danych panelu.">
      <div className="grid gap-5"><TaskMessages error={error} /><div><Button onClick={onRetry} busy={busy} busyLabel="Łączę…">Spróbuj ponownie</Button></div></div>
    </Frame>
  );
}

export function Login({ notice, onDone }: { notice?: string; onDone: () => Promise<void> }) {
  const { busy, error, run } = useTask();
  const rules = useMemo<Rules>(() => ({ email: emailRule, password: (v) => (v ? undefined : 'Wpisz hasło.') }), []);
  const submit = useCallback(
    (data: FormData) => void run(async () => {
      await api('auth', { action: 'login', email: data.get('email'), password: data.get('password'), code: data.get('code') });
      await onDone();
    }),
    [onDone, run],
  );
  const { errors, announcement, formProps } = useFormErrors(rules, submit);
  return (
    <Frame title="Zaloguj się do panelu" lead="Zarządzaj ofertami, treściami i zespołem.">
      <Card>
        <form className="grid gap-5" {...formProps}>
          <TaskMessages error={error || notice || ''} />
          <TextField id="email" label="Adres e-mail" name="email" type="email" autoComplete="username" spellCheck={false} maxLength={120} enterKeyHint="next" required error={errors.email} />
          <PasswordField id="current-password" label="Hasło" name="password" autoComplete="current-password" maxLength={PASSWORD_MAX} enterKeyHint="next" required error={errors.password} />
          <TextField id="code" label="Kod MFA lub kod zapasowy" hint="Zostaw puste, jeśli na tym koncie nie ma jeszcze MFA." name="code" autoComplete="one-time-code" autoCapitalize="off" spellCheck={false} maxLength={32} enterKeyHint="go" />
          <Button type="submit" busy={busy}>Zaloguj się</Button>
          <p aria-live="polite" className="sr-only">{announcement}</p>
        </form>
      </Card>
    </Frame>
  );
}

export function Setup({ allowed, onDone }: { allowed: boolean; onDone: () => Promise<void> }) {
  const { busy, error, run } = useTask();
  const rules = useMemo<Rules>(() => ({ displayName: nameRule, email: emailRule, password: newPasswordRule }), []);
  const submit = useCallback(
    (data: FormData) => void run(async () => {
      await api('auth', { action: 'bootstrap', displayName: data.get('displayName'), email: data.get('email'), password: data.get('password') });
      await onDone();
    }),
    [onDone, run],
  );
  const { errors, announcement, formProps } = useFormErrors(rules, submit);
  if (!allowed) {
    return (
      <Frame title="Panel czeka na pierwsze konto" lead="Ze względów bezpieczeństwa pierwszego administratora dodasz tylko ze swojego komputera.">
        <Card><p>Uruchom projekt lokalnie z adresem tej samej bazy danych i otwórz stronę /admin/. Kolejne osoby dodasz już tutaj.</p></Card>
      </Frame>
    );
  }
  return (
    <Frame title="Utwórz pierwsze konto" lead="To konto dostanie rolę Administrator. Kolejne osoby dodasz w zakładce Użytkownicy.">
      <Card>
        <form className="grid gap-5" {...formProps}>
          <TaskMessages error={error} />
          <TextField id="name" label="Twoje imię lub nazwa" name="displayName" autoComplete="name" maxLength={80} required error={errors.displayName} />
          <TextField id="email" label="Adres e-mail" name="email" type="email" autoComplete="username" spellCheck={false} maxLength={120} required error={errors.email} />
          <PasswordField id="new-password" label="Hasło" hint={`Co najmniej ${PASSWORD_MIN} znaków.`} name="password" autoComplete="new-password" maxLength={PASSWORD_MAX} required error={errors.password} />
          <Button type="submit" busy={busy}>Utwórz konto</Button>
          <p aria-live="polite" className="sr-only">{announcement}</p>
        </form>
      </Card>
    </Frame>
  );
}
