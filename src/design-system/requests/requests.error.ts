export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

// A response that arrived after a newer request replaced it. Callers treat it
// like an abort: nothing to show, nothing to log.
export class StaleResponseError extends Error {
  constructor() {
    super('Stale response ignored')
    this.name = 'StaleResponseError'
  }
}

// The request took longer than the transport timeout. Unlike an abort asked
// for by the caller, it is a failure the user has to see.
export class TimeoutError extends Error {
  readonly timeoutMs: number

  constructor(timeoutMs: number) {
    super('La petición ha tardado demasiado. Inténtalo de nuevo.')
    this.name = 'TimeoutError'
    this.timeoutMs = timeoutMs
  }
}
