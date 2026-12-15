/** Błąd z komunikatem, który można pokazać w panelu. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Brak zmiennej środowiskowej. Nazwa nie jest tajna, a bez niej nie wiadomo, co uzupełnić. */
export class ConfigError extends Error {
  constructor(variable: string) {
    super(`Serwer nie jest skonfigurowany. Uzupełnij zmienną ${variable}.`);
  }
}
