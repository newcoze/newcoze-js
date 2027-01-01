import axios from 'axios';

import { fetchAPI } from '../src/fetcher';
import {
  TimeoutError,
  APIUserAbortError,
  NewcozeError,
  AuthenticationError,
  PermissionDeniedError,
} from '../src/error';

vi.mock('axios');

const mockedAxios = vi.mocked(axios);

describe('fetchAPI', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('should make a successful JSON request', async () => {
    mockedAxios.mockResolvedValue({ data: { message: 'Success' } });

    const result = await fetchAPI('https://api.example.com/data');
    const jsonResult = await result.json();

    expect(axios).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://api.example.com/data',
        responseType: 'json',
      }),
    );
    expect(jsonResult).toEqual({ message: 'Success' });
  });

  it('should handle streaming requests', async () => {
    const mockStream = {
      [Symbol.asyncIterator]: vi.fn().mockImplementation(function* () {
        yield new TextEncoder().encode('data: {"chunk": 1}\n\n');
        yield new TextEncoder().encode('data: {"chunk": 2}\n\n');
      }),
    };
    mockedAxios.mockResolvedValue({ data: mockStream });

    const result = await fetchAPI('https://api.example.com/stream', {
      isStreaming: true,
    });
    const streamResult = result.stream();

    const chunks: { data: string }[] = [];
    for await (const chunk of streamResult) {
      chunks.push(chunk as { data: string });
    }

    expect(axios).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://api.example.com/stream',
        responseType: 'stream',
        adapter: 'fetch',
      }),
    );
    expect(chunks).toEqual([
      { data: '{"chunk": 1}' },
      { data: '{"chunk": 2}' },
    ]);
  });

  it('should not leak SSE fields across events and respect event after data', async () => {
    const mockStream = {
      [Symbol.asyncIterator]: vi.fn().mockImplementation(function* () {
        yield new TextEncoder().encode(
          'id: 10\nevent: Message\ndata: {"a":1}\n\n',
        );
        yield new TextEncoder().encode('data: {"b":2}\n\n');
        yield new TextEncoder().encode('data: {"c":3}\nevent: Done\n\n');
      }),
    };
    mockedAxios.mockResolvedValue({ data: mockStream });

    const result = await fetchAPI('https://api.example.com/stream', {
      isStreaming: true,
    });
    const chunks = [];
    for await (const chunk of result.stream()) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual([
      { id: '10', event: 'Message', data: '{"a":1}' },
      { data: '{"b":2}' },
      { event: 'Done', data: '{"c":3}' },
    ]);
  });

  it('should parse JSON body of non-2xx streaming responses into error code/msg/logid', async () => {
    const bodyStream = {
      async *[Symbol.asyncIterator]() {
        yield new TextEncoder().encode('{"code":4100,');
        yield new TextEncoder().encode(
          '"msg":"invalid api key","detail":{"logid":"log-401"}}',
        );
      },
    };
    mockedAxios.mockRejectedValue({
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 401',
      response: {
        status: 401,
        data: bodyStream,
        headers: { 'x-log-id': 'log-401' },
      },
    });

    try {
      await fetchAPI('https://api.example.com/stream_run', { isStreaming: true });
      throw new Error('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(AuthenticationError);
      const e = err as AuthenticationError;
      expect(e.status).toBe(401);
      expect(e.code).toBe(4100);
      expect(e.msg).toBe('invalid api key');
      expect(e.logid).toBe('log-401');
      expect(e.message).toContain('invalid api key');
    }

    const bodyStream403 = {
      async *[Symbol.asyncIterator]() {
        yield new TextEncoder().encode(
          '{"code":403,"msg":"insufficient scope","detail":{"logid":"log-403"}}',
        );
      },
    };
    mockedAxios.mockRejectedValueOnce({
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 403',
      response: { status: 403, data: bodyStream403, headers: {} },
    });

    await expect(
      fetchAPI('https://api.example.com/stream_run', { isStreaming: true }),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it('should rethrow stream iteration errors instead of swallowing them', async () => {
    const mockStream = {
      [Symbol.asyncIterator]: () => {
        let step = 0;
        return {
          next: async () => {
            step += 1;
            if (step === 1) {
              return {
                done: false,
                value: new TextEncoder().encode('data: {"ok":1}\n\n'),
              };
            }
            throw new NewcozeError('stream broken');
          },
        };
      },
    };
    mockedAxios.mockResolvedValue({ data: mockStream });

    const result = await fetchAPI('https://api.example.com/stream', {
      isStreaming: true,
    });
    const consume = async () => {
      const out = [];
      for await (const chunk of result.stream()) {
        out.push(chunk);
      }
      return out;
    };
    await expect(consume()).rejects.toThrow('stream broken');
  });

  it('should handle timeout errors', async () => {
    const mockError = {
      code: 'ECONNABORTED',
      message: 'timeout of 1000ms exceeded',
      isAxiosError: true,
    };
    mockedAxios.mockRejectedValue(mockError);

    await expect(fetchAPI('https://api.example.com/data')).rejects.toThrow(
      TimeoutError,
    );
  });

  it('should handle user abort errors', async () => {
    const mockError = {
      isAxiosError: true,
      code: 'ERR_CANCELED',
      message: 'Request aborted',
      response: {
        status: 499,
        data: null,
        headers: {},
      },
    };
    mockedAxios.mockRejectedValue(mockError);

    await expect(fetchAPI('https://api.example.com/data')).rejects.toThrow(
      APIUserAbortError,
    );
  });

  describe('no embedded endpoint', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should not warn about domestic/overseas endpoints', async () => {
      const consoleWarnSpy = vi.spyOn(console, 'warn');
      mockedAxios.mockRejectedValueOnce({
        status: 401,
        response: { status: 401 },
      });

      await fetchAPI('https://api.newcoze.test/path').catch(() => {});

      expect(consoleWarnSpy).not.toHaveBeenCalled();
    });

    it('should surface a stream error event instead of warning', async () => {
      const url = 'https://api.newcoze.test/stream';

      // Mock a stream that will end with an error
      const mockStream = {
        [Symbol.asyncIterator]: vi.fn().mockImplementation(function* () {
          // This will be the last chunk that causes an error
          yield new TextEncoder().encode(
            '{"code": 4101, "message": "Unauthorized"}',
          );
        }),
      };

      mockedAxios.mockResolvedValueOnce({ data: mockStream });

      const result = await fetchAPI(url, { isStreaming: true });
      const streamResult = result.stream();

      const events: unknown[] = [];
      // eslint-disable-next-line  @typescript-eslint/no-unused-vars,no-empty
      for await (const ev of streamResult) {
        events.push(ev);
      }

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        event: 'error',
        data: '{"code": 4101, "message": "Unauthorized"}',
      });
    });
  });

  it('should handle API errors', async () => {
    const mockError = {
      response: {
        status: 404,
        data: { error: 'Not Found' },
        headers: {},
      },
      message: 'Request failed with status code 404',
      isAxiosError: true,
    };
    mockedAxios.mockRejectedValue(mockError);

    await expect(fetchAPI('https://api.example.com/data')).rejects.toThrow(
      NewcozeError,
    );
  });

  it('should handle unexpected errors', async () => {
    const mockError = new Error('Unexpected error');
    mockedAxios.mockRejectedValue(mockError);

    await expect(fetchAPI('https://api.example.com/data')).rejects.toThrow(
      NewcozeError,
    );
  });

  it('should throw an error if axios version is less than 1.7.1', async () => {
    // Mock axios.version to be an older version
    const originalVersion = axios.VERSION;
    Object.defineProperty(axios, 'VERSION', {
      value: '1.7.0',
      configurable: true,
    });

    await expect(
      fetchAPI('https://api.example.com/data', {
        isStreaming: true,
      }),
    ).rejects.toThrow(
      'Streaming requests require axios version 1.7.1 or higher. Please upgrade your axios version.',
    );

    // Restore original version
    Object.defineProperty(axios, 'VERSION', {
      value: originalVersion,
      configurable: true,
    });
  });

  it('should concatenate multi-line data: fields within one SSE event', async () => {
    const mockStream = {
      [Symbol.asyncIterator]: vi.fn().mockImplementation(function* () {
        yield new TextEncoder().encode(
          'id: 1\nevent: Message\ndata: line1\ndata: line2\ndata: line3\n\n',
        );
      }),
    };
    mockedAxios.mockResolvedValue({ data: mockStream });

    const result = await fetchAPI('https://api.example.com/stream', {
      isStreaming: true,
    });
    const chunks = [];
    for await (const chunk of result.stream()) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual([
      { id: '1', event: 'Message', data: 'line1\nline2\nline3' },
    ]);
  });

  it('should handle string chunks and flush UTF-8 decoder on EOF', async () => {
    const mockStream = {
      [Symbol.asyncIterator]: vi.fn().mockImplementation(function* () {
        yield 'event: Message\n';
        yield 'data: {"text":"hello"}\n\n';
      }),
    };
    mockedAxios.mockResolvedValue({ data: mockStream });

    const result = await fetchAPI('https://api.example.com/stream', {
      isStreaming: true,
    });
    const chunks = [];
    for await (const chunk of result.stream()) {
      chunks.push(chunk);
    }
    expect(chunks).toEqual([{ event: 'Message', data: '{"text":"hello"}' }]);
  });

  it('should coerce numeric string code and fallback to HTTP status on non-2xx code=0', async () => {
    mockedAxios.mockRejectedValueOnce({
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 400',
      response: {
        status: 400,
        data: { code: '720702001', msg: 'string code error' },
        headers: {},
      },
    });
    await expect(fetchAPI('https://api.example.com/data')).rejects.toMatchObject({
      status: 400,
      code: 720702001,
      msg: 'string code error',
    });

    mockedAxios.mockRejectedValueOnce({
      isAxiosError: true,
      code: 'ERR_BAD_RESPONSE',
      message: 'Request failed with status code 502',
      response: {
        status: 502,
        data: { code: 0, msg: 'bad gateway' },
        headers: {},
      },
    });
    await expect(fetchAPI('https://api.example.com/data')).rejects.toMatchObject({
      status: 502,
      code: 502,
      msg: 'bad gateway',
    });
  });

  it('should return APIError on non-2xx application/problem+json and invalid JSON string bodies', async () => {
    mockedAxios.mockRejectedValueOnce({
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 400',
      response: {
        status: 400,
        data: '{"code":4000,"msg":"problem detail","detail":{"logid":"lg-prob"}}',
        headers: { 'content-type': 'application/problem+json' },
      },
    });
    await expect(fetchAPI('https://api.example.com/data')).rejects.toMatchObject({
      status: 400,
      code: 4000,
      msg: 'problem detail',
      logid: 'lg-prob',
    });

    mockedAxios.mockRejectedValueOnce({
      isAxiosError: true,
      code: 'ERR_BAD_RESPONSE',
      message: 'Request failed with status code 500',
      response: {
        status: 500,
        data: '{not-valid-json',
        headers: { 'content-type': 'application/problem+json' },
      },
    });
    await expect(fetchAPI('https://api.example.com/data')).rejects.toMatchObject({
      status: 500,
      message: '{not-valid-json',
    });
  });
});
