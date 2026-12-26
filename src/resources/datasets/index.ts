import { APIResource } from '../resource';
import { type RequestOptions } from '../../core';

export class Datasets extends APIResource {
  /**
   * Lists enabled knowledge datasets in the API key's workspace (GET /v1/datasets).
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
   * Performs Dify-compatible RAG retrieval with Newcoze release version pinning
   * (POST /v1/datasets/retrieval).
   */
  async retrieve(
    params: RetrieveDatasetReq,
    options?: RequestOptions,
  ): Promise<RetrieveDatasetData> {
    if (!params || !params.knowledge_id || !params.knowledge_id.trim()) {
      throw new Error('retrieve requires non-empty knowledge_id');
    }
    if (!params.query || !params.query.trim()) {
      throw new Error('retrieve requires non-empty query');
    }
    if (params.version === 'draft') {
      throw new Error("version 'draft' is not allowed in OpenAPI retrieval");
    }
    const apiUrl = '/v1/datasets/retrieval';
    return await this._client.post<RetrieveDatasetReq, RetrieveDatasetData>(
      apiUrl,
      params,
      false,
      options,
    );
  }

  /**
   * Lists active published versions of a dataset (GET /v1/datasets/:dataset_id/versions).
   */
  async listVersions(
    datasetId: string,
    params?: ListDatasetVersionsReq,
    options?: RequestOptions,
  ): Promise<ListDatasetVersionsData> {
    if (!datasetId || !/^\d+$/.test(datasetId)) {
      throw new Error('datasetId must be a numeric string');
    }
    const apiUrl = `/v1/datasets/${encodeURIComponent(datasetId)}/versions`;
    const response = await this._client.get<
      ListDatasetVersionsReq | undefined,
      { data: ListDatasetVersionsData }
    >(apiUrl, params, false, options);
    return response.data;
  }
}

export type SearchType = 'semantic' | 'full_text' | 'hybrid';

export interface ListDatasetReq {
  name?: string;
  page_num?: number;
  page_size?: number;
}

export interface Dataset {
  dataset_id: string;
  name: string;
  description: string;
  source_type?: number;
  latest_version: string;
  latest_release_id: string;
  doc_count: number;
  slice_count: number;
}

export interface ListDatasetData {
  total_count: number;
  has_more?: boolean;
  dataset_list: Dataset[];
}

export interface RetrievalSetting {
  top_k?: number;
  score_threshold?: number;
}

export interface RetrieveDatasetReq {
  knowledge_id: string;
  version?: string; // 'latest' | 'vX.Y.Z' | 'external'
  query: string;
  retrieval_setting?: RetrievalSetting;
  search_type?: SearchType;
  enable_rerank?: boolean;
}

export interface RetrievedRecord {
  content: string;
  score: number;
  title: string;
  metadata?: Record<string, unknown>;
}

export interface RetrieveDatasetData {
  records: RetrievedRecord[];
  knowledge_id: string;
  version: string;
  release_id?: string;
  manifest_hash?: string;
}

export interface ListDatasetVersionsReq {
  page_num?: number;
  page_size?: number;
}

export interface DatasetVersion {
  dataset_id: string;
  version: string;
  release_id: string;
  doc_count: number;
  slice_count: number;
  manifest_hash: string;
  published_at: number;
}

export interface ListDatasetVersionsData {
  versions: DatasetVersion[];
  total_count: number;
  has_more?: boolean;
}
