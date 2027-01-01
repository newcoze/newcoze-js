import { type AxiosResponseHeaders } from 'axios';

import { APIResource } from '../../resource';
import {
  ChatEventType,
  type ChatInputMessage,
  normalizeChatInputMessage,
  type StreamChatData,
} from '../../types';
import { APIError } from '../../../error';
import { type RequestOptions } from '../../../core';

function normalizeChatErrorCode(rawCode: unknown): number {
  const numericCode =
    typeof rawCode === 'number'
      ? rawCode
      : typeof rawCode === 'string' && rawCode.trim() !== ''
        ? Number(rawCode)
        : NaN;
  return Number.isFinite(numericCode) && numericCode !== 0 ? numericCode : -1;
}

function buildChatStreamError(
  message: { data: string },
  streamLogid?: string,
): APIError {
  let parsed: Record<string, unknown> | undefined;
  try {
    const v: unknown = JSON.parse(message.data);
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      parsed = v as Record<string, unknown>;
    }
  } catch {
    // keep raw text as message
  }
  const rawCode = parsed?.code ?? parsed?.error_code;
  const numericCode =
    typeof rawCode === 'number'
      ? rawCode
      : typeof rawCode === 'string' && rawCode.trim() !== ''
        ? Number(rawCode)
        : NaN;
  const finalCode =
    Number.isFinite(numericCode) && numericCode !== 0 ? numericCode : -1;
  const msg =
    (typeof parsed?.msg === 'string' && parsed.msg) ||
    (typeof parsed?.error_message === 'string' && parsed.error_message) ||
    (typeof parsed?.message === 'string' && parsed.message) ||
    message.data ||
    'chat stream error';
  const detail =
    parsed?.detail && typeof parsed.detail === 'object'
      ? (parsed.detail as Record<string, unknown>)
      : undefined;
  const parsedLogid = parsed?.logid || detail?.logid;
  const detailLogid = streamLogid || parsedLogid;
  const errBody = {
    code: finalCode,
    msg,
    detail: detailLogid ? { logid: String(detailLogid) } : undefined,
    debug_url: typeof parsed?.debug_url === 'string' ? parsed.debug_url : undefined,
  } as unknown as ConstructorParameters<typeof APIError>[1];
  return APIError.generate(200, errBody, msg, undefined);
}

export class WorkflowChat extends APIResource {
  /**
   * Executes a chatflow with SSE streaming response (POST /v1/workflows/chat).
   */
  async *stream(
    params: ChatWorkflowReq,
    options?: RequestOptions,
  ): AsyncIterable<StreamChatData> {
    const apiUrl = '/v1/workflows/chat';
    const raiseOnError = options?.raiseOnError !== false;
    const payload = {
      ...params,
      message: normalizeChatInputMessage(params.message),
    };

    const result = await this._client.post<
      unknown,
      AsyncGenerator<{ event: ChatEventType; data: string }>
    >(apiUrl, payload, true, options);
    const streamLogid = (result as unknown as { logid?: string })?.logid;

    try {
      for await (const message of result) {
        if (
          message.event === ChatEventType.ERROR ||
          String(message.event).toLowerCase() === 'error'
        ) {
          if (raiseOnError) {
            throw buildChatStreamError(message, streamLogid);
          }
          let parsed: unknown;
          try {
            parsed = JSON.parse(message.data);
          } catch {
            parsed = undefined;
          }
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            const rec = parsed as Record<string, unknown>;
            const finalCode = normalizeChatErrorCode(
              rec.code ?? rec.error_code,
            );
            const resolvedMsg =
              (typeof rec.msg === 'string' && rec.msg) ||
              (typeof rec.error_message === 'string' && rec.error_message) ||
              (typeof rec.message === 'string' && rec.message) ||
              '';
            yield {
              event: ChatEventType.ERROR,
              data: {
                ...(rec as { code: number; msg: string }),
                code: finalCode,
                ...(resolvedMsg ? { msg: resolvedMsg } : {}),
                ...('error_code' in rec ? { error_code: finalCode } : {}),
                ...('error_message' in rec && resolvedMsg
                  ? { error_message: resolvedMsg }
                  : {}),
              },
            };
          } else {
            yield {
              event: ChatEventType.ERROR,
              data: { code: -1, msg: message.data },
            };
          }
        } else if (message.event === ChatEventType.DONE) {
          let data: { debug_url?: string } | '[DONE]' = '[DONE]';
          if (message.data && message.data !== '[DONE]' && message.data !== '"[DONE]"') {
            try {
              data = JSON.parse(message.data);
            } catch {
              data = '[DONE]';
            }
          }
          yield {
            event: ChatEventType.DONE,
            data,
          };
        } else {
          try {
            yield {
              event: message.event,
              data: JSON.parse(message.data),
            } as StreamChatData;
          } catch {
            throw APIError.generate(
              200,
              undefined,
              `Could not parse message into JSON:${message.data}`,
              streamLogid
                ? ({
                    'x-log-id': streamLogid,
                  } as unknown as AxiosResponseHeaders)
                : undefined,
            );
          }
        }
      }
    } catch (err) {
      if (err instanceof APIError) {
        const onApiError =
          options?.onApiError || this._client.getConfig()?.onApiError;
        if (onApiError) {
          onApiError(err);
        }
      }
      throw err;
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
