'use client';
import { useCallback, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PasswordField } from '@/components/ui/password-field';
import { useFormErrors, type Rules } from '@/components/ui/use-form-errors';
import { PASSWORD_MAX } from '@/lib/admin';
import { ApiError, api } from './api';
import { TaskMessages, usePanel, useTask } from './panel-context';

interface Enrollment { secret: string; qr: string }

export function SecurityView() {
  const { user, reload } = usePanel();
  const { busy, error, run } = useTask();
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [recovery, setRecovery] = useState<string[]>([]);
  const enrolling = enrollment !== null;

  const rules = useMemo<Rules>(
    () => ({
      password: (v) => (v ? undefined : 'Wpisz swoje hasło.'),
      ...(enrolling && { code: (v: string) => (/^\d{6}$/.test(v) ? undefined : 'Wpisz 6 cyfr z aplikacji, np. 123456.') }),
    }),
    [enrolling],
  );
  const submit = useCallback(
    (data: FormData) => void run(async () => {
      const password = data.get('password');
      if (!enrolling) {
        setEnrollment(await api<Enrollment>('security', { action: 'enroll', password }));
        return;
      }
      try {
        setRecovery((await api<{ recoveryCodes: string[] }>('security', { action: 'confirm', password, code: data.get('code') })).recoveryCodes);
      } catch (cause) {
        if (cause instanceof ApiError && cause.status === 410) setEnrollment(null);
        throw cause;
      }
      setEnrollment(null);
      await reload();
    }),
    [enrolling, reload, run],
  );
  const { errors, announcement, formProps } = useFormErrors(rules, submit);

  return (
    <Card className="max-w-[720px]">
      <h2 className="text-[20px]! leading-[26px]!">Logowanie dwuetapowe (MFA)</h2>
      <p className="mt-2">Oprócz hasła podajesz kod z aplikacji w telefonie, np. Google Authenticator, Microsoft Authenticator albo 1Password.</p>
      <div className="mt-5 grid gap-5">
        {user?.mfaEnabled ? (
          <>
            <Notice tone="sukces">MFA jest włączone na Twoim koncie.</Notice>
            {recovery.length > 0 && (
              <div className="rounded-pole bg-morela p-5" role="status">
                <h3>Zapisz kody zapasowe</h3>
                <p className="mt-1 text-[16px] leading-6">Każdy działa raz, zamiast kodu z telefonu. Pokazujemy je tylko teraz, więc zapisz je w bezpiecznym miejscu.</p>
                <ul className="mt-4 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">{recovery.map((code) => <li key={code}><code className="text-[17px] tracking-wide">{code}</code></li>)}</ul>
                <div className="mt-5"><Button onClick={() => setRecovery([])}>Kody zapisane</Button></div>
              </div>
            )}
          </>
        ) : (
          <form className="grid gap-5" {...formProps}>
            <TaskMessages error={error} />
            <PasswordField id="current-password" label="Twoje hasło" name="password" autoComplete="current-password" maxLength={PASSWORD_MAX} required error={errors.password} />
            {enrollment && (
              <div className="grid gap-5 border-t border-linia pt-5 sm:grid-cols-[220px_1fr]">
                {/* eslint-disable-next-line @next/next/no-img-element -- obraz data: z serwera, nie ma czego optymalizować */}
                <img src={enrollment.qr} width={220} height={220} className="rounded-pole border border-linia" alt="Kod QR do zeskanowania w aplikacji uwierzytelniającej" />
                <div className="grid content-start gap-4">
                  <div>
                    <h3>1. Zeskanuj kod QR</h3>
                    <p className="mt-1 text-[16px] leading-6">Nie możesz zeskanować? Wpisz w aplikacji ten klucz:</p>
                    <code className="mt-1 block text-[16px] leading-6 break-all">{enrollment.secret}</code>
                  </div>
                  <div>
                    <h3 className="mb-2">2. Przepisz kod z aplikacji</h3>
                    <TextField id="code" label="Kod z aplikacji" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={errors.code} />
                  </div>
                </div>
              </div>
            )}
            <div><Button type="submit" busy={busy}>{enrollment ? 'Włącz MFA' : 'Pokaż kod QR'}</Button></div>
            <p aria-live="polite" className="sr-only">{announcement}</p>
          </form>
        )}
        <p className="drobny">Włączenie MFA wylogowuje Twoje pozostałe sesje. Na stronie produkcyjnej MFA jest potrzebne do publikowania i zarządzania zespołem. Kod QR jest ważny 10 minut.</p>
      </div>
    </Card>
  );
}
