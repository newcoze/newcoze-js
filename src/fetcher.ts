/* eslint-disable @typescript-eslint/no-explicit-any */

import axios, {
  type AxiosResponseHeaders,
  type AxiosRequestConfig,
  type AxiosResponse,
  type AxiosInstance,
  type AxiosStatic,
} from 'axios';

import {
  APIError,
  TimeoutError,
  type ErrorRes,
  NewcozeError,
  APIUserAbortError,
} from './error';

export interface FetchAPIOptions extends AxiosRequestConfig {
  // Custom axios instance
  axiosInstance?: AxiosInstance | unknown;
  // Whether to use streaming mode
  isStreaming?: boolean;
}

const isStreamLike = (data: unknown): boolean => {
  if (!data || typeof data !== 'object') {
    return false;
  }
  const d = data as any;
  return (
    typeof d[Symbol.asyncIterator] === 'function' ||
    typeof d.getReader === 'function' ||
    (typeof d.on === 'function' && typeof d.pipe === 'function')
  );
};

const handleError = async (error: any): Promise<NewcozeError> => {
  if (error instanceof NewcozeError) {
    return error;
  }
  if (error?.isAxiosError || (error?.code && error?.message) || error?.response) {
    if (
      (error.code === 'ECONNABORTED' &&
        typeof error.message === 'string' &&
        error.message.includes('timeout')) ||
      error.code === 'ETIMEDOUT'
    ) {
      return new TimeoutError(
        408,
        undefined,
        `Request timed out: ${error.message}`,
        error.response?.headers as AxiosResponseHeaders,
      );
    } else if (error.code === 'ERR_CANCELED') {
      return new APIUserAbortError(error.message);
    }

    const status = error.response?.status ?? 500;
    const headers = error.response?.headers as AxiosResponseHeaders;
    if (error.response) {
      let body: any = error.response.data;
      if (isStreamLike(body)) {
        let raw = '';
        try {
          raw = await readStreamToString(body);
        } catch {
          return APIError.generate(status, undefined, error.message, headers);
        }
        try {
          body = raw ? JSON.parse(raw) : undefined;
        } catch {
          return APIError.generate(
            status,
            undefined,
            raw || error.message || `http status code: ${status}`,
            headers,
          );
        }
      } else if (typeof body === 'string') {
        const raw = body;
        try {
          body = raw ? JSON.parse(raw) : undefined;
        } catch {
          return APIError.generate(
            status,
            undefined,
            raw || error.message || `http status code: ${status}`,
            headers,
          );
        }
      }

      if (body && typeof body === 'object' && !Array.isArray(body)) {
        const errBody: any = { ...body };
        const rawCode = errBody.code;
        const num =
          typeof rawCode === 'number'
            ? rawCode
            : typeof rawCode === 'string' && rawCode.trim() !== ''
              ? Number(rawCode)
              : NaN;
        const isNon2xx = status < 200 || status >= 300;
        if (!Number.isFinite(num) || (isNon2xx && num === 0)) {
          errBody.code = status;
        } else {
          errBody.code = num;
        }
        if (errBody.msg === undefined || errBody.msg === null) {
          if (typeof errBody.message === 'string') {
            errBody.msg = errBody.message;
          } else if (typeof errBody.error_msg === 'string') {
            errBody.msg = errBody.error_msg;
          }
        }
        return APIError.generate(status, errBody as ErrorRes, error.message, headers);
      }
    }

    return APIError.generate(
      status,
      undefined,
      error.message || `http status code: ${status}`,
      headers,
    );
  } else {
    return APIError.generate(
      500,
      undefined,
      `Unexpected error: ${error?.message ?? String(error)}`,
      undefined,
    );
  }
};

/**
 * Reads a whole response body into a string.
 *
 * Streaming requests are made with `responseType: 'stream'`, so `response.data`
 * is a readable stream instead of a parsed body. When the server answers a
 * streaming endpoint with a JSON error envelope, the body has to be drained
 * before it can be parsed.
 */
export async function readStreamToString(stream: unknown): Promise<string> {
  if (!stream) {
    return '';
  }
  if (typeof stream === 'string') {
    return stream;
  }
  const anyStream = stream as any;
  if (typeof anyStream.text === 'function') {
    return await anyStream.text();
  }
  if (
    typeof ArrayBuffer !== 'undefined' &&
    (stream instanceof ArrayBuffer || ArrayBuffer.isView(stream as ArrayBufferView))
  ) {
    return new TextDecoder().decode(stream as ArrayBufferView);
  }
  if (anyStream[Symbol.asyncIterator] || anyStream.getReader) {
    const reader = anyStream[Symbol.asyncIterator]
      ? anyStream[Symbol.asyncIterator]()
      : anyStream.getReader();
    const decoder = new TextDecoder();
    let out = '';
    while (true) {
      const { done, value } = await (reader.next
        ? reader.next()
        : reader.read());
      if (done) {
        break;
      }
      out +=
        typeof value === 'string'
          ? value
          : decoder.decode(value, { stream: true });
    }
    out += decoder.decode();
    return out;
  }
  if (typeof anyStream.on === 'function') {
    return await new Promise<string>((resolve, reject) => {
      const decoder = new TextDecoder();
      let out = '';
      anyStream.on('data', (chunk: unknown) => {
        out +=
          typeof chunk === 'string'
            ? chunk
            : decoder.decode(chunk as ArrayBufferView, { stream: true });
      });
      anyStream.on('end', () => {
        out += decoder.decode();
        resolve(out);
      });
      anyStream.on('error', reject);
    });
  }
  return String(stream);
}

