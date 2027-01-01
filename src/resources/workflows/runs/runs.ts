import { type AxiosResponseHeaders } from 'axios';

import { APIResource } from '../../resource';
import { type InterruptData, type Usage } from '../../types';
import { APIError } from '../../../error';
import { type RequestOptions } from '../../../core';

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function normalizeStreamErrorCode(rawCode: unknown): number {
  const numericCode =
    typeof rawCode === 'number'
      ? rawCode
      : typeof rawCode === 'string' && rawCode.trim() !== ''
        ? Number(rawCode)
        : NaN;
  return Number.isFinite(numericCode) && numericCode !== 0 ? numericCode : -1;
}

function buildWorkflowErrorEvent(
  message: {
    id?: string | number;
    data: string;
  },
  streamLogid?: string,
): WorkflowEvent {
  try {
    const parsed: unknown = JSON.parse(message.data);
    if (isRecord(parsed)) {
      const parsedLogid =
        parsed.logid ||
        (isRecord(parsed.detail) ? parsed.detail.logid : undefined);
      const resolvedLogid =
        streamLogid || (parsedLogid ? String(parsedLogid) : undefined);
      const finalCode = normalizeStreamErrorCode(
        parsed.error_code ?? parsed.code,
      );
      const resolvedMsg =
        (typeof parsed.error_message === 'string' && parsed.error_message) ||
        (typeof parsed.msg === 'string' && parsed.msg) ||
        (typeof parsed.message === 'string' && parsed.message) ||
        '';
      const errData: WorkflowEventError = {
        ...(parsed as unknown as WorkflowEventError),
        error_code: finalCode,
        ...(resolvedMsg ? { error_message: resolvedMsg } : {}),
        ...('code' in parsed ? { code: finalCode } : {}),
        ...('msg' in parsed && resolvedMsg ? { msg: resolvedMsg } : {}),
        ...(resolvedLogid ? { logid: resolvedLogid } : {}),
      };
      return new WorkflowEvent(
        Number(message.id ?? 0) || 0,
        WorkflowEventType.ERROR,
        errData,
      );
    }
  } catch {
    // fall through to wrapped error object
  }
  return new WorkflowEvent(
    Number(message.id ?? 0) || 0,
    WorkflowEventType.ERROR,
    {
      error_code: -1,
      error_message: message.data,
      ...(streamLogid ? { logid: streamLogid } : {}),
    },
  );
}

function buildWorkflowStreamError(
  message: { data: string },
  streamLogid?: string,
): APIError {
  let parsed: Record<string, unknown> | undefined;
  try {
    const v: unknown = JSON.parse(message.data);
    if (isRecord(v)) {
      parsed = v;
    }
  } catch {
    // keep non-JSON raw data as message
  }
  const rawCode = parsed?.error_code ?? parsed?.code;
  const numericCode =
    typeof rawCode === 'number'
      ? rawCode
      : typeof rawCode === 'string' && rawCode.trim() !== ''
        ? Number(rawCode)
        : NaN;
  const finalCode =
    Number.isFinite(numericCode) && numericCode !== 0 ? numericCode : -1;
  const msg =
    (typeof parsed?.error_message === 'string' && parsed.error_message) ||
    (typeof parsed?.msg === 'string' && parsed.msg) ||
    (typeof parsed?.message === 'string' && parsed.message) ||
    message.data ||
    'workflow stream error';
  const parsedLogid =
    parsed?.logid ||
    (isRecord(parsed?.detail) ? parsed?.detail?.logid : undefined);
  const detailLogid = streamLogid || parsedLogid;
  const errBody = {
    code: finalCode,
    msg,
    detail: detailLogid ? { logid: String(detailLogid) } : undefined,
    debug_url: typeof parsed?.debug_url === 'string' ? parsed.debug_url : undefined,
  } as unknown as ConstructorParameters<typeof APIError>[1];
  return APIError.generate(200, errBody, msg, undefined);
}

export class Runs extends APIResource {
  /**
   * Executes a workflow synchronously or asynchronously (POST /v1/workflows/run).
   */
  async create(params: RunWorkflowReq, options?: RequestOptions) {
    const apiUrl = '/v1/workflows/run';
    return await this._client.post<RunWorkflowReq, RunWorkflowData>(
      apiUrl,
      params,
      false,
      options,
    );
  }

