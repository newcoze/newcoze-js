import { APIResource } from '../../resource';
import { type InterruptData, type Usage } from '../../types';
import { NewcozeError } from '../../../error';
import { type RequestOptions } from '../../../core';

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
    const result = await this._client.post<
      RunWorkflowReq,
      AsyncGenerator<{ id: string; event: WorkflowEventType; data: string }>
    >(apiUrl, params, true, options);

    for await (const message of result) {
      try {
        if (message.event === WorkflowEventType.DONE) {
          const parsed = message.data ? JSON.parse(message.data) : undefined;
          yield new WorkflowEvent(Number(message.id), WorkflowEventType.DONE, parsed);
        } else if (message.event === WorkflowEventType.ERROR) {
          try {
            yield new WorkflowEvent(
              Number(message.id),
              message.event,
              JSON.parse(message.data),
            );
          } catch {
            yield new WorkflowEvent(Number(message.id), message.event, {
              error_code: 0,
              error_message: message.data,
            });
          }
        } else {
          yield new WorkflowEvent(
            Number(message.id),
            message.event,
            JSON.parse(message.data),
          );
        }
      } catch {
        throw new NewcozeError(
          `Could not parse message into JSON:${message.data}`,
        );
      }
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
    const result = await this._client.post<
      ResumeWorkflowReq,
      AsyncGenerator<{ id: string; event: WorkflowEventType; data: string }>
    >(apiUrl, params, true, options);

    for await (const message of result) {
      try {
        if (message.event === WorkflowEventType.DONE) {
          const parsed = message.data ? JSON.parse(message.data) : undefined;
          yield new WorkflowEvent(Number(message.id), WorkflowEventType.DONE, parsed);
        } else if (message.event === WorkflowEventType.ERROR) {
          try {
            yield new WorkflowEvent(
              Number(message.id),
              message.event,
              JSON.parse(message.data),
            );
          } catch {
            yield new WorkflowEvent(Number(message.id), message.event, {
              error_code: 0,
              error_message: message.data,
            });
          }
        } else {
          yield new WorkflowEvent(
            Number(message.id),
            message.event,
            JSON.parse(message.data),
          );
        }
      } catch {
        throw new NewcozeError(
          `Could not parse message into JSON:${message.data}`,
        );
      }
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
