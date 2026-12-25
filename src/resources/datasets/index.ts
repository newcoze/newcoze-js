import { APIResource } from '../resource';
import { type RequestOptions } from '../../core';

export class Datasets extends APIResource {
  /**
   * Lists published knowledge datasets in the API key's workspace (GET /v1/datasets).
   * Only Enable datasets with an active latest release are returned.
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
    if (!params || !Array.isArray(params.datasets) || params.datasets.length === 0) {
      throw new Error('retrieve requires non-empty datasets: Array<{dataset_id: string; version?: string}>');
    }
    for (const d of params.datasets) {
      if (!d || !d.dataset_id) {
        throw new Error('each datasets[] item requires dataset_id');
      }
      if (d.version === 'draft') {
        throw new Error("version 'draft' is not allowed in OpenAPI retrieve");
      }
    }
    const apiUrl = '/v1/datasets/retrieve';
    const response = await this._client.post<
      RetrieveDatasetReq,
      { data: RetrieveDatasetData }
    >(apiUrl, params, false, options);
    return response.data;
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
  icon_uri: string;
  latest_version: string;
  latest_release_id: string;
  doc_count: number;
  slice_count: number;
}

export interface ListDatasetData {
  total_count: number;
  dataset_list: Dataset[];
}

export interface DatasetRef {
  dataset_id: string;
  version?: string; // 'latest' | 'vX.Y.Z'，省略默认 'latest'
}

export interface RetrieveDatasetReq {
  datasets: DatasetRef[];
  query: string;
  search_type?: SearchType;
  top_k?: number;
  min_score?: number; // 默认 0；非零仅在 semantic 未开 rerank 或开启 rerank 时合法
  enable_rerank?: boolean;
}

export interface RetrievedChunk {
  slice_id: string;
  document_id: string;
  document_name: string;
  dataset_id: string;
  content: string;
  context_content: string;
  score: number;
  version: string;
  release_id: string;
  manifest_hash: string;
  extra: Record<string, string>;
}

export interface ResolvedDataset {
  dataset_id: string;
  version: string;
  release_id: string;
  manifest_hash: string;
}

export interface RetrieveDatasetData {
  chunks: RetrievedChunk[];
  resolved: ResolvedDataset[];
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
}