export async function fetchAPI<ResultType>(
  url: string,
  options: FetchAPIOptions = {},
) {
  const axiosInstance = options.axiosInstance || axios;

  // Add version check for streaming requests
  if (options.isStreaming && isAxiosStatic(axiosInstance)) {
    const axiosVersion = axiosInstance.VERSION || axios.VERSION;
    if (!axiosVersion || compareVersions(axiosVersion, '1.7.1') < 0) {
      throw new NewcozeError(
        'Streaming requests require axios version 1.7.1 or higher. Please upgrade your axios version.',
      );
    }
  }

  const response: AxiosResponse = await (axiosInstance as AxiosInstance)({
    url,
    responseType: options.isStreaming ? 'stream' : 'json',
    // Node.js 18+ and every modern browser ship a native fetch implementation,
    // which is what the axios `fetch` adapter relies on.
    adapter: options.isStreaming ? 'fetch' : undefined,
    ...options,
  }).catch(async (error: unknown) => {
    throw await handleError(error);
  });

  return {
    async *stream(): AsyncGenerator<ResultType> {
      try {
        const stream = response.data;
        const reader = stream[Symbol.asyncIterator]
          ? stream[Symbol.asyncIterator]()
          : stream.getReader();
        const decoder = new TextDecoder();
        let fieldValues: Record<string, string> = {};
        let dataLines: string[] = [];
        let buffer = '';

        const flushEvent = (): Record<string, string> | null => {
          if (Object.keys(fieldValues).length === 0 && dataLines.length === 0) {
            return null;
          }
          const eventData: Record<string, string> = { ...fieldValues };
          if (dataLines.length > 0) {
            eventData.data = dataLines.join('\n');
          }
          fieldValues = {};
          dataLines = [];
          return eventData;
        };

        const feedLine = (
          rawLine: string,
          emit: (ev: Record<string, string>) => void,
        ): void => {
          const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
          if (line === '') {
            const ev = flushEvent();
            if (ev) {
              emit(ev);
            }
            return;
          }
          if (line.startsWith(':')) {
            return;
          }
          const index = line.indexOf(':');
          if (index === -1) {
            return;
          }
          const field = line.substring(0, index).trim();
          const content = line.substring(index + 1).trim();
          if (field === 'data') {
            dataLines.push(content);
          } else {
            if (fieldValues[field]) {
              const prev = flushEvent();
              if (prev) {
                emit(prev);
              }
            }
            fieldValues[field] = content;
          }
        };

        while (true) {
          const { done, value } = await (reader.next
            ? reader.next()
            : reader.read());
          if (done) {
            buffer += decoder.decode();
            const eofLines = buffer.split('\n');
            const tail = eofLines.pop() ?? '';
            buffer = '';
            const ready: Record<string, string>[] = [];
            for (const line of eofLines) {
              feedLine(line, ev => ready.push(ev));
            }
            const isSseFieldLine = /^(data|event|id)\s*:|^:/.test(tail);
            if (tail && isSseFieldLine) {
              feedLine(tail, ev => ready.push(ev));
            }
            const flushed = flushEvent();
            if (flushed) {
              ready.push(flushed);
            }
            if (ready.length > 0) {
              for (const ev of ready) {
                yield ev as ResultType;
              }
            } else if (tail && tail.trim() !== '') {
              // If the stream ends with non-SSE data, surface it as an error event
              yield { event: 'error', data: tail } as ResultType;
            }
            break;
          }
          buffer +=
            typeof value === 'string'
              ? value
              : decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? ''; // Keep the last incomplete line in the buffer
          const ready: Record<string, string>[] = [];
          for (const line of lines) {
            feedLine(line, ev => ready.push(ev));
          }
          for (const ev of ready) {
            yield ev as ResultType;
          }
        }
      } catch (error) {
        throw await handleError(error);
      }
    },
    json: () => response.data as ResultType,
    response,
  };
}

// Add version comparison utility
function compareVersions(v1: string, v2: string): number {
  const v1Parts = v1.split('.').map(Number);
  const v2Parts = v2.split('.').map(Number);

  for (let i = 0; i < 3; i++) {
    const part1 = v1Parts[i] || 0;
    const part2 = v2Parts[i] || 0;
    if (part1 > part2) {
      return 1;
    }
    if (part1 < part2) {
      return -1;
    }
  }
  return 0;
}

function isAxiosStatic(instance: unknown): instance is AxiosStatic {
  return !!(instance as AxiosStatic)?.Axios;
}