  /**
   * Streams workflow execution events (POST /v1/workflows/stream_run).
   */
  async *stream(
    params: Omit<RunWorkflowReq, 'is_async'>,
    options?: RequestOptions,
  ) {
    const apiUrl = '/v1/workflows/stream_run';
    const raiseOnError = options?.raiseOnError !== false;
    const result = await this._client.post<
      RunWorkflowReq,
      AsyncGenerator<{ id: string; event: WorkflowEventType; data: string }>
    >(apiUrl, params, true, options);
    const streamLogid = (result as unknown as { logid?: string })?.logid;

    try {
      for await (const message of result) {
        if (
          message.event === WorkflowEventType.ERROR ||
          String(message.event).toLowerCase() === 'error'
        ) {
          if (raiseOnError) {
            throw buildWorkflowStreamError(message, streamLogid);
          }
          yield buildWorkflowErrorEvent(message, streamLogid);
          continue;
        }
        try {
          if (message.event === WorkflowEventType.DONE) {
            const parsed = message.data ? JSON.parse(message.data) : undefined;
            yield new WorkflowEvent(
              Number(message.id ?? 0) || 0,
              WorkflowEventType.DONE,
              parsed,
            );
          } else {
            yield new WorkflowEvent(
              Number(message.id ?? 0) || 0,
              message.event,
              JSON.parse(message.data),
            );
          }
        } catch {
          throw APIError.generate(
            200,
            undefined,
            `Could not parse message into JSON:${message.data}`,
            streamLogid
              ? ({ 'x-log-id': streamLogid } as unknown as AxiosResponseHeaders)
              : undefined,
          );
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
   * Resumes an interrupted workflow non-streaming (POST /v1/workflows/resume).
   */
  async resume(params: ResumeWorkflowReq, options?: RequestOptions) {
    const apiUrl = '/v1/workflows/resume';
    return await this._client.post<ResumeWorkflowReq, RunWorkflowData>(
      apiUrl,
      params,
      false,
      options,
    );
  }

  /**
   * Resumes an interrupted workflow with SSE streaming response (POST /v1/workflows/stream_resume).
   */
  async *streamResume(params: ResumeWorkflowReq, options?: RequestOptions) {
    const apiUrl = '/v1/workflows/stream_resume';
    const raiseOnError = options?.raiseOnError !== false;
    const result = await this._client.post<
      ResumeWorkflowReq,
      AsyncGenerator<{ id: string; event: WorkflowEventType; data: string }>
    >(apiUrl, params, true, options);
    const streamLogid = (result as unknown as { logid?: string })?.logid;

    try {
      for await (const message of result) {
        if (
          message.event === WorkflowEventType.ERROR ||
          String(message.event).toLowerCase() === 'error'
        ) {
          if (raiseOnError) {
            throw buildWorkflowStreamError(message, streamLogid);
          }
          yield buildWorkflowErrorEvent(message, streamLogid);
          continue;
        }
        try {
          if (message.event === WorkflowEventType.DONE) {
            const parsed = message.data ? JSON.parse(message.data) : undefined;
            yield new WorkflowEvent(
              Number(message.id ?? 0) || 0,
              WorkflowEventType.DONE,
              parsed,
            );
          } else {
            yield new WorkflowEvent(
              Number(message.id ?? 0) || 0,
              message.event,
              JSON.parse(message.data),
            );
          }
        } catch {
          throw APIError.generate(
            200,
            undefined,
            `Could not parse message into JSON:${message.data}`,
            streamLogid
              ? ({ 'x-log-id': streamLogid } as unknown as AxiosResponseHeaders)
              : undefined,
          );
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
   * Retrieves async workflow execution result (GET /v1/workflows/:workflow_id/run_histories/:execute_id).
   */
  async history(
    workflowId: string,
    executeId: string,
    options?: RequestOptions,
  ) {
    const apiUrl = `/v1/workflows/${workflowId}/run_histories/${executeId}`;
    const response = await this._client.get<
      undefined,
      { data: WorkflowExecuteHistory[] }
    >(apiUrl, undefined, false, options);
    return response.data;
  }
}

export interface RunWorkflowReq {
  workflow_id: string;
  parameters?: Record<string, unknown> | string;
  is_async?: boolean;
  workflow_version?: string;
}

export interface RunWorkflowData {
  code?: number;
  msg?: string;
  data?: string;
  execute_id?: string;
  debug_url?: string;
  usage?: Usage;
  interrupt_data?: InterruptData | null;
}

export interface ResumeWorkflowReq {
  workflow_id: string;
  event_id: string;
  resume_data: string;
  interrupt_type: number;
}

export enum WorkflowEventType {
  MESSAGE = 'Message',
  ERROR = 'Error',
  DONE = 'Done',
  INTERRUPT = 'Interrupt',
}

export interface WorkflowEventMessage {
  content: string;
  content_type?: string;
  node_id?: string;
  node_title?: string;
  node_type?: string;
  node_seq_id?: string;
  node_is_finish?: boolean;
  usage?: Usage;
}

export interface WorkflowEventInterrupt {
  interrupt_data: InterruptData;
  node_title?: string;
}

export interface WorkflowEventError {
  error_code: number;
  error_message: string;
  debug_url?: string;
  logid?: string;
}

export interface WorkflowEventDone {
  debug_url?: string;
}

export interface WorkflowExecuteHistory {
  execute_id: string;
  workflow_id: string;
  execute_status: 'Success' | 'Running' | 'Fail' | 'Interrupted';
  run_mode: 0 | 1 | 2;
  create_time: number;
  update_time: number;
  input?: string;
  output: string;
  usage?: Usage;
  debug_url: string;
  error_code: string;
  error_message: string;
  logid: string;
}

export class WorkflowEvent {
  id: number;
  event: WorkflowEventType;
  data?:
    | WorkflowEventMessage
    | WorkflowEventInterrupt
    | WorkflowEventError
    | WorkflowEventDone;

  constructor(
    id: number,
    event: WorkflowEventType,
    data?:
      | WorkflowEventMessage
      | WorkflowEventInterrupt
      | WorkflowEventError
      | WorkflowEventDone,
  ) {
    this.id = id;
    this.event = event;
    this.data = data;
  }
}
