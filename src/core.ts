/* eslint-disable max-params */
import {
  type AxiosRequestConfig,
  type AxiosResponseHeaders,
  type AxiosInstance,
} from 'axios';

import {
  getBrowserClientUserAgent,
  getNodeClientUserAgent,
  getUserAgent,
} from './version';
import { isBrowser, isApiKey, mergeConfig } from './utils';
import { type FetchAPIOptions, fetchAPI, readStreamToString } from './fetcher';
import { APIError, type ErrorRes, getHeaderValue } from './error';
import * as Errors from './error';

export type RequestOptions = Omit<
  AxiosRequestConfig,
  'url' | 'method' | 'baseURL' | 'data' | 'responseType'
> & {
  /** Whether to enable debug mode in current request */
  debug?: boolean;
  /** Error callback for API errors. Will be called when an API error occurs, but the error will still be thrown */
  onApiError?: (error: APIError) => void;
  /**
   * Whether to throw an APIError when an SSE Error/error event is received on a stream.
   * Defaults to true; set to false to yield the Error event object instead.
   */
  raiseOnError?: boolean;
} & Record<string, unknown>;

export type GetToken = string | (() => Promise<string> | string);
export interface ClientOptions {
  /**
   * The Newcoze OpenAPI endpoint.
   *
   * Required: the SDK does not embed any endpoint, so it has to be set explicitly,
   * for example `https://your-newcoze-host`.
   */
  baseURL: string;
  /** Space API key token, or a function returning the token */
  token: GetToken;
  /** see https://github.com/axios/axios?tab=readme-ov-file#request-config */
  axiosOptions?: RequestOptions;
  /** Custom axios instance */
  axiosInstance?: AxiosInstance | unknown;
  /** Whether to enable debug mode */
  debug?: boolean;
  /** Custom headers */
  headers?: Headers | Record<string, unknown>;
  /** Whether API keys are allowed in browser environments */
  allowApiKeyInBrowser?: boolean;
  /** Error callback for API errors. Will be called when an API error occurs, but the error will still be thrown */
  onApiError?: (error: APIError) => void;
}

export class APIClient {
  protected _config: ClientOptions;
  baseURL: string;
  token: GetToken;
  axiosOptions?: RequestOptions;
  axiosInstance?: AxiosInstance | unknown;
  debug: boolean;
  allowApiKeyInBrowser: boolean;
  headers?: Headers | Record<string, unknown>;
  constructor(config: ClientOptions) {
    this._config = config;
    if (!config.baseURL) {
      throw new Errors.NewcozeError(
        'baseURL is required: please set the Newcoze OpenAPI endpoint explicitly, e.g. baseURL: "https://your-newcoze-host"',
      );
    }
    this.baseURL = config.baseURL.replace(/\/+$/, '');
    this.token = config.token;
    this.axiosOptions = config.axiosOptions || {};
    this.axiosInstance = config.axiosInstance;
    this.debug = config.debug || false;
    this.allowApiKeyInBrowser = config.allowApiKeyInBrowser || false;
    this.headers = config.headers;

    if (
      isBrowser() &&
      typeof this.token !== 'function' &&
      isApiKey(this.token) &&
      !this.allowApiKeyInBrowser
    ) {
      throw new Errors.NewcozeError(
        'Browser environments do not allow embedding API keys by default. Set `allowApiKeyInBrowser: true` if explicitly intended.',
      );
    }
  }

  static APIError = Errors.APIError;
  static BadRequestError = Errors.BadRequestError;
  static AuthenticationError = Errors.AuthenticationError;
  static PermissionDeniedError = Errors.PermissionDeniedError;
  static NotFoundError = Errors.NotFoundError;
  static RateLimitError = Errors.RateLimitError;
  static InternalServerError = Errors.InternalServerError;
  static GatewayError = Errors.GatewayError;
  static TimeoutError = Errors.TimeoutError;
  static UserAbortError = Errors.APIUserAbortError;

  protected async getToken(): Promise<string> {
    if (typeof this.token === 'function') {
      return await this.token();
    }
    return this.token;
  }

