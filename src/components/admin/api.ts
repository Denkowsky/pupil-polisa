export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Zapytanie do API panelu. `body` oznacza zapis (POST), bez niego czytamy dane (GET). */
export async function api<T>(name: string, body?: Record<string, unknown> | FormData, query = ''): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/admin/${name}/${query}`, {
      cache: 'no-store',
      ...(body && (body instanceof FormData ? { method: 'POST', body } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })),
    });
  } catch {
    throw new ApiError(0, 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.');
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !data) throw new ApiError(response.status, data?.error ?? 'Nie udało się wykonać operacji. Spróbuj ponownie.');
  return data;
}
