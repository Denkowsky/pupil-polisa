import { z } from 'zod';
import { database } from '@/db/client';
import { HEX, THEME_COLORS, onlyChanged, palette, type Theme } from '@/lib/theme';
import { audit, requireAdmin } from '@/server/admin-auth';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { THEME_KEY, currentValues, refreshSite, saveValues, valueHistory } from '@/server/site-values';

const colors = z.object(Object.fromEntries(THEME_COLORS.map(({ id }) => [id, z.string().regex(HEX).optional()]))).strict();
const version = z.int().min(0);
const input = z.discriminatedUnion('action', [z.object({ action: z.literal('save'), version, colors }), z.object({ action: z.literal('reset'), version })]);

async function state() {
  const saved = (await currentValues()).find((v) => v.key === THEME_KEY);
  return { version: saved?.version ?? 0, theme: (saved?.value ?? {}) as Theme, history: await valueHistory(THEME_KEY) };
}

export const GET = route(async () => {
  await requireAdmin();
  return json(await state());
});

export const POST = route(async (request) => {
  checkOrigin(request);
  const user = await requireAdmin('admin');
  const data = await readInput(request, input);
  const theme = data.action === 'save' ? onlyChanged(palette(data.colors as Theme)) : {};
  const changed = Object.keys(theme).length;
  await database().transaction(async (tx) => {
    await saveValues(tx, [{ key: THEME_KEY, version: data.version, value: changed > 0 ? theme : null }], user.id);
    const names = THEME_COLORS.filter(({ id }) => theme[id]).map(({ label }) => label.toLowerCase());
    await audit(tx, user.id, changed > 0 ? 'theme.updated' : 'theme.reset', names.length > 0 ? { name: names.join(', ') } : {}, data.version + 1);
  });
  refreshSite();
  return json(await state());
});
