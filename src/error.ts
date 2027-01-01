/* eslint-disable max-params */
import { type AxiosResponseHeaders } from 'axios';

export class NewcozeError extends Error {}

export function getHeaderValue(
  headers: AxiosResponseHeaders | Record<string, unknown> | undefined,
  name: string,
): string | undefined {
  if (!headers) {
    return undefined;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const h = headers as any;
  if (typeof h.get === 'function') {
    const v = h.get(name);
    if (v !== undefined && v !== null && v !== '') {
      return String(v);
    }
  }
  const lower = name.toLowerCase();
  if (h[lower] !== undefined && h[lower] !== null && h[lower] !== '') {
    return String(h[lower]);
  }
  if (h[name] !== undefined && h[name] !== null && h[name] !== '') {
    return String(h[name]);
  }
  if (typeof h === 'object') {
    for (const key of Object.keys(h)) {
      if (key.toLowerCase() === lower) {
        const v = h[key];
        if (v !== undefined && v !== null && v !== '') {
          return String(v);
        }
      }
    }
  }
  return undefined;
}

export class APIError extends NewcozeError {
  readonly status: number | undefined;
  readonly headers: AxiosResponseHeaders | undefined;

  readonly code: number | null | undefined;
  readonly msg: string | null | undefined;
  readonly detail: string | null | undefined;
  readonly logid: string | null | undefined;
  readonly debug_url: string | undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly rawError: any;

  constructor(
    status: number | undefined,
    error: ErrorRes | undefined,
    message: string | undefined,
    headers: AxiosResponseHeaders | undefined,
  ) {
    super(`${APIError.makeMessage(status, error, message, headers)}`);
    this.status = status;
    this.headers = headers;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.logid = error?.detail?.logid || (error as any)?.logid || getHeaderValue(headers, 'x-log-id');

    this.code = error?.code;
    this.msg = error?.msg;
    this.detail = error?.detail?.detail;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.debug_url = (error as any)?.debug_url;
    this.rawError = error;
  }

  private static makeMessage(
    status: number | undefined,
    errorBody: ErrorRes | undefined,
    message: string | undefined,
    headers: AxiosResponseHeaders | undefined,
  ) {
    if (!errorBody && message) {
      return message;
    }
    if (errorBody) {
      const list: string[] = [];
      const { code, msg, detail } = errorBody;
      if (code) {
        list.push(`code: ${code}`);
      }
      if (msg) {
        list.push(`msg: ${msg}`);
      }
      if (detail?.detail && msg !== detail.detail) {
        list.push(`detail: ${detail.detail}`);
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const logId = detail?.logid || (errorBody as any)?.logid || getHeaderValue(headers, 'x-log-id');
      if (logId) {
        list.push(`logid: ${logId}`);
      }
      if (list.length === 0 && message) {
        list.push(message);
      }

      const joined = list.join(', ');
      if (joined) {
        return joined;
      }
      if (message) {
        return message;
      }
      if (status) {
        return `http status code: ${status}`;
      }
    }

    if (status) {
      return `http status code: ${status} (no body)`;
    }

    return '(no status code or body)';
  }

  static generate(
    status: number | undefined,
    errorResponse: ErrorRes | undefined,
    message: string | undefined,
    headers: AxiosResponseHeaders | undefined,
  ) {
    if (!status) {
      return new APIConnectionError({ cause: castToError(errorResponse) });
    }

    const error = errorResponse;
    if (status === 400 || error?.code === 4000) {
      return new BadRequestError(status, error, message, headers);
    }

    if (status === 401 || error?.code === 4100) {
      return new AuthenticationError(status, error, message, headers);
    }

    if (status === 403 || error?.code === 4101) {
      return new PermissionDeniedError(status, error, message, headers);
    }

    if (status === 404 || error?.code === 4200) {
      return new NotFoundError(status, error, message, headers);
    }

    if (status === 429 || error?.code === 4013) {
      return new RateLimitError(status, error, message, headers);
    }

    if (status === 408) {
      return new TimeoutError(status, error, message, headers);
    }

    if (status === 502) {
      return new GatewayError(status, error, message, headers);
    }

    if (status >= 500) {
      return new InternalServerError(status, error, message, headers);
    }

    return new APIError(status, error, message, headers);
  }
}

export class APIConnectionError extends APIError {
  constructor({ message }: { message?: string; cause?: Error | undefined }) {
    super(undefined, undefined, message || 'Connection error.', undefined);
  }
}
export class APIUserAbortError extends APIError {
  override readonly name = 'UserAbortError';

  constructor(message?: string) {
    super(undefined, undefined, message || 'Request was aborted.', undefined);
  }
}

export class BadRequestError extends APIError {
  override readonly name = 'BadRequestError';
}

export class AuthenticationError extends APIError {
  override readonly name = 'AuthenticationError';
}

export class PermissionDeniedError extends APIError {
  override readonly name = 'PermissionDeniedError';
}

export class NotFoundError extends APIError {
  override readonly name = 'NotFoundError';
}

export class TimeoutError extends APIError {
  override readonly name = 'TimeoutError';
}

export class RateLimitError extends APIError {
  override readonly name = 'RateLimitError';
}

export class InternalServerError extends APIError {
  override readonly name = 'InternalServerError';
}

export class GatewayError extends APIError {
  override readonly name = 'GatewayError';
}

export const castToError = (err: unknown): Error => {
  if (err instanceof Error) {
    return err;
  }
  return new Error(err as string);
};

/**
 * Error envelope returned by the Newcoze OpenAPI v1 contract.
 *
 * @see newcoze/docs/openapi.md
 */
export interface ErrorRes {
  code: number;
  msg?: string;
  detail?: {
    logid?: string;
    detail?: string;
    help_doc?: string;
  };
}

export class JSONParseError extends Error {
  readonly cause?: unknown;

  constructor({ message, cause }: { message: string; cause?: unknown }) {
    super(message);
    this.cause = cause;
  }
}
