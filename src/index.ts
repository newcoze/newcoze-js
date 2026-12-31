import * as API from './resources/index';
import { APIClient } from './core';

export class NewcozeAPI extends APIClient {
  datasets: API.Datasets = new API.Datasets(this);
  workflows: API.Workflows = new API.Workflows(this);
}

export { type ClientOptions, type RequestOptions, type GetToken } from './core';
export * from './resources/index';
export * from './fetcher';
export * from './error';
export { SDK_VERSION } from './version';
