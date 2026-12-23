import { NewcozeAPI } from '../src/index';

describe('NewcozeAPI', () => {
  it('exposes only workflows and datasets resources', () => {
    const client = new NewcozeAPI({
      token: 'ncz_test_token',
      baseURL: 'https://api.newcoze.test',
    });
    expect(client.workflows).toBeDefined();
    expect(client.workflows.runs).toBeDefined();
    expect(client.workflows.chat).toBeDefined();
    expect(client.datasets).toBeDefined();
    expect(
      (client as unknown as Record<string, unknown>).conversations,
    ).toBeUndefined();
    expect((client as unknown as Record<string, unknown>).files).toBeUndefined();
  });

  it('requires an explicit baseURL', () => {
    expect(
      () => new NewcozeAPI({ token: 'ncz_test_token' } as never),
    ).toThrow(/baseURL is required/);
  });
});
