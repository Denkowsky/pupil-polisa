'use client';
import { useId, useState, type ComponentProps } from 'react';
import { Frame, aria, type Common } from '@/components/ui/field';

type Props = Common & Omit<ComponentProps<'input'>, 'id' | 'className' | 'type'> & { id?: string };

/** Hasło z możliwością podejrzenia tego, co wpisujesz. Wklejanie działa normalnie. */
export function PasswordField({ label, hint, error, id, ...rest }: Props) {
  const auto = useId();
  const key = id ?? auto;
  const [visible, setVisible] = useState(false);
  return (
    <Frame id={key} label={label} hint={hint} error={error} required={rest.required}>
      <div className="relative">
        <input id={key} type={visible ? 'text' : 'password'} className="pole pr-24!" spellCheck={false} autoCapitalize="off" {...aria(key, { label, hint, error })} {...rest} />
        <button type="button" className="absolute inset-y-0 right-1.5 my-auto h-9 rounded-full px-3 text-[14px] font-semibold text-szary underline underline-offset-[3px]" aria-pressed={visible} aria-controls={key} onClick={() => setVisible(!visible)}>
          {visible ? 'Ukryj' : 'Pokaż'}<span className="sr-only"> hasło</span>
        </button>
      </div>
    </Frame>
  );
}
