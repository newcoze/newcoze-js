import { APIResource } from '../../resource';
import {
  ChatEventType,
  type ChatInputMessage,
  normalizeChatInputMessage,
  type StreamChatData,
} from '../../types';
import { NewcozeError } from '../../../error';
import { type RequestOptions } from '../../../core';

export class WorkflowChat extends APIResource {
  /**
   * Executes a chatflow with SSE streaming response (POST /v1/workflows/chat).
   */
  async *stream(
    params: ChatWorkflowReq,
    options?: RequestOptions,
  ): AsyncIterable<StreamChatData> {
    const apiUrl = '/v1/workflows/chat';
    const payload = {
      ...params,
      message: normalizeChatInputMessage(params.message),
    };

    const result = await this._client.post<
      unknown,
      AsyncGenerator<{ event: ChatEventType; data: string }>
    >(apiUrl, payload, true, options);

    for await (const message of result) {
      if (message.event === ChatEventType.DONE) {
        let data: { debug_url?: string } | '[DONE]' = '[DONE]';
        if (message.data && message.data !== '[DONE]' && message.data !== '"[DONE]"') {
          try {
            data = JSON.parse(message.data);
          } catch {
            data = '[DONE]';
          }
        }
        yield {
          event: message.event,
          data,
        };
      } else if (message.event === ChatEventType.ERROR) {
        try {
          yield {
            event: message.event,
            data: JSON.parse(message.data),
          };
        } catch {
          yield {
            event: message.event,
            data: { code: 0, msg: message.data },
          };
        }
      } else {
        try {
          yield {
            event: message.event,
            data: JSON.parse(message.data),
          };
        } catch {
          throw new NewcozeError(
            `Could not parse message into JSON:${message.data}`,
          );
        }
      }
    }
  }

  /**
   * Clears conversation context by rotating section_id (POST /v1/workflows/chat/clear).
   */
  async clear(
    params: ClearChatContextReq,
    options?: RequestOptions,
  ): Promise<ClearChatContextData> {
    const apiUrl = '/v1/workflows/chat/clear';
    const response = await this._client.post<
      ClearChatContextReq,
      { data: ClearChatContextData }
    >(apiUrl, params, false, options);
    return response.data;
  }
}

export interface SuggestReplyInfo {
  suggest_reply_mode?: number;
  customized_suggest_prompt?: string;
}

export interface ChatWorkflowReq {
  workflow_id: string;
  message: ChatInputMessage | string;
  conversation_id?: string;
  parameters?: Record<string, unknown> | string;
  workflow_version?: string;
  execute_mode?: string;
  suggest_reply_info?: SuggestReplyInfo;
}

export interface ClearChatContextReq {
  conversation_id: string;
  workflow_id?: string;
}

export interface ClearChatContextData {
  id: string;
  conversation_id: string;
  workflow_id: string;
}
