'use client';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import { ACTION_LABELS, type AuditEntry } from '@/lib/admin';
import { api } from './api';
import { TaskMessages, useLoaded } from './panel-context';

const time = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Warsaw' });

export function AuditView() {
  const { data: logs, busy, error, reload } = useLoaded(async () => (await api<{ logs: AuditEntry[] }>('audit')).logs);
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[20px]! leading-[26px]!">Ostatnie 100 zdarzeń</h2>
        <Button variant="drugi" size="maly" onClick={() => void reload()} busy={busy} busyLabel="Wczytuję…"><RefreshCw size={16} aria-hidden />Odśwież</Button>
      </div>
      <TaskMessages error={error} />
      {!logs && busy && <LoadingRows rows={5} label="Wczytuję historię zmian" />}
      {logs?.length === 0 && <EmptyState title="Nie ma jeszcze żadnych zdarzeń">Pojawią się tu logowania i zmiany zapisane w panelu.</EmptyState>}
      {logs && logs.length > 0 && (
        <ol>
          {logs.map((log) => (
            <li key={log.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 border-t border-linia py-3 text-[16px] leading-6">
              <div className="min-w-0">
                <p className="font-semibold">{ACTION_LABELS[log.action] ?? log.action}{log.name && `: ${log.name}`}</p>
                <p className="drobny">{log.actor ?? 'System'}{log.revision !== null && `, wersja ${log.revision}`}</p>
              </div>
              <time className="drobny" dateTime={log.createdAt}>{time.format(new Date(log.createdAt))}</time>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
