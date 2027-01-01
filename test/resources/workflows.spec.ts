import { ChatEventType, NewcozeAPI, WorkflowEventType } from '../../src/index';

describe('Workflows', () => {
  const client = new NewcozeAPI({
    token: 'sk-test_token',
    baseURL: 'https://api.newcoze.test',
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists workflows via GET /v1/workflows', async () => {
    const getSpy = vi.spyOn(client, 'get').mockResolvedValue({
      data: {
        items: [
          { workflow_id: 'wf-1', workflow_name: 'demo', workflow_mode: 'workflow' },
        ],
        has_more: false,
      },
    });
    const res = await client.workflows.list({
      workflow_mode: 'workflow',
      page_num: 1,
      page_size: 20,
    });
    expect(getSpy).toHaveBeenCalledWith(
      '/v1/workflows',
      { workflow_mode: 'workflow', page_num: 1, page_size: 20 },
      false,
      undefined,
    );
    expect(res.items).toHaveLength(1);
  });

  it('retrieves workflow info via GET /v1/workflows/:id', async () => {
    const getSpy = vi.spyOn(client, 'get').mockResolvedValue({
      data: { workflow_detail: { workflow_id: 'wf-1', workflow_name: 'demo' } },
    });
    const res = await client.workflows.retrieve('wf-1', {
      include_input_output: true,
    });
    expect(getSpy).toHaveBeenCalledWith(
      '/v1/workflows/wf-1',
      { include_input_output: true },
      false,
      undefined,
    );
    expect(res.workflow_detail.workflow_id).toBe('wf-1');
  });

  it('runs and resumes non-streaming workflows via plural paths', async () => {
    const postSpy = vi.spyOn(client, 'post').mockResolvedValue({
      execute_id: 'exec-1',
      data: '{}',
    });
    await client.workflows.runs.create({
      workflow_id: 'wf-1',
      parameters: { q: 'hi' },
    });
    expect(postSpy).toHaveBeenCalledWith(
      '/v1/workflows/run',
      { workflow_id: 'wf-1', parameters: { q: 'hi' } },
      false,
      undefined,
    );

    await client.workflows.runs.resume({
      workflow_id: 'wf-1',
      event_id: 'exec-1/ev-1',
      resume_data: 'yes',
      interrupt_type: 2,
    });
    expect(postSpy).toHaveBeenCalledWith(
      '/v1/workflows/resume',
      {
        workflow_id: 'wf-1',
        event_id: 'exec-1/ev-1',
        resume_data: 'yes',
        interrupt_type: 2,
      },
      false,
      undefined,
    );
  });

  it('streams workflows and stream-resumes via plural paths', async () => {
    async function* mockStream() {
      yield { id: '0', event: WorkflowEventType.MESSAGE, data: '{"content":"hi"}' };
      yield { id: '1', event: WorkflowEventType.DONE, data: '{}' };
    }
    const postSpy = vi.spyOn(client, 'post').mockResolvedValue(mockStream());
    const events = [];
    for await (const ev of client.workflows.runs.stream({ workflow_id: 'wf-1' })) {
      events.push(ev);
    }
    expect(postSpy).toHaveBeenCalledWith(
      '/v1/workflows/stream_run',
      { workflow_id: 'wf-1' },
      true,
      undefined,
    );
    expect(events).toHaveLength(2);
  });

  it('streams chatflow with single-turn message and clears context', async () => {
    async function* mockChatStream() {
      yield {
        event: ChatEventType.CONVERSATION_CHAT_CREATED,
        data: '{"id":"c1","conversation_id":"conv-1","workflow_id":"wf-2","section_id":"s1","status":"created"}',
      };
      yield { event: ChatEventType.DONE, data: '{"debug_url":"https://example.com"}' };
    }
    const postSpy = vi.spyOn(client, 'post').mockResolvedValueOnce(mockChatStream());
    const events = [];
    for await (const ev of client.workflows.chat.stream({
      workflow_id: 'wf-2',
      message: 'hello',
    })) {
      events.push(ev);
    }
    expect(postSpy).toHaveBeenCalledWith(
      '/v1/workflows/chat',
      { workflow_id: 'wf-2', message: { content: 'hello', content_type: 'text' } },
      true,
      undefined,
    );
    expect(events).toHaveLength(2);

    postSpy.mockResolvedValueOnce({
      data: { id: 's2', conversation_id: 'conv-1', workflow_id: 'wf-2' },
    });
    const cleared = await client.workflows.chat.clear({
      conversation_id: 'conv-1',
      workflow_id: 'wf-2',
    });
    expect(cleared.id).toBe('s2');
  });

  it('gracefully handles non-JSON SSE error data when raiseOnError is false', async () => {
    async function* mockChatErrStream() {
      yield { event: ChatEventType.ERROR, data: 'plain text error' };
    }
    vi.spyOn(client, 'post').mockResolvedValueOnce(mockChatErrStream());
    const chatEvents = [];
    for await (const ev of client.workflows.chat.stream(
      {
        workflow_id: 'wf-2',
        message: 'hello',
      },
      { raiseOnError: false },
    )) {
      chatEvents.push(ev);
    }
    expect(chatEvents).toEqual([
      { event: ChatEventType.ERROR, data: { code: -1, msg: 'plain text error' } },
    ]);

    async function* mockRunErrStream() {
      yield { id: '1', event: WorkflowEventType.ERROR, data: 'gateway timeout' };
    }
    vi.spyOn(client, 'post').mockResolvedValueOnce(mockRunErrStream());
    const runEvents = [];
    for await (const ev of client.workflows.runs.stream(
      { workflow_id: 'wf-1' },
      { raiseOnError: false },
    )) {
      runEvents.push(ev);
    }
    expect(runEvents[0].event).toBe(WorkflowEventType.ERROR);
    expect(runEvents[0].data).toEqual({
      error_code: -1,
      error_message: 'gateway timeout',
    });
  });
});
