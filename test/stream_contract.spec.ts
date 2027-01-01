import { NewcozeAPI } from '../src/index';
import {
  APIError,
  AuthenticationError,
  PermissionDeniedError,
  BadRequestError,
} from '../src/error';

function makeStreamBody(text: string, chunkSize = 40) {
  const bytes = new TextEncoder().encode(text);
  return {
    async *[Symbol.asyncIterator]() {
      for (let i = 0; i < bytes.length; i += chunkSize) {
        yield bytes.slice(i, i + chunkSize);
      }
    },
  };
}

describe('stream contract integration (fetchAPI + core + resources)', () => {
  it('parses non-2xx stream JSON error envelopes via runs.stream / streamResume / chat.stream', async () => {
    const fakeAxios = vi.fn().mockRejectedValue({
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 403',
      response: {
        status: 403,
        data: makeStreamBody(
          '{"code":403,"msg":"insufficient API key scope: workflows:run","detail":{"logid":"lg-scope"}}',
        ),
        headers: { 'x-log-id': 'lg-scope' },
      },
    });

    const client = new NewcozeAPI({
      token: 'sk-readonly',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });

    const collect = async (gen: AsyncIterable<unknown>) => {
      const arr = [];
      for await (const x of gen) arr.push(x);
      return arr;
    };

    await expect(
      collect(client.workflows.runs.stream({ workflow_id: 'wf-1' })),
    ).rejects.toMatchObject({
      status: 403,
      code: 403,
      msg: 'insufficient API key scope: workflows:run',
      logid: 'lg-scope',
    });

    try {
      await collect(
        client.workflows.runs.streamResume({
          workflow_id: 'wf-1',
          event_id: '1/2',
          resume_data: 'ok',
          interrupt_type: 2,
        }),
      );
      throw new Error('expected error');
    } catch (e) {
      expect(e).toBeInstanceOf(PermissionDeniedError);
      expect((e as APIError).msg).toContain('insufficient');
      expect((e as APIError).message).toContain('insufficient');
      expect((e as APIError).logid).toBe('lg-scope');
    }

    await expect(
      collect(client.workflows.chat.stream({ workflow_id: 'wf-2', message: 'hi' })),
    ).rejects.toBeInstanceOf(PermissionDeniedError);

    // ensure axios stream options were used and raiseOnError is not forwarded to axios
    expect(fakeAxios).toHaveBeenCalledWith(
      expect.objectContaining({ responseType: 'stream' }),
    );
  });

  it('throws AuthenticationError with code/msg on 401 stream responses', async () => {
    const fakeAxios = vi.fn().mockRejectedValue({
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 401',
      response: {
        status: 401,
        data: makeStreamBody('{"code":401,"msg":"api key expired","detail":{"logid":"lg-401"}}'),
        headers: {},
      },
    });
    const client = new NewcozeAPI({
      token: 'sk-bad',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });

    try {
      for await (const _ of client.workflows.runs.stream({ workflow_id: 'wf-1' })) {
        // consume
      }
      throw new Error('expected AuthenticationError');
    } catch (e) {
      expect(e).toBeInstanceOf(AuthenticationError);
      const err = e as AuthenticationError;
      expect(err.code).toBe(401);
      expect(err.msg).toBe('api key expired');
      expect(err.logid).toBe('lg-401');
      expect(err.status).toBe(401);
    }
  });

  it('raises on HTTP 200 JSON error envelope with non-zero code and keeps status=200', async () => {
    const fakeAxios = vi.fn().mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json', 'x-log-id': 'lg-200' },
      data: makeStreamBody('{"code":720702004,"msg":"workflow not found","detail":{"logid":"lg-200"}}'),
    });
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });

    try {
      for await (const _ of client.workflows.runs.stream({ workflow_id: '9999999' })) {
        // consume
      }
      throw new Error('expected APIError');
    } catch (e) {
      expect(e).toBeInstanceOf(APIError);
      const err = e as APIError;
      expect(err.status).toBe(200);
      expect(err.code).toBe(720702004);
      expect(err.msg).toBe('workflow not found');
      expect(err.logid).toBe('lg-200');
    }

    // code=4000 -> BadRequestError but status must stay real HTTP 200
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: makeStreamBody('{"code":4000,"msg":"bad request"}'),
    });
    try {
      for await (const _ of client.workflows.runs.stream({ workflow_id: 'wf' })) {
        // consume
      }
      throw new Error('expected BadRequestError');
    } catch (e) {
      expect(e).toBeInstanceOf(BadRequestError);
      expect((e as BadRequestError).status).toBe(200);
      expect((e as BadRequestError).code).toBe(4000);
    }
  });

  it('raises APIError on in-stream SSE Error events by default and yields them when raiseOnError=false', async () => {
    const wfSse =
      'id: 1\nevent: Message\ndata: {"content":"hello"}\n\n' +
      'id: 2\nevent: Error\ndata: {"error_code":305000002,"error_message":"node failed","debug_url":"http://h/work_flow?workflow_id=1&space_id=2&execute_id=3"}\n\n' +
      'id: 3\nevent: Done\ndata: {}\n\n';

    const fakeAxios = vi.fn().mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-log-id': 'hdr-sse-log' },
      data: makeStreamBody(wfSse, 17),
    });
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });

    try {
      for await (const _ of client.workflows.runs.stream({ workflow_id: 'wf-1' })) {
        // consume until it throws
      }
      throw new Error('expected stream Error to throw');
    } catch (e) {
      expect(e).toBeInstanceOf(APIError);
      const err = e as APIError;
      expect(err.code).toBe(305000002);
      expect(err.msg).toBe('node failed');
      expect(err.message).toContain('node failed');
      expect(err.logid).toBe('hdr-sse-log');
      expect(err.debug_url).toContain('execute_id=3');
    }

    fakeAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-log-id': 'hdr-sse-log' },
      data: makeStreamBody(wfSse),
    });
    const events = [];
    for await (const ev of client.workflows.runs.stream(
      { workflow_id: 'wf-1' },
      { raiseOnError: false },
    )) {
      events.push(ev);
    }
    expect(events.map(e => e.event)).toEqual(['Message', 'Error', 'Done']);

    // streamResume also raises by default
    fakeAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody(wfSse),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.streamResume({
        workflow_id: 'wf-1',
        event_id: '1/2',
        resume_data: 'ok',
        interrupt_type: 2,
      })) {
        // consume
      }
    }).rejects.toBeInstanceOf(APIError);

    // chat stream error event
    const chatSse =
      'event: error\ndata: {"code":4000,"msg":"chat failed"}\n\n';
    fakeAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-log-id': 'chat-lg' },
      data: makeStreamBody(chatSse),
    });
    try {
      for await (const _ of client.workflows.chat.stream({ workflow_id: 'wf-c', message: 'hi' })) {
        // consume
      }
      throw new Error('expected chat error to throw');
    } catch (e) {
      expect(e).toBeInstanceOf(APIError);
      const err = e as APIError;
      expect(err.code).toBe(4000);
      expect(err.msg).toBe('chat failed');
      expect(err.logid).toBe('chat-lg');
    }

    fakeAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody(chatSse),
    });
    const chatEvs = [];
    for await (const ev of client.workflows.chat.stream(
      { workflow_id: 'wf-c', message: 'hi' },
      { raiseOnError: false },
    )) {
      chatEvs.push(ev);
    }
    expect(chatEvs).toEqual([{ event: 'error', data: { code: 4000, msg: 'chat failed' } }]);
  });

  it('does not leak raiseOnError into axios request config', async () => {
    const fakeAxios = vi.fn().mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody('id: 1\nevent: Done\ndata: {}\n\n'),
    });
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });
    for await (const _ of client.workflows.runs.stream(
      { workflow_id: 'wf-1' },
      { raiseOnError: false, timeout: 12345 },
    )) {
      // consume
    }
    const cfg = fakeAxios.mock.calls[0][0] as Record<string, unknown>;
    expect('raiseOnError' in cfg).toBe(false);
    expect(cfg.timeout).toBe(12345);
  });

  it('invokes onApiError before throwing SSE stream APIError', async () => {
    const onClientErr = vi.fn();
    const onReqErr = vi.fn();
    const wfSse =
      'id: 1\nevent: Error\ndata: {"error_code":305000002,"error_message":"wf boom","logid":"top-log-1"}\n\n';
    const fakeAxios = vi.fn().mockResolvedValue({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream', 'X-Log-Id': 'hdr-lg' },
      data: makeStreamBody(wfSse),
    });
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
      onApiError: onClientErr,
    });

    await expect(async () => {
      for await (const _ of client.workflows.runs.stream(
        { workflow_id: 'wf-1' },
        { onApiError: onReqErr },
      )) {
        // consume
      }
    }).rejects.toThrow(APIError);
    expect(onReqErr).toHaveBeenCalledTimes(1);
    expect(onReqErr.mock.calls[0][0].logid).toBe('hdr-lg');
    expect(onReqErr.mock.calls[0][0].message).toContain('hdr-lg');

    // Falls back to body logid when X-Log-Id header is absent
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
      data: makeStreamBody(wfSse),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.stream(
        { workflow_id: 'wf-1' },
        { onApiError: onReqErr },
      )) {
        // consume
      }
    }).rejects.toMatchObject({ logid: 'top-log-1' });

    // raiseOnError=false also prioritizes X-Log-Id header over body logid
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream', 'X-Log-Id': 'hdr-lg' },
      data: makeStreamBody(wfSse),
    });
    const wfErrEvs = [];
    for await (const ev of client.workflows.runs.stream(
      { workflow_id: 'wf-1' },
      { raiseOnError: false },
    )) {
      wfErrEvs.push(ev);
    }
    expect((wfErrEvs[0].data as { logid?: string }).logid).toBe('hdr-lg');

    const chatSse =
      'event: error\ndata: {"code":4000,"msg":"chat boom","detail":{"logid":"chat-body-lg"}}\n\n';
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream', 'X-Log-Id': 'hdr-chat' },
      data: makeStreamBody(chatSse),
    });
    await expect(async () => {
      for await (const _ of client.workflows.chat.stream({
        workflow_id: 'wf-c',
        message: 'hi',
      })) {
        // consume
      }
    }).rejects.toMatchObject({ logid: 'hdr-chat' });
    expect(onClientErr).toHaveBeenCalledTimes(1);

    // Chat stream falls back to body detail.logid when X-Log-Id header is absent
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
      data: makeStreamBody(chatSse),
    });
    await expect(async () => {
      for await (const _ of client.workflows.chat.stream({
        workflow_id: 'wf-c',
        message: 'hi',
      })) {
        // consume
      }
    }).rejects.toMatchObject({ logid: 'chat-body-lg' });
  });

  it('throws APIError on non-2xx non-JSON responses and handles case-insensitive headers / empty string code', async () => {
    const fakeAxios = vi.fn().mockResolvedValueOnce({
      status: 502,
      headers: { 'Content-Type': 'text/html', 'X-Log-Id': 'html-502' },
      data: '<html>Bad Gateway</html>',
    });
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });

    await expect(
      client.workflows.runs.create({ workflow_id: 'wf-1' }),
    ).rejects.toMatchObject({
      status: 502,
      logid: 'html-502',
    });

    // Empty string code on 200 OK should NOT be coerced to 0 / throw; on 400 it falls back to 400
    fakeAxios.mockResolvedValueOnce({
      status: 400,
      headers: { 'Content-Type': 'APPLICATION/JSON; charset=utf-8' },
      data: { code: '', msg: 'empty code bad request', logid: 'top-lg-400' },
    });
    await expect(
      client.workflows.runs.create({ workflow_id: 'wf-1' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 400,
      msg: 'empty code bad request',
      logid: 'top-lg-400',
    });
  });

  it('guards non-numeric id and non-object error JSON when raiseOnError=false', async () => {
    const wfSse =
      'id: not-a-num\nevent: Error\ndata: 12345\n\n' +
      'id: abc\nevent: Done\ndata: {}\n\n';
    const fakeAxios = vi.fn().mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody(wfSse),
    });
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });
    const wfEvs = [];
    for await (const ev of client.workflows.runs.stream(
      { workflow_id: 'wf-1' },
      { raiseOnError: false },
    )) {
      wfEvs.push(ev);
    }
    expect(wfEvs[0].id).toBe(0);
    expect(wfEvs[0].data).toEqual({ error_code: -1, error_message: '12345' });
    expect(wfEvs[1].id).toBe(0);

    const chatSse = 'event: error\ndata: "plain string"\n\n';
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody(chatSse),
    });
    const chatEvs = [];
    for await (const ev of client.workflows.chat.stream(
      { workflow_id: 'wf-c', message: 'hi' },
      { raiseOnError: false },
    )) {
      chatEvs.push(ev);
    }
    expect(chatEvs).toEqual([
      { event: 'error', data: { code: -1, msg: '"plain string"' } },
    ]);
  });

  it('defaults SSE stream error code to -1 when code is missing or 0', async () => {
    const fakeAxios = vi.fn();
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });

    // Workflow stream: missing error_code/code -> -1
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-log-id': 'wf-nocode' },
      data: makeStreamBody(
        'id: 1\nevent: Error\ndata: {"error_message":"missing code"}\n\n',
      ),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.stream({ workflow_id: 'wf-1' })) {
        // consume
      }
    }).rejects.toMatchObject({ code: -1, msg: 'missing code', logid: 'wf-nocode' });

    // Workflow streamResume: code=0 -> -1
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody(
        'id: 1\nevent: Error\ndata: {"error_code":0,"error_message":"zero code"}\n\n',
      ),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.streamResume({
        workflow_id: 'wf-1',
        event_id: '1/2',
        resume_data: 'ok',
        interrupt_type: 2,
      })) {
        // consume
      }
    }).rejects.toMatchObject({ code: -1, msg: 'zero code' });

    // Chat stream: missing code and code=0 -> -1
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-log-id': 'chat-nocode' },
      data: makeStreamBody('event: error\ndata: {"msg":"chat missing code"}\n\n'),
    });
    await expect(async () => {
      for await (const _ of client.workflows.chat.stream({
        workflow_id: 'wf-c',
        message: 'hi',
      })) {
        // consume
      }
    }).rejects.toMatchObject({
      code: -1,
      msg: 'chat missing code',
      logid: 'chat-nocode',
    });

    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody('event: error\ndata: {"code":0,"msg":"chat zero"}\n\n'),
    });
    await expect(async () => {
      for await (const _ of client.workflows.chat.stream({
        workflow_id: 'wf-c',
        message: 'hi',
      })) {
        // consume
      }
    }).rejects.toMatchObject({ code: -1, msg: 'chat zero' });
  });

  it('invokes onApiError on mid-stream abort/APIError across runs.stream, runs.streamResume, and chat.stream', async () => {
    const makeAbortingStream = () => ({
      async *[Symbol.asyncIterator]() {
        yield new TextEncoder().encode(
          'id: 1\nevent: Message\ndata: {"content":"partial"}\n\n',
        );
        throw { code: 'ERR_CANCELED', message: 'canceled by user' };
      },
    });

    const onClientErr = vi.fn();
    const fakeAxios = vi.fn();
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
      onApiError: onClientErr,
    });

    // runs.stream mid-stream abort
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeAbortingStream(),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.stream({ workflow_id: 'wf-1' })) {
        // consume
      }
    }).rejects.toThrow(APIError);
    expect(onClientErr).toHaveBeenCalledTimes(1);

    // runs.streamResume mid-stream abort
    const onResumeErr = vi.fn();
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeAbortingStream(),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.streamResume(
        {
          workflow_id: 'wf-1',
          event_id: '1/2',
          resume_data: 'ok',
          interrupt_type: 2,
        },
        { onApiError: onResumeErr },
      )) {
        // consume
      }
    }).rejects.toThrow(APIError);
    expect(onResumeErr).toHaveBeenCalledTimes(1);

    // runs.streamResume SSE Error event
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-log-id': 'resume-err-lg' },
      data: makeStreamBody(
        'id: 1\nevent: Error\ndata: {"error_code":305000002,"error_message":"resume boom"}\n\n',
      ),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.streamResume(
        {
          workflow_id: 'wf-1',
          event_id: '1/2',
          resume_data: 'ok',
          interrupt_type: 2,
        },
        { onApiError: onResumeErr },
      )) {
        // consume
      }
    }).rejects.toMatchObject({ code: 305000002, logid: 'resume-err-lg' });
    expect(onResumeErr).toHaveBeenCalledTimes(2);

    // chat.stream mid-stream abort
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeAbortingStream(),
    });
    await expect(async () => {
      for await (const _ of client.workflows.chat.stream({
        workflow_id: 'wf-c',
        message: 'hi',
      })) {
        // consume
      }
    }).rejects.toThrow(APIError);
    expect(onClientErr).toHaveBeenCalledTimes(2);
  });

  it('supports +json Content-Type (e.g. application/problem+json) on non-stream and stream requests', async () => {
    const fakeAxios = vi.fn();
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });

    // Non-streaming application/problem+json with business error code
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: {
        'Content-Type': 'application/problem+json; charset=utf-8',
        'X-Log-Id': 'prob-log-1',
      },
      data: { code: 4000, msg: 'problem json error' },
    });
    await expect(
      client.workflows.runs.create({ workflow_id: 'wf-1' }),
    ).rejects.toMatchObject({
      status: 200,
      code: 4000,
      msg: 'problem json error',
      logid: 'prob-log-1',
    });

    // Streaming application/problem+json error envelope
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: {
        'Content-Type': 'application/problem+json',
        'X-Log-Id': 'prob-stream-log',
      },
      data: makeStreamBody('{"code":4100,"msg":"stream problem json"}'),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.stream({ workflow_id: 'wf-1' })) {
        // consume
      }
    }).rejects.toMatchObject({
      status: 200,
      code: 4100,
      msg: 'stream problem json',
      logid: 'prob-stream-log',
    });
  });

  it('normalizes missing/0/non-numeric error_code and code to -1 when raiseOnError=false', async () => {
    const fakeAxios = vi.fn();
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
    });

    const wfSse =
      'id: 1\nevent: Error\ndata: {"error_message":"missing"}\n\n' +
      'id: 2\nevent: Error\ndata: {"error_code":0,"error_message":"zero"}\n\n' +
      'id: 3\nevent: Error\ndata: {"error_code":"abc","error_message":"nan"}\n\n';
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody(wfSse),
    });
    const wfEvs = [];
    for await (const ev of client.workflows.runs.stream(
      { workflow_id: 'wf-1' },
      { raiseOnError: false },
    )) {
      wfEvs.push(ev);
    }
    expect(wfEvs.map(e => (e.data as { error_code: number }).error_code)).toEqual([
      -1, -1, -1,
    ]);

    const chatSse =
      'event: error\ndata: {"msg":"missing"}\n\n' +
      'event: error\ndata: {"code":0,"msg":"zero"}\n\n' +
      'event: error\ndata: {"code":"not-num","msg":"nan"}\n\n';
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      data: makeStreamBody(chatSse),
    });
    const chatEvs = [];
    for await (const ev of client.workflows.chat.stream(
      { workflow_id: 'wf-c', message: 'hi' },
      { raiseOnError: false },
    )) {
      chatEvs.push(ev);
    }
    expect(chatEvs.map(e => (e.data as { code: number }).code)).toEqual([
      -1, -1, -1,
    ]);
  });

  it('throws APIError and invokes onApiError on JSON parse failures in streams and unexpected 200 JSON stream body', async () => {
    const onApiError = vi.fn();
    const fakeAxios = vi.fn();
    const client = new NewcozeAPI({
      token: 'sk-good',
      baseURL: 'https://api.newcoze.test',
      axiosInstance: fakeAxios,
      onApiError,
    });

    // runs.stream invalid JSON payload in Message event
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-log-id': 'bad-json-1' },
      data: makeStreamBody('id: 1\nevent: Message\ndata: {invalid-json\n\n'),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.stream({ workflow_id: 'wf-1' })) {
        // consume
      }
    }).rejects.toBeInstanceOf(APIError);
    expect(onApiError).toHaveBeenCalledTimes(1);
    expect(onApiError.mock.calls[0][0]).toBeInstanceOf(APIError);
    expect(onApiError.mock.calls[0][0].logid).toBe('bad-json-1');

    // chat.stream invalid JSON payload in delta event
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-log-id': 'bad-json-2' },
      data: makeStreamBody('event: conversation.message.delta\ndata: {broken\n\n'),
    });
    await expect(async () => {
      for await (const _ of client.workflows.chat.stream({
        workflow_id: 'wf-c',
        message: 'hi',
      })) {
        // consume
      }
    }).rejects.toBeInstanceOf(APIError);
    expect(onApiError).toHaveBeenCalledTimes(2);
    expect(onApiError.mock.calls[1][0]).toBeInstanceOf(APIError);
    expect(onApiError.mock.calls[1][0].logid).toBe('bad-json-2');

    // Stream endpoint returning HTTP 200 application/json with code=0 (not event-stream)
    fakeAxios.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'application/json', 'x-log-id': 'bad-stream-json' },
      data: makeStreamBody('{"code":0,"msg":"ok"}'),
    });
    await expect(async () => {
      for await (const _ of client.workflows.runs.stream({ workflow_id: 'wf-1' })) {
        // consume
      }
    }).rejects.toBeInstanceOf(APIError);
    expect(onApiError).toHaveBeenCalledTimes(3);
    expect(onApiError.mock.calls[2][0]).toBeInstanceOf(APIError);
    expect(onApiError.mock.calls[2][0].logid).toBe('bad-stream-json');
  });
});
