'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Notice } from '@/components/ui/notice';
import type { AdminIdentity } from '@/lib/admin';
import { ApiError } from './api';

interface Panel {
  user: AdminIdentity | null;
  /** Odświeża dane zalogowanej osoby, np. po włączeniu MFA. */
  reload: () => Promise<void>;
  /** Sesja wygasła albo ktoś zablokował konto: wracamy do logowania. */
  onSignedOut: () => void;
}

export const PanelContext = createContext<Panel>({ user: null, reload: async () => {}, onSignedOut: () => {} });
export const usePanel = () => useContext(PanelContext);

/** Jedna operacja naraz, z komunikatem o wyniku. */
export function useTask() {
  const { user, onSignedOut } = usePanel();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const signedIn = user !== null;

  const run = useCallback(
    async (operation: () => Promise<void>, message = ''): Promise<boolean> => {
      setBusy(true);
      setError('');
      setSuccess('');
      try {
        await operation();
        setSuccess(message);
        return true;
      } catch (cause) {
        if (signedIn && cause instanceof ApiError && cause.status === 401) onSignedOut();
        else setError(cause instanceof Error ? cause.message : 'Nie udało się wykonać operacji.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [onSignedOut, signedIn],
  );
  /** Komunikat po operacji wykonanej w oknie, które już się zamknęło. */
  const announce = useCallback((message: string) => {
    setError('');
    setSuccess(message);
  }, []);
  return { busy, error, success, run, announce };
}

/** Dane pobierane po otwarciu zakładki, z możliwością ponowienia. */
export function useLoaded<T>(load: () => Promise<T>) {
  const { busy, error, run } = useTask();
  const [data, setData] = useState<T | null>(null);
  const loader = useRef(load);
  const reload = useCallback(() => run(async () => setData(await loader.current())), [run]);
  useEffect(() => void reload(), [reload]);
  return { data, busy, error, reload };
}

export function TaskMessages({ error, success }: { error?: string; success?: string }) {
  return (
    <>
      {error && <Notice tone="ostrzezenie" live>{error}</Notice>}
      {success && <Notice tone="sukces" live>{success}</Notice>}
    </>
  );
}
