import 'server-only';
import { ZodError, type z } from 'zod';
import { ConfigError, HttpError } from '@/server/errors';

/**
 * Żądanie zmieniające dane musi pochodzić z naszej strony. Gdy APP_ORIGIN jest ustawione, obowiązuje dokładnie ten adres;
 * bez niego (podglądy Vercel, praca lokalna) adres strony musi być taki sam jak adres serwera.
 */
export function checkOrigin(request: Request): void {
  const origin = request.headers.get('origin');
  const expected = process.env.APP_ORIGIN?.replace(/\/+$/, '');
  const allowed = origin !== null && (expected ? origin === expected : URL.canParse(origin) && new URL(origin).host === request.headers.get('host'));
  if (!allowed) throw new HttpError(403, 'Żądanie pochodzi z niedozwolonego adresu.');
}

async function readBytes(request: Request, limitBytes: number): Promise<Buffer<ArrayBuffer>> {
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'Brak danych.');
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > limitBytes) {
      await reader.cancel();
      throw new HttpError(413, 'Żądanie jest zbyt duże.');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/** Formularz z plikiem, z limitem rozmiaru całego żądania. */
export async function readForm(request: Request, limitBytes: number): Promise<FormData> {
  const body = await readBytes(request, limitBytes);
  try {
    return await new Response(body, { headers: { 'Content-Type': request.headers.get('content-type') ?? '' } }).formData();
  } catch {
    throw new HttpError(400, 'Nieprawidłowe dane formularza.');
  }
}

/** Czyta JSON z limitem rozmiaru i od razu sprawdza go schematem. */
export async function readInput<S extends z.ZodType>(request: Request, schema: S, limitBytes = 16_384): Promise<z.infer<S>> {
  const body = await readBytes(request, limitBytes);
  let data: unknown;
  try {
    data = JSON.parse(body.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Nieprawidłowe dane JSON.');
  }
  return schema.parse(data);
}

export const json = (data: unknown, status = 200): Response => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  if (error instanceof ConfigError) return json({ error: error.message }, 503);
  if (error instanceof ZodError) return json({ error: 'Sprawdź pola formularza i spróbuj ponownie.', fields: [...new Set(error.issues.map((i) => i.path.join('.')))] }, 400);
  // Bez treści błędu SQL, adresu bazy i danych logowania: w dzienniku zostaje tylko kod.
  const code = (error as { cause?: { code?: string }; code?: string } | null)?.cause?.code ?? (error as { code?: string } | null)?.code ?? 'nieznany';
  console.error(`[panel] Operacja nie powiodła się, kod: ${code}`);
  return json({ error: 'Nie udało się wykonać operacji. Sprawdź połączenie z bazą i spróbuj ponownie.' }, 500);
}

/** Wspólna obsługa błędów dla tras panelu. */
export const route =
  (handler: (request: Request) => Promise<Response>) =>
  async (request: Request): Promise<Response> => {
    try {
      return await handler(request);
    } catch (error) {
      return errorResponse(error);
    }
  };
