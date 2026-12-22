/* eslint-disable @typescript-eslint/no-magic-numbers -- ignore */
import {
  type RunWorkflowReq,
  type RequestOptions,
  WorkflowEventType,
  WorkflowEvent,
  ChatEventType,
  type StreamChatData,
  type ChatWorkflowReq,
  normalizeChatInputMessage,
} from '@coze/api';

import { type Deferred } from '../helpers/async';
import { sendRequest } from '../event-source/request';
import { type CozeAPI } from '../api';

export interface WorkflowMessage {
  id: string;
  event: WorkflowEventType;
  data: string;
}

export interface ChatMessage {
  event: ChatEventType;
  data: string;
}

// workflows.runs.stream
export function getWorkflowStreamMixin(api: CozeAPI) {
  return async function* stream(
    params: RunWorkflowReq,
    options?: RequestOptions,
  ) {
    await refreshToken(api, params, options);

    const result: {
      messages: Array<WorkflowMessage>;
      done: boolean;
      deferred: Deferred | null;
      error: Error | null;
    } = {
      messages: [],
      done: false,
      deferred: null,
      error: null,
    };

    sendRequest(
      {
        url: `${api.options.baseURL ?? ''}/v1/workflows/stream_run`,
        method: 'POST',
        data: params,
        headers: Object.assign(
          {
            Authorization: `Bearer ${api.options.token}`,
          },
          api.options.headers,
          options?.headers,
        ),
        signal: options?.signal,
        timeout: options?.timeout ?? api.axiosOptions?.timeout,
      },
      result,
    );

    while (true) {
      if (result.done) {
        break;
      }
      if (!result.messages.length) {
        await result.deferred?.promise;
        if (result.error) {
          throw result.error;
        }
      }
      let message = result.messages.shift();
      while (message) {
        if (message.event === WorkflowEventType.DONE) {
          yield new WorkflowEvent(Number(message.id), WorkflowEventType.DONE);
        } else {
          yield new WorkflowEvent(
            Number(message.id),
            message.event,
            JSON.parse(message.data),
          );
        }
        message = result.messages.shift();
      }
    }
  };
}

// workflows.chat.stream
export function getWorkflowChatStreamMixin(api: CozeAPI) {
  return async function* stream(
    params: ChatWorkflowReq,
    options?: RequestOptions,
  ): AsyncIterable<StreamChatData> {
    await refreshToken(api, params, options);

    const result: {
      messages: Array<ChatMessage>;
      done: boolean;
      deferred: Deferred | null;
      error: Error | null;
    } = {
      messages: [],
      done: false,
      deferred: null,
      error: null,
    };

    sendRequest(
      {
        url: `${api.options.baseURL ?? ''}/v1/workflows/chat`,
        method: 'POST',
        data: {
          ...params,
          message: normalizeChatInputMessage(params.message),
        },
        headers: Object.assign(
          {
            Authorization: `Bearer ${api.options.token}`,
          },
          api.options.headers,
          options?.headers,
        ),
        signal: options?.signal,
        timeout: options?.timeout ?? api.axiosOptions?.timeout,
      },
      result,
    );

    yield* handleStreamMessages(result);
  };
}

async function refreshToken(
  api: CozeAPI,
  params: unknown,
  options?: RequestOptions,
) {
  if (api.options.onBeforeAPICall) {
    const config =
      (await api.options.onBeforeAPICall({
        ...options,
        data: params,
      })) ?? {};
    if (config.token) {
      api.options.token = config.token;
      api.token = config.token;
    }
  }
}

async function* handleStreamMessages(result: {
  messages: Array<ChatMessage>;
  done: boolean;
  deferred: Deferred | null;
  error: Error | null;
}): AsyncGenerator<StreamChatData> {
  while (true) {
    if (result.done) {
      break;
    }
    if (!result.messages.length) {
      await result.deferred?.promise;
      if (result.error) {
        throw result.error;
      }
    }
    let message = result.messages.shift();
    while (message) {
      try {
        if (message.event === ChatEventType.DONE) {
          yield {
            event: message.event,
            data: '[DONE]',
          };
        } else {
          yield {
            event: message.event,
            data: JSON.parse(message.data),
          };
        }
      } catch (e) {
        console.error('Failed to parse json data from event-stream', e);
      }
      message = result.messages.shift();
    }
  }
}
