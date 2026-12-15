import { CircleAlert } from 'lucide-react';
import { useId, type ComponentProps, type ReactNode } from 'react';

export interface Common {
  label: string;
  hint?: string;
  /** Mówi, co wpisać: „Podaj wiek psa w latach, np. 4.” */
  error?: string;
}

export function Frame({ id, label, hint, error, required, children }: Common & { id: string; required?: boolean; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[14px] leading-5 text-lupek">
        {label}
        {required === false && ' (opcjonalnie)'}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="drobny mt-1.5">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-[14px] leading-5 font-semibold text-czerwien">
          <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}

/** Opis błędu podpinamy tylko wtedy, gdy jest widoczny: czytniki odczytują też ukryty tekst z aria-describedby. */
export const aria = (id: string, { hint, error }: Common) => ({
  'aria-invalid': error ? true : false,
  'aria-describedby': [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
});

type Own<T extends 'input' | 'select' | 'textarea'> = Common & Omit<ComponentProps<T>, 'id' | 'className'> & { id?: string };

export function TextField({ label, hint, error, id, ...rest }: Own<'input'>) {
  const auto = useId();
  const key = id ?? auto;
  return (
    <Frame id={key} label={label} hint={hint} error={error} required={rest.required}>
      <input id={key} className="pole" {...aria(key, { label, hint, error })} {...rest} />
    </Frame>
  );
}

export function SelectField({ label, hint, error, id, children, ...rest }: Own<'select'>) {
  const auto = useId();
  const key = id ?? auto;
  return (
    <Frame id={key} label={label} hint={hint} error={error} required={rest.required}>
      <select id={key} className="pole" {...aria(key, { label, hint, error })} {...rest}>
        {children}
      </select>
    </Frame>
  );
}

export function TextAreaField({ label, hint, error, id, ...rest }: Own<'textarea'>) {
  const auto = useId();
  const key = id ?? auto;
  return (
    <Frame id={key} label={label} hint={hint} error={error} required={rest.required}>
      <textarea id={key} className="pole" {...aria(key, { label, hint, error })} {...rest} />
    </Frame>
  );
}
