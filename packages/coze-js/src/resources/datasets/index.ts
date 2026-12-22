import { APIResource } from '../resource';
import { type RequestOptions } from '../../core';

export class Datasets extends APIResource {
  /**
   * Lists knowledge datasets in the API key's workspace (GET /v1/datasets).
   */
  async list(
    params?: ListDatasetReq,
    options?: RequestOptions,
  ): Promise<ListDatasetData> {
    const apiUrl = '/v1/datasets';
    const response = await this._client.get<
      ListDatasetReq | undefined,
      { data: ListDatasetData }
    >(apiUrl, params, false, options);
    return response.data;
  }

  /**
   * Performs RAG retrieval across one or more knowledge datasets (POST /v1/datasets/retrieve).
   */
  async retrieve(
    params: RetrieveDatasetReq,
    options?: RequestOptions,
  ): Promise<RetrieveDatasetData> {
    const apiUrl = '/v1/datasets/retrieve';
    const response = await this._client.post<
      RetrieveDatasetReq,
      { data: RetrieveDatasetData }
    >(apiUrl, params, false, options);
    return response.data;
  }
}

export type DatasetFormatType = 0 | 1 | 2;

export type SearchType = 'semantic' | 'full_text' | 'hybrid';

export interface ListDatasetReq {
  name?: string;
  format_type?: DatasetFormatType;
  page_num?: number;
  page_size?: number;
}

export interface Dataset {
  dataset_id: string;
  name: string;
  description: string;
  format_type: DatasetFormatType;
  status: number;
  doc_count: number;
  slice_count: number;
  created_at: number;
  updated_at: number;
}

export interface ListDatasetData {
  total_count: number;
  dataset_list: Dataset[];
}

export interface RetrieveDatasetReq {
  dataset_ids: string[];
  query: string;
  search_type?: SearchType;
  top_k?: number;
  min_score?: number;
  enable_rerank?: boolean;
  document_ids?: string[];
}

export interface RetrievedChunk {
  slice_id: string;
  document_id: string;
  document_name: string;
  dataset_id: string;
  content: string;
  score: number;
  extra: Record<string, string>;
}

export interface RetrieveDatasetData {
  chunks: RetrievedChunk[];
}