  protected async buildOptions(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    body?: unknown,
    options?: RequestOptions,
  ): Promise<FetchAPIOptions> {
    const token = await this.getToken();
    const headers: Record<string, string> = {
      authorization: `Bearer ${token}`,
    };

    if (isBrowser()) {
      headers['X-Newcoze-Client-User-Agent'] = getBrowserClientUserAgent();
    } else {
      headers['User-Agent'] = getUserAgent();
      headers['X-Newcoze-Client-User-Agent'] = getNodeClientUserAgent();
    }

    const axiosOptions = { ...(options || {}) };
    delete axiosOptions.raiseOnError;

    const config = mergeConfig(
      this.axiosOptions,
      axiosOptions,
      { headers },
      { headers: this.headers || {} },
    );
    config.method = method;
    config.data = body;

    return config;
  }

  public async makeRequest<Req, Rsp>(
    apiUrl: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    body?: Req,
    isStream?: boolean,
    options?: RequestOptions,
  ): Promise<Rsp> {
    const fullUrl = `${this.baseURL}${apiUrl}`;

    try {
      const fetchOptions = await this.buildOptions(method, body, options);
      fetchOptions.isStreaming = isStream;
      fetchOptions.axiosInstance = this.axiosInstance;

      this.debugLog(options?.debug, `--- request url: ${fullUrl}`);
      this.debugLog(options?.debug, '--- request options:', fetchOptions);

      const { response, stream, json } = await fetchAPI(fullUrl, fetchOptions);

      this.debugLog(options?.debug, `--- response status: ${response.status}`);
      this.debugLog(options?.debug, '--- response headers: ', response.headers);

      const responseHeaders = (response.headers ??
        (response as unknown as Record<string, unknown>).header ??
        {}) as AxiosResponseHeaders;
      const contentType = (
        getHeaderValue(responseHeaders, 'content-type') || ''
      ).toLowerCase();
      const isJsonContentType = Boolean(
        contentType &&
          (contentType.includes('application/json') ||
            contentType.includes('+json')),
      );
      const status = response.status ?? 200;
      const isNon2xx = status < 200 || status >= 300;

      if (isStream) {
        if (isNon2xx || isJsonContentType) {
          // Streaming endpoints answer with text/event-stream. A JSON body here
          // is an error envelope, and because the request was made with
          // `responseType: 'stream'` the body still has to be drained before it
          // can be parsed.
          const raw = await readStreamToString(response.data);
          let result:
            | ({ code?: unknown; msg?: unknown; message?: unknown } & Record<string, unknown>)
            | undefined;
          try {
            result = JSON.parse(raw);
          } catch {
            result = undefined;
          }
          if (result && typeof result === 'object' && !Array.isArray(result)) {
            const { msg } = result;
            const rawCode = result.code;
            const parsedCode =
              typeof rawCode === 'number'
                ? rawCode
                : typeof rawCode === 'string' && rawCode.trim() !== ''
                  ? Number(rawCode)
                  : undefined;
            const hasValidCode =
              parsedCode !== undefined && Number.isFinite(parsedCode);
            if (isNon2xx || (hasValidCode && parsedCode !== 0)) {
              const finalCode =
                hasValidCode && (!isNon2xx || parsedCode !== 0)
                  ? parsedCode
                  : status;
              const errBody: ErrorRes = {
                ...(result as unknown as ErrorRes),
                code: finalCode,
                msg:
                  (typeof msg === 'string' ? msg : undefined) ??
                  (typeof result.message === 'string' ? result.message : raw),
              };
              throw APIError.generate(
                status,
                errBody,
                errBody.msg || `HTTP ${status}`,
                responseHeaders,
              );
            }
          }
          if (isNon2xx) {
            throw APIError.generate(
              status,
              undefined,
              raw || `HTTP ${status}`,
              responseHeaders,
            );
          }
          throw APIError.generate(
            status,
            undefined,
            `Expected a text/event-stream response for a streaming request, but received: ${raw}`,
            responseHeaders,
          );
        }
        const streamGen = stream();
        const headerLogid = getHeaderValue(responseHeaders, 'x-log-id');
        if (headerLogid) {
          (streamGen as unknown as Record<string, unknown>).logid = headerLogid;
        }
        return streamGen as Rsp;
      }

      if (isJsonContentType) {
        let result: unknown;
        try {
          result = await json();
        } catch (parseErr) {
          throw APIError.generate(
            status,
            undefined,
            parseErr instanceof Error ? parseErr.message : String(parseErr),
            responseHeaders,
          );
        }
        if (result && typeof result === 'object' && !Array.isArray(result)) {
          const rec = result as {
            code?: unknown;
            msg?: unknown;
            message?: unknown;
          } & Record<string, unknown>;
          const rawCode = rec.code;
          const parsedCode =
            typeof rawCode === 'number'
              ? rawCode
              : typeof rawCode === 'string' && rawCode.trim() !== ''
                ? Number(rawCode)
                : undefined;
          const hasValidCode =
            parsedCode !== undefined && Number.isFinite(parsedCode);
          if (isNon2xx || (hasValidCode && parsedCode !== 0)) {
            const finalCode =
              hasValidCode && (!isNon2xx || parsedCode !== 0)
                ? parsedCode
                : status;
            const msg =
              typeof rec.msg === 'string'
                ? rec.msg
                : typeof rec.message === 'string'
                  ? rec.message
                  : '';
            const errBody: ErrorRes = {
              ...(rec as unknown as ErrorRes),
              code: finalCode,
              msg,
            };
            throw APIError.generate(
              status,
              errBody,
              msg || `HTTP ${status}`,
              responseHeaders,
            );
          }
        } else if (isNon2xx) {
          throw APIError.generate(
            status,
            undefined,
            typeof result === 'string' && result ? result : `HTTP ${status}`,
            responseHeaders,
          );
        }

        return result as Rsp;
      } else {
        const data = await response.data;
        if (isNon2xx) {
          const errMsg =
            typeof data === 'string' && data.trim()
              ? data
              : `HTTP ${status}`;
          throw APIError.generate(
            status,
            undefined,
            errMsg,
            responseHeaders,
          );
        }
        return data as Rsp;
      }
    } catch (error: unknown) {
      // Call the onApiError callback if provided
      // This handles network errors and other exceptions not caught above
      const onApiError = options?.onApiError || this._config?.onApiError;
      if (onApiError && error instanceof APIError) {
        onApiError(error);
      }
      // Re-throw the error after calling the callback
      throw error;
    }
  }

