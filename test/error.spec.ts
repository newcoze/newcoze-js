import { AxiosHeaders } from 'axios';

import {
  APIError,
  NewcozeError,
  castToError,
  APIConnectionError,
  BadRequestError,
  AuthenticationError,
  PermissionDeniedError,
  NotFoundError,
  RateLimitError,
  GatewayError,
  InternalServerError,
} from '../src/error';

describe('Error classes', () => {
  describe('NewcozeError', () => {
    it('should be an instance of Error', () => {
      const error = new NewcozeError('Test error');
      expect(error).toBeInstanceOf(Error);
    });

    it('should have the correct message', () => {
      const errorMessage = 'Test NewcozeError';
      const error = new NewcozeError(errorMessage);
      expect(error.message).toBe(errorMessage);
    });
  });

  describe('APIError', () => {
    it('should be an instance of NewcozeError', () => {
      const error = new APIError(400, undefined, 'Test error', undefined);
      expect(error).toBeInstanceOf(NewcozeError);
    });

    it('should set properties correctly', () => {
      const status = 400;
      const errorBody = {
        code: 1001,
        msg: 'Bad Request',
        detail: {
          detail: 'Invalid input',
          logid: 'log-1',
        },
      };
      const message = 'API Error';
      const headers = new AxiosHeaders({ 'x-log-id': '12345' });

      const error = new APIError(status, errorBody, message, headers);

      expect(error.status).toBe(status);
      expect(error.headers).toBe(headers);
      expect(error.code).toBe(errorBody.code);
      expect(error.msg).toBe(errorBody.msg);
      expect(error.detail).toBe(errorBody.detail.detail);
      expect(error.logid).toBe('12345');
      expect(error.message).toContain('logid: 12345');
    });

    it('should fall back to body logid when x-log-id header is missing', () => {
      const errorFromDetail = new APIError(
        400,
        {
          code: 1001,
          msg: 'Bad Request',
          detail: { logid: 'detail-log-1' },
        },
        undefined,
        undefined,
      );
      expect(errorFromDetail.logid).toBe('detail-log-1');
      expect(errorFromDetail.message).toContain('logid: detail-log-1');

      const errorFromTopLevel = new APIError(
        400,
        {
          code: 1001,
          msg: 'Bad Request',
          logid: 'body-log-2',
        } as unknown as ConstructorParameters<typeof APIError>[1],
        undefined,
        undefined,
      );
      expect(errorFromTopLevel.logid).toBe('body-log-2');
      expect(errorFromTopLevel.message).toContain('logid: body-log-2');
    });

    it('should create correct error message', () => {
      const status = 400;
      const errorBody = {
        code: 1001,
        msg: 'Bad Request',
        detail: {
          detail: 'Invalid input',
        },
      };
      const headers = new AxiosHeaders({ 'x-log-id': '12345' });

      const error = new APIError(status, errorBody, undefined, headers);

      expect(error.message).toContain('code: 1001');
      expect(error.message).toContain('msg: Bad Request');
      expect(error.message).toContain('detail: Invalid input');
      expect(error.message).toContain('logid: 12345');
    });

    it('should use provided message when no error body', () => {
      const message = 'Custom error message';
      const error = new APIError(undefined, undefined, message, undefined);

      expect(error.message).toBe(message);
    });
  });
});

describe('APIError.generate', () => {
  it('should return APIConnectionError when status is undefined', () => {
    const error = APIError.generate(
      undefined,
      { code: 1001, msg: 'Error' },
      'Connection error',
      undefined,
    );
    expect(error).toBeInstanceOf(APIConnectionError);
    expect(error.message).toBe('Connection error.');
  });

  it('should return BadRequestError for status 400', () => {
    const error = APIError.generate(
      400,
      { code: 4000, msg: 'Bad Request' },
      undefined,
      undefined,
    );
    expect(error).toBeInstanceOf(BadRequestError);
    expect(error.status).toBe(400);
  });

  it('should return AuthenticationError for status 401', () => {
    const error = APIError.generate(
      401,
      { code: 4100, msg: 'Unauthorized' },
      undefined,
      undefined,
    );
    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error.status).toBe(401);
  });

  it('should return PermissionDeniedError for status 403', () => {
    const error = APIError.generate(
      403,
      { code: 4101, msg: 'Forbidden' },
      undefined,
      undefined,
    );
    expect(error).toBeInstanceOf(PermissionDeniedError);
    expect(error.status).toBe(403);
  });

  it('should return NotFoundError for status 404', () => {
    const error = APIError.generate(
      404,
      { code: 4200, msg: 'Not Found' },
      undefined,
      undefined,
    );
    expect(error).toBeInstanceOf(NotFoundError);
    expect(error.status).toBe(404);
  });

  it('should return RateLimitError for status 429', () => {
    const error = APIError.generate(
      429,
      { code: 4013, msg: 'Too Many Requests' },
      undefined,
      undefined,
    );
    expect(error).toBeInstanceOf(RateLimitError);
    expect(error.status).toBe(429);
  });

  it('should return GatewayError for status 502', () => {
    const error = APIError.generate(
      502,
      { code: 502, msg: 'Bad Gateway' },
      undefined,
      undefined,
    );
    expect(error).toBeInstanceOf(GatewayError);
    expect(error.status).toBe(502);
  });

  it('should return InternalServerError for status 500', () => {
    const error = APIError.generate(
      500,
      { code: 500, msg: 'Internal Server Error' },
      undefined,
      undefined,
    );
    expect(error).toBeInstanceOf(InternalServerError);
    expect(error.status).toBe(500);
  });

  it('should return generic APIError for unrecognized status', () => {
    const error = APIError.generate(
      418,
      { code: 418, msg: "I'm a teapot" },
      undefined,
      undefined,
    );
    expect(error).toBeInstanceOf(APIError);
    expect(error.status).toBe(418);
  });

  it('should keep real HTTP status on subclass errors (no hardcoded status)', () => {
    const err = APIError.generate(
      200,
      { code: 4000, msg: 'wrapped bad request' },
      undefined,
      undefined,
    );
    expect(err).toBeInstanceOf(BadRequestError);
    expect(err.status).toBe(200);
    expect(err.code).toBe(4000);

    const direct = new BadRequestError(409, undefined, 'conflict', undefined);
    expect(direct.status).toBe(409);
  });
});

describe('castToError', () => {
  it('should return the same error if input is already an Error', () => {
    const originalError = new Error('Test error');
    const result = castToError(originalError);
    expect(result).toBe(originalError);
  });

  it('should create a new Error if input is a string', () => {
    const errorString = 'Test error string';
    const result = castToError(errorString);
    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe(errorString);
  });

  it('should create a new Error with stringified message for non-string input', () => {
    const errorObject = { code: 500, message: 'Server error' };
    const result = castToError(errorObject);
    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe('[object Object]');
  });
});
