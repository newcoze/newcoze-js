/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/naming-convention */
import assert from 'assert';

import { type APIError, CozeAPI } from '@coze/api';

import { apiKey, baseURL, client, workflowId } from './client';

async function test_BadRequestError() {
  try {
    const res = await client.workflows.runs.create({
      workflow_id: 'wrong workflow id',
      parameters: {},
    });
    console.log('client.workflows.runs.create', res);
  } catch (err) {
    assert(err instanceof CozeAPI.BadRequestError);
    console.log('test_BadRequestError', err.name);
  }
}

async function test_AuthenticationError() {
  try {
    const client = new CozeAPI({
      baseURL,
      token: 'pat_1234567890',
    });
    await client.conversations.retrieve('wrong conversation id');
  } catch (err) {
    assert(err instanceof CozeAPI.AuthenticationError);
    console.log('test_AuthenticationError', err.name);
  }
}

async function test_PermissionDeniedError() {
  assert(workflowId, 'workflowId is required');
  try {
    const res = await client.workflows.runs.create({
      workflow_id: workflowId,
      parameters: {},
    });
  } catch (err) {
    assert(err instanceof CozeAPI.PermissionDeniedError);
    console.log('test_PermissionDeniedError', err.name);
  }
}

async function test_NotFoundError() {
  assert(workflowId, 'workflowId is required');
  try {
    const client = new CozeAPI({
      baseURL: 'https://api.coze.cn/xxx',
      token: '',
    });
    await client.workflows.runs.create({
      workflow_id: workflowId,
      parameters: {},
    });
  } catch (err) {
    assert(err instanceof CozeAPI.NotFoundError);
    console.log('test_NotFoundError', err.name);
  }
}

async function test_WrongConversation() {
  try {
    const conversation = await client.conversations.retrieve(
      'wrong conversation id',
    );
  } catch (err) {
    assert(err instanceof CozeAPI.APIError);
    console.log('test_WrongConversation', err.name);
  }
}

// test onApiError
async function test_onApiError() {
  let error: APIError | undefined;
  let error2: APIError | undefined;
  try {
    await client.conversations.retrieve('wrong conversation id', {
      onApiError: (err: APIError) => {
        console.log('test_onApiError', err.msg);
        error = err;
      },
    });
  } catch (err) {
    error2 = err as APIError;
  } finally {
    assert(error === error2);
  }
}

// test global onApiError
async function test_global_onApiError() {
  let error: APIError | undefined;
  let error2: APIError | undefined;
  try {
    const client = new CozeAPI({
      baseURL: 'https://api.coze.cn',
      token: apiKey,
      onApiError: (err: APIError) => {
        console.log('test_global_onApiError', err.name, err.msg);
        error = err;
      },
      debug: false,
    });
    await client.conversations.retrieve('wrong conversation id');
  } catch (err) {
    error2 = err as APIError;
  } finally {
    assert(error === error2);
  }
}

async function main() {
  await test_BadRequestError();
  await test_AuthenticationError();
  await test_PermissionDeniedError();
  await test_NotFoundError();
  await test_WrongConversation();
  await test_onApiError();
  await test_global_onApiError();
}

main();
