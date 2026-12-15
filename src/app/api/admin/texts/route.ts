import { z } from 'zod';
import { TEXT_ENTRIES, textEntry, textProblem } from '@/config/texts';
import { database } from '@/db/client';
import { plural } from '@/lib/format';
import { audit, requireAdmin } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { currentValues, refreshSite, saveValues, textId, valueHistory } from '@/server/site-values';

const key = z.string().refine((k) => textEntry(k) !== undefined);
const input = z
  .object({ action: z.literal('save'), changes: z.array(z.object({ key, version: z.int().min(0), value: z.string().max(5000).nullable() }).strict()).min(1).max(TEXT_ENTRIES.length) })
  .strict();

export const GET = route(async (request) => {
  await requireAdmin();
  const wanted = new URL(request.url).searchParams.get('key');
  if (wanted !== null) return json({ history: await valueHistory(textId(key.parse(wanted))) });
  const saved = (await currentValues()).filter((v) => v.key.startsWith('tekst:'));
  return json({ values: Object.fromEntries(saved.map((v) => [v.key.slice(6), { value: v.value, version: v.version }])) });
});

/** Zapis od razu zmienia stronę. Mogą to robić obie role, tak jak w jasnyportfel.pl. */
export const POST = route(async (request) => {
  checkOrigin(request);
  const user = await requireAdmin();
  const { changes } = await readInput(request, input, 1_048_576);
  if (new Set(changes.map((c) => c.key)).size !== changes.length) throw new HttpError(400, 'To samo pole jest w zapisie dwa razy.');
  const ready = changes.map((c) => {
    const entry = textEntry(c.key)!;
    const value = c.value?.replace(/\r\n?/g, '\n').trim() ?? null;
    const problem = value !== null && textProblem(entry, value);
    if (problem) throw new HttpError(400, `${entry.label}: ${problem}`);
    return { key: textId(c.key), version: c.version, value: value === entry.default ? null : value };
  });
  await database().transaction(async (tx) => {
    await saveValues(tx, ready, user.id);
    const labels = changes.map((c) => textEntry(c.key)!.label);
    const rest = labels.length - 3;
    await audit(tx, user.id, 'content.updated', { name: labels.slice(0, 3).join(', ') + (rest > 0 ? ` i ${rest} ${plural(rest, ['inne pole', 'inne pola', 'innych pól'])}` : '') });
  });
  refreshSite();
  return json({ saved: ready.length });
});
