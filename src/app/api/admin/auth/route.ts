import { z } from 'zod';
import { PASSWORD_MAX, emailSchema, nameSchema, newPasswordSchema, type AuthState } from '@/lib/admin';
import { authenticate, bootstrap, currentAdmin, hasAnyUser, logout } from '@/server/admin-auth';
import { HttpError } from '@/server/errors';
import { checkOrigin, json, readInput, route } from '@/server/http';
import { throttle } from '@/server/throttle';

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('login'), email: emailSchema, password: z.string().min(1).max(PASSWORD_MAX), code: z.string().trim().max(32).default('') }),
  z.object({ action: z.literal('bootstrap'), email: emailSchema, displayName: nameSchema, password: newPasswordSchema }),
  z.object({ action: z.literal('logout') }),
]);

/** Pierwsze konto zakładamy tylko z własnego komputera, w trybie deweloperskim. */
const setupAllowed = (request: Request) =>
  process.env.NODE_ENV !== 'production' && ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(request.url).hostname);

export const GET = route(async (request) => {
  const state: AuthState = { user: await currentAdmin(), needsSetup: !(await hasAnyUser()), setupAllowed: setupAllowed(request) };
  return json(state);
});

export const POST = route(async (request) => {
  checkOrigin(request);
  const data = await readInput(request, input);
  if (data.action === 'logout') {
    await logout();
    return json({ ok: true });
  }
  if (data.action === 'bootstrap') {
    if (!setupAllowed(request)) throw new HttpError(403, 'Pierwsze konto utwórz na swoim komputerze, w trybie deweloperskim.');
    await throttle('bootstrap');
    return json({ user: await bootstrap(data.email, data.displayName, data.password) }, 201);
  }
  return json({ user: await authenticate(data.email, data.password, data.code) });
});
