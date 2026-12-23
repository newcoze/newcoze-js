import axios from 'axios';

import { fetchAPI } from '../src/fetcher';
import { TimeoutError, APIUserAbortError, NewcozeError } from '../src/error';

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
      { data: '{"chunk": 2}' },
      { data: '{"chunk": 2}' },
    ]);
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
});
