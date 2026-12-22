import { Runs } from './runs/index';
import { WorkflowChat } from './chat/index';
import { APIResource } from '../resource';
import { type RequestOptions } from '../../core';

export class Workflows extends APIResource {
  runs: Runs = new Runs(this._client);
  chat: WorkflowChat = new WorkflowChat(this._client);

  /**
   * Lists workflows and chatflows in the API key's workspace (GET /v1/workflows).
   */
  async list(
    params?: ListWorkflowsReq,
    options?: RequestOptions,
  ): Promise<ListWorkflowsData> {
    const apiUrl = '/v1/workflows';
    const response = await this._client.get<
      ListWorkflowsReq | undefined,
      { data: ListWorkflowsData }
    >(apiUrl, params, false, options);
    return response.data;
  }

  /**
   * Retrieves workflow/chatflow detail and optional input/output schemas (GET /v1/workflows/:workflow_id).
   */
  async retrieve(
    workflowId: string,
    params?: RetrieveWorkflowReq,
    options?: RequestOptions,
  ): Promise<WorkflowDetailData> {
    const apiUrl = `/v1/workflows/${workflowId}`;
    const response = await this._client.get<
      RetrieveWorkflowReq | undefined,
      { data: WorkflowDetailData }
    >(apiUrl, params, false, options);
    return response.data;
  }
}

export type WorkflowMode = 'workflow' | 'chatflow';

export type PublishStatus = 'published_online' | 'unpublished_draft' | 'all';

export interface ListWorkflowsReq {
  workflow_mode?: WorkflowMode;
  publish_status?: PublishStatus;
  page_num?: number;
  page_size?: number;
}

export interface RetrieveWorkflowReq {
  include_input_output?: boolean;
  is_debug?: boolean;
}

export interface WorkflowSummary {
  workflow_id: string;
  workflow_name: string;
  workflow_mode: WorkflowMode;
  description: string;
  icon_url: string;
  latest_version: string;
  created_at: number;
  updated_at: number;
}

export interface ListWorkflowsData {
  items: WorkflowSummary[];
  has_more: boolean;
}

export interface ParameterSchema {
  type: string;
  required?: boolean;
  description?: string;
  default_value?: unknown;
  properties?: Record<string, ParameterSchema>;
  items?: ParameterSchema;
}

export interface WorkflowInputSchema {
  parameters: Record<string, ParameterSchema>;
}

export interface WorkflowOutputSchema {
  terminate_plan: string;
  parameters?: Record<string, ParameterSchema>;
  content?: string;
}

export interface WorkflowDetailData {
  workflow_detail: WorkflowSummary;
  input?: WorkflowInputSchema;
  output?: WorkflowOutputSchema;
  chat_flow_role?: Record<string, unknown>;
}

export * from './runs/index';
export * from './chat/index';