  async post<Req, Rsp>(
    apiUrl: string,
    body?: Req,
    isStream = false,
    options?: RequestOptions,
  ): Promise<Rsp> {
    return this.makeRequest<Req, Rsp>(apiUrl, 'POST', body, isStream, options);
  }

  async get<Req, Rsp>(
    apiUrl: string,
    param?: Req,
    isStream?: boolean,
    options?: RequestOptions,
  ): Promise<Rsp> {
    // Build the query string
    const queryString = Object.entries(param || {})
      .filter(([_, value]) => value !== undefined && value !== null)
      .map(
        ([key, value]) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
      )
      .join('&');
    return this.makeRequest<Req, Rsp>(
      queryString
        ? `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}${queryString}`
        : apiUrl,
      'GET',
      undefined,
      isStream,
      options,
    );
  }

  async put<Req, Rsp>(
    apiUrl: string,
    body?: Req,
    isStream?: boolean,
    options?: RequestOptions,
  ): Promise<Rsp> {
    return this.makeRequest<Req, Rsp>(apiUrl, 'PUT', body, isStream, options);
  }

  async delete<Req, Rsp>(
    apiUrl: string,
    isStream?: boolean,
    options?: RequestOptions,
  ): Promise<Rsp> {
    return this.makeRequest<Req, Rsp>(
      apiUrl,
      'DELETE',
      undefined,
      isStream,
      options,
    );
  }

  public getConfig() {
    return this._config;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public debugLog(forceDebug = false, ...msgs: any[]) {
    if (this.debug || forceDebug) {
      console.debug(...msgs);
    }
  }
}
