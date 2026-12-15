'use client';
import { useCallback, useRef, useState, type FocusEvent, type FormEvent } from 'react';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export type Rules = Record<string, (value: string) => string | undefined>;

const isControl = (el: EventTarget | null): el is Control =>
  el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

/**
 * Walidacja po wyjściu z pola (jeśli było edytowane), czyszczenie błędu w trakcie poprawiania,
 * a po nieudanym wysłaniu fokus na pierwszym błędnym polu.
 */
export function useFormErrors(rules: Rules, onValid: (data: FormData) => void) {
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [announcement, setAnnouncement] = useState('');
  const edited = useRef(new Set<string>());

  const check = useCallback((name: string, value: string) => rules[name]?.(value.trim()), [rules]);

  const onInput = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      const el = event.target;
      if (!isControl(el)) return;
      edited.current.add(el.name);
      if (!check(el.name, el.value)) {
        setErrors((old) => (old[el.name] ? { ...old, [el.name]: undefined } : old));
        setAnnouncement('');
      }
    },
    [check],
  );

  const onBlur = useCallback(
    (event: FocusEvent<HTMLFormElement>) => {
      const el: EventTarget = event.target;
      if (!isControl(el) || !edited.current.has(el.name)) return;
      const error = check(el.name, el.value);
      setErrors((old) => ({ ...old, [el.name]: error }));
      if (error) setAnnouncement(error);
    },
    [check],
  );

  const onSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      const next = Object.fromEntries(Object.keys(rules).map((name) => [name, check(name, String(data.get(name) ?? ''))]));
      setErrors(next);
      const first = Object.keys(rules).find((name) => next[name]);
      if (first) {
        const el = form.elements.namedItem(first);
        if (isControl(el as EventTarget | null)) (el as Control).focus();
        return;
      }
      onValid(data);
    },
    [check, onValid, rules],
  );

  return { errors, announcement, formProps: { noValidate: true, onInput, onBlur, onSubmit } };
}
