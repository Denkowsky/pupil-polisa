'use client';
import { Check, Lock } from 'lucide-react';
import { useCallback, useMemo, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';
import { PasswordField } from '@/components/ui/password-field';
import { LoadingRows } from '@/components/ui/states';
import { useFormErrors, type Rules } from '@/components/ui/use-form-errors';
import { PASSWORD_MAX, PASSWORD_MIN, ROLE_LABELS, type TeamMember } from '@/lib/admin';
import { api } from './api';
import { emailRule, nameRule, newPasswordRule } from './login';
import { TaskMessages, useLoaded, usePanel, useTask } from './panel-context';

export function UsersView() {
  const { user } = usePanel();
  const team = useLoaded(async () => (await api<{ users: TeamMember[] }>('users')).users);
  const access = useTask();
  return (
    <div className="grid gap-5">
      <Card>
        <h2 className="text-[20px]! leading-[26px]!">Zespół</h2>
        <div className="mt-3 grid gap-3">
          <TaskMessages error={team.error || access.error} success={access.success} />
          {team.error && <div><Button variant="drugi" onClick={() => void team.reload()} busy={team.busy}>Spróbuj ponownie</Button></div>}
        </div>
        {!team.data && team.busy && <LoadingRows label="Wczytuję zespół" />}
        {team.data && (
          <ul className="mt-3">
            {team.data.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-linia py-3.5">
                <div className="min-w-0 grow basis-[260px]">
                  <p className="font-semibold">{member.displayName}{member.id === user?.id && <span className="font-normal text-lupek"> (Ty)</span>}</p>
                  <p className="drobny break-all">{member.email}</p>
                  <p className="drobny">{ROLE_LABELS[member.role]}, MFA {member.mfaEnabled ? 'włączone' : 'wyłączone'}</p>
                </div>
                <Badge tone={member.disabled ? 'jasna' : 'srebro'}>{member.disabled ? <Lock size={16} aria-hidden /> : <Check size={16} aria-hidden />}{member.disabled ? 'Konto zablokowane' : 'Konto aktywne'}</Badge>
                <div className="sm:w-[132px]">
                  {member.id !== user?.id && (
                    <Button
                      variant="drugi"
                      size="maly"
                      busy={access.busy}
                      onClick={() => void access.run(async () => {
                        await api('users', { action: 'toggle', id: member.id, disabled: !member.disabled });
                        await team.reload();
                      }, `${member.disabled ? 'Odblokowano' : 'Zablokowano'} konto: ${member.displayName}.`)}
                    >
                      {member.disabled ? 'Odblokuj' : 'Zablokuj'}<span className="sr-only">: {member.displayName}</span>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {team.data && <AddUser onAdded={team.reload} />}
    </div>
  );
}

function AddUser({ onAdded }: { onAdded: () => Promise<boolean> }) {
  const form = useRef<HTMLFormElement>(null);
  const { busy, error, success, run } = useTask();
  const rules = useMemo<Rules>(() => ({ displayName: nameRule, email: emailRule, password: newPasswordRule }), []);
  const submit = useCallback(
    (data: FormData) => void run(async () => {
      await api('users', { action: 'create', ...Object.fromEntries(data) });
      form.current?.reset();
      await onAdded();
    }, `Dodano konto: ${String(data.get('displayName')).trim()}.`),
    [onAdded, run],
  );
  const { errors, announcement, formProps } = useFormErrors(rules, submit);
  return (
    <Card>
      <h2 className="text-[20px]! leading-[26px]!">Dodaj użytkownika</h2>
      <form ref={form} className="mt-4 grid gap-5" autoComplete="off" {...formProps}>
        <TaskMessages error={error} success={success} />
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <TextField id="new-name" label="Imię lub nazwa" name="displayName" autoComplete="off" maxLength={80} required error={errors.displayName} />
          <TextField id="new-email" label="Adres e-mail" name="email" type="email" autoComplete="off" maxLength={120} required error={errors.email} />
          <PasswordField id="new-password" label="Hasło" hint={`Co najmniej ${PASSWORD_MIN} znaków. Przekaż je tej osobie bezpiecznym kanałem.`} name="password" autoComplete="new-password" maxLength={PASSWORD_MAX} required error={errors.password} />
          <SelectField id="new-role" label="Rola" name="role" defaultValue="editor" hint="Redaktor zapisuje szkice. Administrator publikuje i zarządza zespołem.">
            <option value="editor">{ROLE_LABELS.editor}</option>
            <option value="admin">{ROLE_LABELS.admin}</option>
          </SelectField>
        </div>
        <div><Button type="submit" busy={busy}>Dodaj użytkownika</Button></div>
        <p aria-live="polite" className="sr-only">{announcement}</p>
      </form>
    </Card>
  );
}
