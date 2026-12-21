import { APIResource } from '../resource';
import { type RequestOptions } from '../../core';

export class Variables extends APIResource {
  /**
   * Set values for user variables
   * @docs en: https://www.coze.com/open/docs/developer_guides/update_variable
   * @docs zh: https://www.coze.cn/open/docs/developer_guides/update_variable
   * @param params - The parameters for the variable update
   * @param options - Optional request options
   */
  async update(
    params: VariableUpdateReq,
    options?: RequestOptions,
  ): Promise<void> {
    const apiUrl = '/v1/variables';
    await this._client.put<VariableUpdateReq, { data: undefined }>(
      apiUrl,
      params,
      false,
      options,
    );
  }

  /**
   * Get the values of user variables
   * @docs en: https://www.coze.com/open/docs/developer_guides/read_variable
   * @docs zh: https://www.coze.cn/open/docs/developer_guides/read_variable
   * @param params - The parameters for the variable retrieval
   * @param options - Optional request options
   */
  async retrieve(
    params: VariableRetrieveReq,
    options?: RequestOptions,
  ): Promise<VariableData> {
    const apiUrl = '/v1/variables';
    const response = await this._client.get<
      VariableRetrieveReq,
      { data: VariableData }
    >(apiUrl, params, false, options);
    return response.data;
  }
}

export interface VariableUpdateReq {
  /**
   * Workflow ID (scoped to the Space-bound API Key)
   */
  workflow_id?: string;

  /**
   * Channel ID
   * Supported channels include:
   * - API: 1024
   * - ChatSDK: 999
   * - Custom channels: custom channel ID
   * When using a custom channel, the access token of the channel creator must be used
   */
  connector_id?: string;

  /**
   * User identifier for updating specific variable values
   */
  connector_uid?: string;
  /**
   * Array of variables, cannot be empty
   */
  data: Omit<KVItem, 'create_time' | 'update_time'>[];
}

export interface VariableRetrieveReq {
  /**
   * Workflow ID (scoped to the Space-bound API Key)
   */
  workflow_id?: string;

  /**
   * Channel ID
   * Supported channels include:
   * - API: 1024
   * - ChatSDK: 999
   * - Custom channels: custom channel ID
   * When using a custom channel, the access token of the channel creator must be used
   */
  connector_id?: string;

  /**
   * User identifier for retrieving specific variable values
   */
  connector_uid?: string;

  /**
   * List of variable names, multiple variables separated by commas
   * If empty, returns all variables for the workflow/space
   * If a specified variable doesn't exist, it won't be included in the response
   */
  keywords?: string[];
}

/**
 * Response data for variable retrieval
 */
export interface VariableData {
  items: KVItem[];
}

/**
 * Variable data structure with key-value pair and metadata
 */
export interface KVItem {
  /**
   * The name of the variable
   * Must be an already created and enabled variable in the workflow
   * Cannot be set as a system variable
   */
  keyword: string;

  /**
   * The value of the user variable
   */
  value: string;

  /**
   * The time when the variable value was first set
   * If the variable value is the default value, create_time will be 0
   * Unix timestamp format in seconds
   */
  create_time: number;

  /**
   * The time when the variable value was last updated
   * Unix timestamp format in seconds
   */
  update_time: number;
}

/**
 * Alias for VariableData to fix type errors
 */
export type VariableCreateData = VariableData;
